import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave, migrateSave } = await load('state/save');
const { setState } = await load('state/store');
const { passesLootFilter, LOOT_FILTER_ORDER, stackNewPickups } = await load('engine/loot');
const { filterRules, filterKey, gearTargets, gearAction, importFilter, exportFilter } = await load('data/lootFilter');
const { on, off } = await load('events');

test('existing preset thresholds survive migration', () => {
  setState(migrateSave(createNewSave('ranger')));
  const allowed = entry => LOOT_FILTER_ORDER.filter(id => passesLootFilter(entry,id));
  const gear = (rarity,lootTier) => allowed({kind:'item',item:{rarity,lootTier}});
  assert.deepEqual(gear('normal'), ['all']);
  assert.deepEqual(gear('magic',3), ['all','magic+']);
  assert.deepEqual(gear('magic',4), ['all','magic+','rare+']);
  for (const [tier,presets] of [[undefined,3],[1,4],[2,4],[3,5],[4,6],[5,6]]) {
    assert.deepEqual(gear('rare',tier),LOOT_FILTER_ORDER.slice(0,presets));
  }
  assert.deepEqual(allowed({kind:'currency',curId:'alchemy'}),['all','magic+','rare+','t0_currency']);
  assert.deepEqual(allowed({kind:'currency',curId:'chaos'}),['all','magic+','rare+','strict','t0_currency']);
  assert.deepEqual(allowed({kind:'item',item:{rarity:'unique',utier:0}}),LOOT_FILTER_ORDER);
});

test('each rule independently overrides its preset and survives a save round trip', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const rules = filterRules();
  assert.equal(new Set(rules.map(r=>r.key)).size,rules.length);
  const strict = Object.fromEntries(rules.map(r=>[r.key,!passesLootFilter(r.entry,'strict')]));
  hero.lootFilterOverrides = { strict, invalid:strict, all:{'currency:chaos':'false',unknown:true} };
  hero.lootFilter = 'strict';
  const restored = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(restored);
  assert.deepEqual(restored.lootFilterOverrides,{strict});
  for (const {entry,key} of rules) {
    assert.equal(passesLootFilter(entry),strict[key],key);
    assert.ok(passesLootFilter(entry,'all'));
  }
  const ring = slot => filterKey({kind:'item', item:{rarity:'rare',slot,lootTier:4}});
  assert.equal(ring('ring1'),ring('ring2'));
});

test('explicit hides override Codex highlights and suppress chase notices without deleting loot', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const {entry,key} = filterRules().find(r=>r.entry.item?.utier===3);
  hero.lootFilter = 't0_currency';
  assert.equal(passesLootFilter(entry),false);
  hero.highlightedUniqueFx = [entry.item.fx];
  assert.ok(passesLootFilter(entry));
  hero.lootFilterOverrides = {t0_currency:{[key]:false,'currency:mirror':false}};
  assert.equal(passesLootFilter(entry),false);
  const drops = [{kind:'currency',curId:'mirror',amt:1,t:0}];
  const announce = () => assert.fail('hidden chase announced');
  on('chase-drop',announce);
  try { stackNewPickups(drops); } finally { off('chase-drop',announce); }
  assert.equal(drops.length,1);
  delete hero.lootFilterOverrides.t0_currency;
  assert.ok(passesLootFilter(entry));
  assert.ok(passesLootFilter(drops[0]));
});

const bowRules = [
  {action:'highlight',target:'base:spine_bow',mods:[{stat:'localPhys',maxTier:1}]},
  {action:'hide',target:'type:bow',mods:[]}
];

test('base, family and rolled mod priority survives migration without changing other presets or uniques', async () => {
  const hero = createNewSave('ranger');
  hero.lootFilter = 'strict';
  hero.lootGearRules = {strict:bowRules,invalid:bowRules,all:[null]};
  hero.lootFilterOverrides = {strict:{'rare:tier1:weapon':false}};
  const restored = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.deepEqual(restored.lootGearRules,{strict:bowRules});
  setState(restored);
  const { WEAPON_BASES } = await load('data/weapons');
  for (const base of WEAPON_BASES) assert.ok(gearTargets().has('base:'+base.id));
  const bow = {kind:'item',item:{slot:'weapon',rarity:'rare',weaponType:'bow',baseId:'spine_bow',
    lootTier:1,mods:[{stat:'localPhys',tier:1}]}};
  assert.equal(gearAction(bow,restored.lootGearRules.strict),'highlight');
  assert.equal(passesLootFilter(bow),true);
  bow.item.lootTier = 5;
  for (const mods of [[],[{stat:'localPhys',tier:2}],[{stat:'physAttack',tier:1}],
    [{stat:'localPhys',tier:1,unrevealed:true}],[{stat:'localPhys',tier:1,kind:'implicit'}]]) {
    bow.item.mods = mods;
    assert.equal(passesLootFilter(bow),false);
    assert.equal(passesLootFilter(bow,'all'),true);
  }
  bow.item.mods = [{stat:'localPhys',tier:1}];
  bow.item.baseId = 'crude_bow';
  assert.equal(passesLootFilter(bow),false);
  bow.item.rarity = 'unique';
  assert.equal(passesLootFilter(bow),true);
});

test('all required stats must independently meet their tier thresholds', () => {
  const rules = [{action:'show',target:'slot:ring',mods:[{stat:'hp',maxTier:2},{stat:'fireRes',maxTier:0}]}];
  const entry = {kind:'item',item:{slot:'ring2',mods:[{stat:'hp',tier:1}]}};
  assert.equal(gearAction(entry,rules),undefined);
  entry.item.mods.push({stat:'fireRes',tier:5});
  assert.equal(gearAction(entry,rules),'show');
  entry.item.mods[0].tier = 3;
  assert.equal(gearAction(entry,rules),undefined);
});

test('Count requires a minimum of distinct qualifying mods and survives saves and sharing', () => {
  const mods = [{stat:'hp',maxTier:2},{stat:'fireRes',maxTier:0},{stat:'coldRes',maxTier:0}];
  const rule = {action:'highlight',target:'slot:ring',mods,count:2};
  const rules = [rule,{action:'hide',target:'any',mods:[]}];
  const hero = createNewSave('ranger');
  hero.lootGearRules = {strict:rules};
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(hero))).lootGearRules.strict,rules);
  const parse = gear => importFilter(exportFilter('strict',{},gear),LOOT_FILTER_ORDER);
  assert.deepEqual(parse(rules).gear,rules);
  const rolls = [{stat:'hp',tier:3},{stat:'fireRes',tier:5},{stat:'fireRes',tier:1}];
  const entry = {kind:'item',item:{slot:'ring1',mods:rolls}};
  assert.equal(gearAction(entry,rules),'hide');
  assert.equal(gearAction(entry,[{...rule,count:1}]),'highlight');
  rolls.push({stat:'coldRes',tier:4});
  assert.equal(gearAction(entry,rules),'highlight');
  rolls[0].tier = 1;
  assert.equal(gearAction(entry,rules),'highlight');
  for (const count of [0,-1,1.5,4,'2',null]) assert.equal(parse([{...rule,count}]),undefined);
  assert.equal(parse([{...rule,mods:[mods[0],mods[0]]}]),undefined);
});

test('filter codes round trip ordered rules and toggles and reject invalid imports atomically', () => {
  const overrides = {'currency:chaos':false,'rare:tier4:weapon':true};
  const code = exportFilter('strict',overrides,bowRules);
  const parse = text => importFilter(text,LOOT_FILTER_ORDER);
  assert.deepEqual(parse(code),{preset:'strict',overrides,gear:bowRules});
  for (const invalid of ['{','null',code.replace('strict','unknown'),code.replace('spine_bow','missing'),
    code.replace('localPhys','spellDamage'),code.replace('Tier":1','Tier":6'),code.replace('chaos','missing'),
    code.replace('false','"false"'),code.replace('highlight','unknown'),code.replace('v1','v2')]) {
    assert.equal(parse(invalid),undefined);
  }
});

test('saved and shared Quality toggles carry over to drop tiers', () => {
  const old = {'rare:1:weapon':false,'rare:2:ring':true,'rare:5:helm':false,'rare:T1:boots':false,'rare:T5:belt':true,'normal:1:belt':true};
  const expected = {'rare:untiered:weapon':false,'rare:tier1:ring':true,'rare:tier2:ring':true,'rare:tier5:helm':false,'rare:tier5:boots':false,'rare:tier1:belt':true,'normal:untiered:belt':true};
  assert.deepEqual(importFilter(exportFilter('strict',old),LOOT_FILTER_ORDER).overrides,expected);
  const hero = createNewSave('ranger');
  hero.lootFilterOverrides = {strict:old};
  assert.deepEqual(migrateSave(hero).lootFilterOverrides,{strict:expected});
});

test('jewel rules match the selected base and its own modifiers across export and import', () => {
  for (const [base,stat] of Object.entries({
    Crimson:'physDmgPct', Cobalt:'spellDamage', Viridian:'evaPct',
    Small:'Fettle', Medium:'Pressure Points', Large:'Prismatic Heart'
  })) {
    const target = 'jewel:'+base;
    assert.ok(gearTargets().get(target).stats.has(stat));
    const rules = [{target,action:'highlight',mods:[{stat,maxTier:0}]}];
    const saved = importFilter(exportFilter('strict',{},rules),LOOT_FILTER_ORDER);
    const item = {slot:'jewel',jewel:base,rarity:'rare',mods:[{stat,tier:1}]};
    const match = changes => gearAction({kind:'item',item:{...item,...changes}},saved.gear);
    assert.equal(match({}),'highlight');
    assert.equal(match({mods:[]}),undefined);
    assert.equal(match({jewel:base==='Small'?'Large':'Small'}),undefined);
    assert.equal(match({rarity:'unique'}),undefined);
  }
});

test('All jewels with Any mods shows every jewel under the strictest preset', async () => {
  const { makeJewel } = await load('state/items');
  const { bases, sizes } = await load('data/jewels');
  const target = 'slot:jewel';
  assert.equal(gearTargets().get(target).name,'All jewels');
  const rule = {target,action:'show',mods:[]};
  const hero = createNewSave('witch');
  hero.lootFilter = 't0_currency';
  hero.lootGearRules = {t0_currency:[rule]};
  setState(migrateSave(JSON.parse(JSON.stringify(hero))));
  for (const jewel of [...bases,...sizes]) {
    for (const rarity of ['magic','rare']) {
      assert.ok(passesLootFilter({kind:'item',item:{slot:'jewel',jewel,rarity}}));
    }
  }
  for (const item of [makeJewel(80,'unique'),makeJewel(80,'unique',true,true)]) {
    assert.ok(passesLootFilter({kind:'item',item}));
    assert.equal(gearAction({kind:'item',item},[{...rule,mods:[{stat:'hpPct',maxTier:0}]}]),undefined);
  }
  assert.equal(passesLootFilter({kind:'item',item:{slot:'helm',rarity:'rare'}}),false);
  const entry = {kind:'item',item:makeJewel(80,'rare',true)};
  assert.equal(gearAction(entry,[{target:'jewel:'+entry.item.jewel,action:'hide',mods:[]},rule]),'hide');
});

test('saved rules for global defenses on armor follow the local rename',async()=>{
  const { sanitizeGearRules, importFilter, exportFilter } = await load('data/lootFilter');
  const rule = (target,stat) => ({action:'highlight',target,mods:[{stat,maxTier:2}]});
  const old = [rule('slot:chest','armorPct'),rule('slot:helm','eva'),rule('slot:amulet','esPct'),rule('slot:offhand','armor'),rule('slot:offhand','block')];
  const now = [rule('slot:chest','localArmorPct'),rule('slot:helm','localEvasionFlat'),rule('slot:amulet','esPct'),rule('slot:offhand','localArmorFlat'),rule('slot:offhand','localBlockPct')];
  assert.deepEqual(sanitizeGearRules({strict:old},['strict']),{strict:now});
  assert.deepEqual(importFilter(exportFilter('strict',{},old),['strict']).gear,now);
  assert.deepEqual(sanitizeGearRules({strict:[...old,rule('slot:chest','missing')]},['strict']),{});
});

test('every base that can drop has a target that matches it, its family and its slot', async () => {
  const { makeItem, makeJewel } = await load('state/items');
  const { ARMOR_BASES } = await load('data/armorBases');
  const { themes } = await load('data/jewels');
  for (const id of [...ARMOR_BASES.map(b=>'base:'+b.id),...Object.keys(themes).map(t=>'cluster:'+t)]) assert.ok(gearTargets().has(id),id);
  setState(createNewSave('ranger'));
  const matches = (item,target) => gearAction({kind:'item',item},[{action:'hide',target,mods:[]}]) === 'hide';
  for (let i = 0; i < 600; i++) {
    const item = i % 4 ? makeItem(undefined,'rare',1+i%100) : makeJewel(80,'rare',i % 8 === 0);
    const hits = [...gearTargets().keys()].filter(t => matches(item,t));
    const narrowest = item.jewel ? item.cluster ? 'cluster:'+item.cluster.theme : 'jewel:'+item.jewel
      : item.baseId ? 'base:'+item.baseId : item.slot === 'offhand' ? 'offhand:'+item.offhandType : 'slot:'+item.slot.replace(/^ring.$/,'ring');
    assert.deepEqual(hits.sort(),[narrowest,...gearTargets().get(narrowest).within].sort());
    for (const m of item.mods) assert.ok(gearTargets().get(narrowest).stats.has(m.stat),narrowest+' '+m.stat);
  }
});

test('a rule can target several bases with their combined mods', async () => {
  const { placeRule, shadowedBy, sanitizeGearRules, combinedStats } = await load('data/lootFilter');
  const helm = (baseId,defenseBase,stat,tier=1) => ({kind:'item',item:{slot:'helm',rarity:'rare',baseId,defenseBase,mods:[{stat,tier}]}});
  const es = {action:'highlight',target:'base:helm_int_3',also:['base:helm_int_4','base:helm_int_5'],mods:[{stat:'localEsPct',maxTier:1}]};
  for (const id of ['helm_int_3','helm_int_4','helm_int_5']) assert.equal(gearAction(helm(id,'int','localEsPct'),[es]),'highlight');
  assert.equal(gearAction(helm('helm_int_4','int','localEsPct',2),[es]),undefined);
  assert.equal(gearAction(helm('helm_int_2','int','localEsPct'),[es]),undefined);
  const life = {action:'show',target:'base:helm_int_5',also:['base:helm_str_5'],mods:[{stat:'hp',maxTier:1}]};
  assert.equal(gearAction(helm('helm_int_5','int','hp'),[life]),'show');
  assert.equal(gearAction(helm('helm_str_5','str','hp'),[life]),'show');
  const pool = combinedStats(['base:helm_int_5','base:helm_str_5']);
  for (const stat of ['hp','localEsPct','localArmorPct']) assert.ok(pool.has(stat));
  assert.ok(!pool.has('localEvasionPct'));

  const either = {...life,mods:[{stat:'localEsPct',maxTier:1},{stat:'localArmorPct',maxTier:1}],count:1};
  const rules = [es,life,either];
  assert.deepEqual(sanitizeGearRules({strict:rules},['strict']),{strict:rules});
  assert.deepEqual(importFilter(exportFilter('strict',{},rules),LOOT_FILTER_ORDER).gear,rules);
  for (const also of [[],['base:missing'],['base:helm_int_5'],'base:helm_str_5',null]) {
    assert.equal(importFilter(exportFilter('strict',{},[{...life,also}]),LOOT_FILTER_ORDER),undefined);
  }

  const hide = {action:'hide',target:'base:helm_int_5',also:['base:helm_str_5'],mods:[]};
  const show = {action:'show',target:'base:helm_int_5',mods:[]};
  assert.deepEqual(placeRule([life],hide),[life,hide]);
  assert.deepEqual(placeRule([show],hide),[hide]);
  assert.deepEqual(placeRule([hide],show),[show,hide]);
  assert.equal(shadowedBy([hide,show],1),0);
  assert.equal(shadowedBy([show,hide],1),-1);
});

test('new rules take effect without disabling more specific ones', async () => {
  const { placeRule, shadowedBy, sanitizeGearRules } = await load('data/lootFilter');
  const [spine,hideBows] = bowRules;
  const plain = (action,target) => ({action,target,mods:[]});
  assert.deepEqual(placeRule([spine],hideBows),bowRules);
  assert.deepEqual(placeRule([hideBows],spine),bowRules);
  const show = plain('show','base:spine_bow');
  assert.deepEqual(placeRule(bowRules,show),[spine,show,hideBows]);
  assert.deepEqual(placeRule([hideBows],plain('show','type:bow')),[plain('show','type:bow')]);
  assert.deepEqual(placeRule([plain('hide','any'),spine],plain('show','type:bow'))[0],plain('show','type:bow'));
  assert.equal(shadowedBy([hideBows,spine],1),0);
  assert.equal(shadowedBy(bowRules,1),-1);
  assert.equal(shadowedBy([plain('hide','any'),plain('show','slot:jewel')],1),-1);
  const armor = [plain('hide','armor:helm:str'),plain('show','base:body_int_5'),plain('show','offhand:focus'),plain('hide','cluster:life')];
  assert.deepEqual(sanitizeGearRules({strict:armor},['strict']),{strict:armor});
});

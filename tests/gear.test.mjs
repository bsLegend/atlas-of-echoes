import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { makeItem, hasItemTag, normalizeItem, rebuildItemStats } = await load('state/items');
const { affixPool } = await load('data/affixes');
const { WEAPON_BASES, weaponById, pickWeaponBase, weapons, starters, fitsOffhand, weaponError } = await load('data/weapons');
const { SKILLS, gearSkillLevel } = await load('data/skills');
const { createNewSave: freshSave, migrateSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { setState } = await load('state/store');
const { skillBaseCrit, getPlayerStats, computeSkillCastParams, computeSkillDamageBreakdown } = await load('state/stats');
const { renderItemCardHtml, showTooltip } = await load('ui/tooltip');
const { applyOrbMutation, getHinekoraPreview, applyForeseenSnapshot } = await load('ui/modals/crafting');
const { monsterLootBonus, rollDrop, rollCurrency, rollGroundTier, rollLootTier, computeTieredDropChance } = await load('engine/dropRoll');
const {mitigateElements} = await load('engine/ascendancyEffects');
const { castSkill } = await load('engine/combat');
const { STAT_META } = await load('data/statsMeta');
const { castDamage } = await load('engine/damagePipeline');
const weapon = weaponType=>makeItem('weapon','normal',1,0,{weaponType});
const off = offhandType=>makeItem('offhand','normal',1,0,{offhandType});

test('Inverse Images count only allocated nodes of their own wheel, including its Mastery', async () => {
  const { PASSIVE_NODES, PASSIVE_WHEELS, MASTERY_POOLS } = await load('data/passiveTree');
  const { rollInverseImage } = await load('data/inverseImages');
  const hero = createNewSave('ranger');
  setState(hero);
  const wheel = PASSIVE_WHEELS.find(w=>w&&PASSIVE_NODES.filter(n=>n.wheelId===w.wheelId&&n.type!=='mastery').length>=5);
  const image = rollInverseImage(()=>0);
  hero.inverseImages.push(image);
  hero.allocatedNodes.push(PASSIVE_NODES.filter(n=>n.wheelId!==wheel.wheelId)[0].id);
  function checkBonus(count) {
    image.wheelId = null;
    const base = getPlayerStats().dmgPct;
    image.wheelId = wheel.wheelId;
    assert.equal(getPlayerStats().dmgPct - base, count * image.stats.dmgPct);
  }
  checkBonus(0);
  for (const n of PASSIVE_NODES.filter(n=>n.wheelId===wheel.wheelId&&n.type!=='mastery').slice(0,5)) hero.allocatedNodes.push(n.id);
  checkBonus(5);
  hero.allocatedNodes.push(wheel.id);
  hero.allocatedMasteries[wheel.id] = MASTERY_POOLS[PASSIVE_NODES[wheel.id].masteryCat].effects[0].id;
  checkBonus(6);
  hero.allocatedNodes.pop();
  hero.allocatedNodes.pop();
  checkBonus(4);
  hero.playedMs = 123456;
  hero.inverseImages.push({...image}, {wheelId:1,stats:{hp:99999}});
  const restored = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.equal(restored.playedMs,123456);
  assert.deepEqual(restored.inverseImages,[image,{...image,wheelId:null}]);
  delete hero.inverseImages;
  delete hero.playedMs;
  const legacy = migrateSave(hero);
  assert.deepEqual(legacy.inverseImages,[]);
  assert.equal(legacy.playedMs,0);
});

test('vendor progression limits unique tiers before generating item stats', async t => {
  const {vendorTerms, uniqueExaltedPrice} = await load('data/vendor');
  t.mock.method(Math,'random',()=>0);
  for (const [level, slots, tier] of [[1,1,3],[34,1,3],[35,2,2],[74,2,2],[75,3,1],[100,3,1]]) {
    const terms = vendorTerms(level);
    assert.equal(terms.rareSlots,slots);
    const item = makeItem(null,'unique',level,0,{minUniqueTier:terms.minUniqueTier});
    assert.equal(item.utier,tier);
    assert.ok(uniqueExaltedPrice[item.utier]>0);
  }
});

function check(it) {
  const cap = {rare:3,magic:1,normal:0}[it.rarity];
  assert.ok(it.prefixes.length<=cap && it.suffixes.length<=cap);
  assert.equal(it.mods.length,it.prefixes.length+it.suffixes.length);
  assert.equal(new Set(it.mods.map(m=>m.affixId)).size,it.mods.length);
  if (cap) assert.ok(it.mods.length >= (cap===3 ? 4 : 1));
  for (const m of it.mods) {
    const def = affixPool(it).find(a=>a.stat===m.statKey && a.kind===m.kind);
    const tier = def.tiers.find(t=>t.tier===m.tier);
    assert.ok(tier.minILvl<=it.itemLevel);
    assert.deepEqual([m.min,m.max],[tier.min,tier.max]);
    assert.ok(m.value>=m.min && m.value<=m.max && m.value===m.val);
    if (it.slot==='weapon' && /^(phys|fire|cold|light|chaos)Attack$/.test(m.stat)) {
      assert.ok(m.val < m.damageMax && m.damageMax <= m.max);
    }
  }
}

test('two-handed weapons double both bounds of each flat damage tier',()=>{
  const tiers = (type,stat)=>affixPool(weapon(type)).find(a=>a.stat===stat).tiers;
  for (const type of Object.keys(weapons)) {
    const caster = weapons[type][1].includes('caster');
    if (type==='wand_1h') continue;
    const reference = caster ? 'sceptre_1h' : 'sword_1h';
    const stats = caster ? ['fireSpell','coldSpell','lightSpell']
      : ['physAttack','fireAttack','coldAttack','lightAttack','chaosAttack'];
    const scale = ['sword_2h','axe_2h','mace_2h','bow','staff_2h'].includes(type) ? 2 : 1;
    for (const stat of stats) {
      const base = tiers(reference,stat);
      assert.deepEqual(base.map(t=>[t.min,t.max]),[[3,8],[9,14],[15,21],[22,30],[31,40]]);
      assert.deepEqual(tiers(type,stat),base.map(t=>({...t,min:t.min*scale,max:t.max*scale})));
    }
    if (!caster) assert.deepEqual(tiers(type,'localPhys'),tiers(reference,'localPhys'));
  }
});

test('wand tiers use their own gates while staff caster ranges stay doubled',()=>{
  const wand = affixPool(weapon('wand_1h'));
  const staff = affixPool(weapon('staff_2h'));
  const find = stat=>wand.find(a=>a.stat===stat);
  for (const stat of ['spellDamage','fireSpellPct','coldSpellPct','lightSpellPct']) {
    assert.deepEqual(find(stat).tiers.map(t=>[t.minILvl,t.min,t.max]),
      [[2,10,19],[11,20,29],[23,30,39],[35,40,54],[46,55,69],[58,70,84],[64,85,99],[84,100,109]]);
    assert.deepEqual(staff.find(a=>a.stat===stat).tiers.map(t=>[t.min,t.max]),
      [[80,108],[110,138],[140,168],[170,198],[200,218]]);
  }
  assert.deepEqual(find('hybridSpell').tiers.slice(-3).map(t=>[t.min,t.max,t.bonus.min,t.bonus.max]),
    [[31,36,34,37],[37,43,38,41],[44,49,42,45]]);
  assert.equal(find('dotMulti').kind,'suffix');
  assert.deepEqual(find('dotMulti').tiers.map(t=>[t.min,t.max,t.minILvl]),[[7,11,44],[12,15,55],[16,19,68],[20,23,76],[24,26,82]]);
  assert.ok(!affixPool(weapon('sceptre_1h')).some(a=>a.stat==='hybridSpell'));
  assert.deepEqual(find('spellLevel').tiers.map(t=>[t.minILvl,t.min,t.max]),[[55,2,2]]);
  for (const elem of ['phys','fire','cold','light','chaos']) {
    const stat = elem+'SpellLevel';
    assert.deepEqual(find(stat).tiers.map(t=>[t.minILvl,t.min,t.max]),[[2,2,2]]);
    const sk = {kind:'spell',elem,tags:[]};
    const stats = {gear:{[stat]:2}};
    assert.equal(gearSkillLevel(sk,stats),2);
    assert.equal(gearSkillLevel({...sk,kind:'attack'},stats),0);
    assert.equal(gearSkillLevel({...sk,elem:elem==='fire'?'cold':'fire'},stats),0);
  }
});

test('a fractured gem level excludes only that exact modifier on a Chaos reroll',t=>{
  for (const [weaponType,baseId,stat,affixId] of [
    ['sceptre_1h','driftwood_sceptre','spellLevel','skillLevel'],
    ['wand_1h','spiraled_wand','physSpellLevel','wandElementLevel']
  ]) {
    const saved = normalizeItem({slot:'weapon',rarity:'rare',ilvl:100,weaponType,baseId,
      mods:[{stat,affixId,kind:'prefix',tier:1,min:1,max:1,val:1,fractured:true}]});
    assert.equal(saved.mods[0].affixId,stat);
    // Fill the suffixes first, then pick the last available level prefixes.
    const random = t.mock.method(Math,'random',()=>.999999);
    applyOrbMutation(saved,'chaos');
    random.mock.restore();
    const levels = saved.mods.filter(m=>m.stat.endsWith('Level'));
    assert.equal(levels.length,3,weaponType);
    assert.equal(new Set(levels.map(m=>m.stat)).size,3);
    const expected = weaponType==='wand_1h' ? 2 : 1;
    const fracture = levels.find(m=>m.stat===stat && m.fractured);
    assert.deepEqual([fracture.min,fracture.max,fracture.val],[expected,expected,expected]);
    if (weaponType==='wand_1h') assert.ok(levels.every(m=>m.val===2));
  }
});

test('physical damage and accuracy roll independently on one local prefix',async t=>{
  const {fillAffixes} = await load('state/items');
  const bow = weapon('bow');
  bow.rarity='rare';
  const pool = affixPool(bow);
  const hybrid = pool.find(a=>a.stat==='hybridPhys');
  assert.deepEqual(hybrid.tiers.map(t=>[t.tier,t.min,t.max,t.bonus.min,t.bonus.max]),[
    [5,20,24,21,46],[4,25,34,47,72],[3,45,54,98,124],[2,55,64,124,149],[1,75,79,175,200]
  ]);
  const choices = pool.filter(a=>a.tiers[0].minILvl===1);
  const rolls = [(choices.indexOf(hybrid)+.5)/choices.length,0,.99999,0,0,.99999];
  t.mock.method(Math,'random',()=>rolls.shift() ?? 0);
  fillAffixes(bow,1);
  bow.mods.push({stat:'accuracy',kind:'suffix',val:30,fractured:true});
  const saved = normalizeItem(JSON.parse(JSON.stringify(bow)));
  assert.equal(saved.prefixes.length,1);
  assert.deepEqual([saved.physMin,saved.physMax,saved.stats.accuracy],[6,16,76]);
  assert.match(renderItemCardHtml(saved),/Increased Physical Damage.*46.*Accuracy Rating/);
  assert.ok(applyOrbMutation(saved,'divine').ok);
  assert.deepEqual([saved.physMin,saved.physMax,saved.stats.accuracy],[6,16,51]);
  assert.equal(saved.mods[0].val,24);
});

test('hybrid spell prefix rolls both stats, stacks, survives saving and rerolls together',async t=>{
  const {fillAffixes} = await load('state/items');
  const it = normalizeItem({slot:'weapon',rarity:'normal',ilvl:40,weaponType:'wand_1h',baseId:'spiraled_wand',mods:[]});
  it.rarity='rare';
  const choices = affixPool(it).filter(a=>a.tiers[0].minILvl<=40);
  const weights = choices.map(a=>a.tiers.reduce((w,t)=>w+(t.minILvl<=40?t.weight:0),0));
  const sum = list=>list.reduce((a,b)=>a+b,0);
  const pick = (sum(weights.slice(0,choices.findIndex(a=>a.stat==='hybridSpell')))+.03)/sum(weights);
  const rolls = [pick,0,0,0];
  t.mock.method(Math,'random',()=>rolls.shift() ?? .99999);
  fillAffixes(it,1);
  it.mods.push({stat:'spellDamage',kind:'prefix',val:40,min:40,max:54,tier:5,fractured:true});
  const saved = normalizeItem(JSON.parse(JSON.stringify(it)));
  assert.equal(saved.prefixes.length,2);
  assert.deepEqual([saved.stats.spellDamage,saved.stats.mp],[48,17]);
  assert.match(renderItemCardHtml(saved),/Maximum Mana/);
  assert.ok(applyOrbMutation(saved,'divine').ok);
  assert.deepEqual([saved.stats.spellDamage,saved.stats.mp],[52,20]);
});

test('every equipment pool respects level gates, caps and families through crafting',()=>{
  const bases = [
    ...Object.keys(weapons).map(weaponType=>['weapon',{weaponType}]),
    ...['quiver','focus','shield'].map(offhandType=>['offhand',{offhandType}]),
    ...['helm','boots','chest','gloves','ring1','ring2','belt','amulet'].map(s=>[s,{}])
  ];
  for (const [slot,opts] of bases) for (const level of [1,19,20,39,40,49,50,59,60,77,78,100]) {
    const item = makeItem(slot,'normal',level,0,opts);
    for (const a of affixPool(item)) {
      if (a.stat==='moveSpeed') assert.equal(slot,'boots');
      if (a.stat.startsWith('bow')) assert.equal(opts.offhandType,'quiver');
      a.tiers.forEach((t,i,tiers)=>{
        assert.ok(t.min<=t.max);
        if (opts.weaponType==='wand_1h') {
          assert.ok(t.weight>0 && (!i || t.minILvl>tiers[i-1].minILvl));
          if (t.highMin!=null) assert.ok(t.min<=t.lowMax && t.lowMax<=t.highMin && t.highMin<=t.max);
        } else if (i) {
          assert.ok(t.min>tiers[i-1].max);
          if (t.tier===4 && tiers[i-1].weight===1500) assert.equal(t.weight,1500);
          else assert.ok(t.weight<tiers[i-1].weight);
        }
      });
    }
    check(item);
    for (const orb of ['transmute','scouring','alchemy','chaos']) {
      assert.ok(applyOrbMutation(item,orb).ok);
      check(item);
    }
    for (let i=item.mods.length;i<6;i++) {
      assert.ok(applyOrbMutation(item,'exalted').ok);
      assert.equal(item.mods.length,i+1);
    }
    assert.equal(applyOrbMutation(item,'exalted').ok,false);
    const signature = ()=>[...item.mods,...item.implicits].map(m=>[m.affixId,m.kind,m.tier,m.min,m.max]);
    const before = signature();
    const implicitRolls = structuredClone([item.baseStat,item.implicits]);
    assert.ok(applyOrbMutation(item,'divine').ok);
    assert.deepEqual([item.baseStat,item.implicits],implicitRolls);
    assert.deepEqual(signature(),before);
    check(item);
    for (const rarity of ['magic','rare']) check(makeItem(slot,rarity,level,0,{...opts,rarityBonus:100}));
  }
});

test('drop tiers guarantee their strongest affixes without exceeding the item level',()=>{
  const slots = [...Object.keys(weapons).map(weaponType=>['weapon',{weaponType}]),
    ...['quiver','focus','shield'].map(offhandType=>['offhand',{offhandType}]),
    ...['helm','boots','chest','gloves','ring1','belt','amulet'].map(s=>[s,{}])];
  for (const [slot,opts] of slots) for (const level of [1,20,40,60,78,85]) for (let lootTier=1;lootTier<=5;lootTier++) for (const rarity of ['magic','rare']) {
    const item = makeItem(slot,rarity,level,0,{...opts,lootTier});
    const top = [1,20,40,60,78].filter(min=>min<=level).length;
    assert.equal(item.lootTier,Math.min(lootTier,top));
    check(item);
    // Wands have their own level gates, so only their full pool can promise every tier.
    if (opts.weaponType==='wand_1h' && level<78) continue;
    const tiers = item.mods.map(m=>m.tier);
    const limits = [[4],[4,4],[3,3,4,4],[2,2,3,3,4,4],[1,1,2,2,3,3]][item.lootTier-1];
    if (level>=20) tiers.forEach((tier,i)=>assert.ok(tier<=(limits[i]??99),slot+' drop T'+lootTier+' '+tiers));
  }
  const caster = makeItem('weapon','rare',85,0,{weaponType:'wand_1h',lootTier:5});
  assert.ok(!/QUALITY|\[T5\]/.test(renderItemCardHtml(caster)));
  for (const rarity of ['normal','unique']) assert.ok(!('lootTier' in makeItem('helm',rarity,85,0,{lootTier:1})));
  assert.ok(!('lootTier' in makeItem('helm','rare',85)));
});

test('Item Rarity raises tier conversion and the share of T5 and T4',t=>{
  assert.equal(rollGroundTier('normal',1000),undefined);
  assert.equal(rollGroundTier('unique',1000),undefined);
  for (const [rarity,base,cap] of [['magic',.06,.45],['rare',.14,.78]]) {
    let last = 0;
    for (const iir of [0,100,400,2000]) {
      const chance = computeTieredDropChance(iir,rarity);
      assert.ok(chance>last && chance<cap+1e-9);
      if (!iir) assert.ok(Math.abs(chance-base)<1e-9);
      last = chance;
    }
  }
  let sample;
  t.mock.method(Math,'random',()=>sample);
  const shares = iir=>{
    const n = Array(6).fill(0);
    for (let i=0;i<5000;i++) { sample=(i+.5)/5000; n[rollLootTier(iir)]++; }
    return n;
  };
  const low = shares(0), high = shares(300);
  assert.deepEqual(low.slice(1),[2250,1500,800,350,100]);
  assert.ok(high[5]>2*low[5] && high[4]>low[4] && high[1]<low[1] && high[5]<high[4]);
});

test('monster drops carry tiers driven by player and map rarity, not the monster bonus',()=>{
  const share = (rarityBonus,monster)=>{
    let tiered=0, total=0;
    for (let i=0;i<60000;i++) {
      const {item} = rollDrop({monster,rarityBonus,level:80,classId:'ranger',dropMult:1,opts:{},pb:{}});
      if (!item) continue;
      if (!['magic','rare'].includes(item.rarity)) { assert.equal(item.lootTier,undefined); continue; }
      if (item.rarity!=='rare') continue;
      total++; tiered += Number(item.lootTier>=1 && item.lootTier<=5);
    }
    return tiered/total;
  };
  assert.ok(Math.abs(share(1)-computeTieredDropChance(0,'rare'))<.05);
  assert.ok(Math.abs(share(3)-computeTieredDropChance(200,'rare'))<.05);
  assert.ok(Math.abs(share(1,{multiplier:3.5,iiq:0,iir:400})-computeTieredDropChance(0,'rare'))<.05);
});

test('Regal preserves Magic rolls, adds one legal affix and matches its preview',()=>{
  const hero = createNewSave('ranger');
  delete hero.currencies.regal;
  assert.equal(migrateSave(hero).currencies.regal,0);
  for (const level of [1,50,85]) {
    const item = makeItem('ring','magic',level);
    const before = structuredClone(item);
    for (const invalid of [{rarity:'normal'},{rarity:'rare'},{rarity:'unique'},{corrupted:true},{mirrored:true}])
      assert.equal(applyOrbMutation({...item,...invalid},'regal').ok,false);
    assert.ok(applyOrbMutation(item,'regal').ok);
    assert.equal(item.rarity,'rare');
    assert.deepEqual(item.implicits,before.implicits);
    assert.deepEqual(item.mods.slice(0,-1),before.mods);
    assert.equal(item.mods.length,before.mods.length+1);
    assert.equal(new Set(item.mods.map(m=>m.affixId)).size,item.mods.length);
    before.foreseeing = {seed:123,previews:{}};
    const preview = getHinekoraPreview(before,'regal');
    applyForeseenSnapshot(before,preview.outcomeItem);
    assert.deepEqual(before.mods,preview.outcomeItem.mods);
    assert.equal(before.prefixes.length+before.suffixes.length,before.mods.length);
  }
});

test('Star Essence guarantees local Energy Shield on ES bases and Life on other armour',()=>{
  for (const slot of ['helm','chest','gloves','boots','offhand']) {
    for (const defenseBase of ['int','str','dex']) {
      const item=makeItem(slot,'normal',84,0,{defenseBase,...(slot==='offhand' && {offhandType:'shield'})});
      assert.ok(applyOrbMutation(item,'essence').ok);
      assert.equal(item.mods[0].stat,defenseBase==='int'?'localEsFlat':'hp');
      if (defenseBase==='int') assert.ok(item.stats.es>item.baseEs);
    }
  }
});

test('currency weights and bonus rolls preserve the requested scarcity',async t=>{
  const { balanceBonusOrb } = await load('data/currencies');
  let sample, call, common;
  t.mock.method(Math,'random',()=>call++ === 0 ? sample : common);
  const counts = {};
  for (let i=0;i<24000;i++) {
    sample=(i+0.5)/24000;
    common=((i%3)+0.5)/3;
    call=0;
    const {curId}=rollCurrency(1);
    counts[curId]=(counts[curId]||0)+1;
  }
  assert.ok(counts.annulment>0);
  assert.equal(counts.essence,counts.annulment);
  for (const [id,weight] of Object.entries({regal:36,alchemy:36,chaos:31/6,exalted:28/3,vaal:8/5}))
    assert.ok(Math.abs(counts[id]-weight*100)<=1,id);
  for (const [id,factor] of Object.entries({chaos:6,exalted:3,vaal:5})) {
    common=0;
    let kept=0;
    for (let i=0;i<60;i++) {
      call=0;
      sample=(i+0.5)/60;
      if (balanceBonusOrb(id)===id) kept++;
    }
    assert.equal(kept,60/factor);
  }
  assert.equal(balanceBonusOrb('volatile_vaal'),'volatile_vaal');
});

const { UNIQUES, UNIQUE_FLAVOR, MAGES_LEGACY_KEYS, getMagebloodSummary } = await load('data/uniques');
const { buildCodexPreviewItem } = await load('ui/modals/codexModal');
const unique = (uniqueId, level=97) => makeItem(null,'unique',level,0,{uniqueId,inMirage:true,source:'pinnacle'});

test('unique definitions have distinct IDs, effects and matching flavor',()=>{
  assert.equal(UNIQUES.length,192);
  for (const key of ['id','fx']) assert.equal(new Set(UNIQUES.map(u=>u[key])).size,UNIQUES.length);
  assert.deepEqual(UNIQUES.filter(u=>!UNIQUE_FLAVOR[u.fx]).map(u=>u.fx).sort(),
    ['djinn_sash','legacy_fury','solid_river','volkuur','yoke']);
});

test('Le Heup rolls independently on drop and keeps its ranges through reload and Divine',t=>{
  let i=0;
  const random=t.mock.method(Math,'random',()=>[0,.25,.5,.999][i++%4]);
  const ring=unique('le_heup');
  assert.deepEqual(Object.values(ring.stats).sort((a,b)=>a-b),[16,18,20,24]);
  for (const range of Object.values(ring.rollRanges)) assert.deepEqual(range,[16,24]);
  random.mock.mockImplementation(()=>0);
  const saved=normalizeItem(structuredClone(ring));
  assert.deepEqual(saved.stats,ring.stats);
  assert.deepEqual(saved.rollRanges,ring.rollRanges);
  applyOrbMutation(saved,'divine');
  assert.deepEqual(Object.values(saved.stats),[16,16,16,16]);
});

test('unique drops roll within level-independent Divine ranges and preserve fixed stats',async()=>{
  const pool = UNIQUES.filter(u=>!['lone_walkers_boots','solid_river','whispers_of_infinity','jiquanis_potential','grace_of_the_goddess'].includes(u.id));
  assert.equal(pool.length,187);
  const {uniqueArmorBase,uniqueLocalKey} = await load('data/uniqueArmorBases');
  for (const u of pool) {
    const expected = Object.fromEntries(Object.entries(u).filter(([k,v])=>k!=='utier' && !k.startsWith('local') && typeof v==='number')
      .map(([k,v])=>[uniqueArmorBase(u) ? uniqueLocalKey(u,k) : k,v]));
    const preview = buildCodexPreviewItem(u);
    assert.deepEqual(preview.stats,expected,u.id);
    const high = unique(u.id);
    const divined = structuredClone(high);
    applyOrbMutation(divined,'divine');
    assert.deepEqual(divined.implicits,high.implicits,u.id);
    for (const item of [unique(u.id,1),high,divined]) {
      assert.deepEqual(item.rollRanges,preview.rollRanges,u.id);
      for (const [k,v] of Object.entries(expected)) {
        if (v<=0) assert.equal(item.stats[k],v,u.id);
        else assert.ok(item.stats[k]>=item.rollRanges[k][0] && item.stats[k]<=item.rollRanges[k][1],u.id);
      }
    }
  }
  assert.deepEqual(unique('kalandra_touch').stats,{});
  assert.deepEqual(unique('eternity',97).rollRanges.hp,[240,366]);
  const legacyEternity = normalizeItem({
    name:'Eternity', slot:'belt', rarity:'unique', fx:'eternity', ilvl:97,
    stats:{ hp:1661 }, rollRanges:{ hp:[1329,2026] }, eternityCaps:{ morale:160, nightmare:160, shadow:160, guard:160 }
  });
  assert.equal(legacyEternity.stats.hp,300);
  assert.deepEqual(legacyEternity.rollRanges.hp,[240,366]);
  const maxDivinedEternity = normalizeItem({
    name:'Eternity', slot:'belt', rarity:'unique', fx:'eternity', ilvl:97,
    stats:{ hp:2026 }, rollRanges:{ hp:[1329,2026] }, eternityCaps:{ morale:160, nightmare:160, shadow:160, guard:160 }
  });
  assert.equal(maxDivinedEternity.stats.hp,366);
  const volatileEternity = normalizeItem({
    name:'Eternity', slot:'belt', rarity:'unique', fx:'eternity', ilvl:97, volatileCorrupted:true,
    stats:{ hp:420 }, rollRanges:{ hp:[240,366] }, eternityCaps:{ morale:160, nightmare:160, shadow:160, guard:160 }
  });
  assert.equal(volatileEternity.stats.hp,420);
  assert.deepEqual(unique('lone_walkers_boots').rollRanges,{localEvasionFlat:[350,500],speed:[110,135],auraEffAt4Auras:[15,30]});
});

test('unique weapons use fixed bases and local ranges across levels, Codex and reloads',()=>{
  const expected = {
    starforge:['vaal_greatsword',326,666,5,1.35],
    atziri_disf:['vaal_axe',425,698,5,1.288],
    voidforge:['vaal_greatsword',207,416,5,1.35],
    ngamahu:['despot_axe',226,371,5,1.54],
    cospri:['jewelled_foil',32,60,7.15,1.792,70],
    windripper:['spine_bow',38,116,8.775,1.596,155],
    deaths_opus:['harbinger_bow',151,378,7.425,1.272],
    quill_rain:['short_bow',8,22,5,3],
    arakaali_fang:['ambusher',49,192,8.3,1.736,0,58],
    wasp_nest:['imperial_claw',58,150,8.05,1.888,0,46],
    void_bat:['prophecy_wand',26,48,8.7,1.5],
    obliteration:['imbued_wand',28,52,8,1.6],
    poets_pen:['carved_wand',11,21,8,1.736],
    cold_iron:['platinum_kris',24,86,8.7,1.3],
    sire_shards:['maelstrom_staff',66,118,8,1.25]
  };
  // Grace of the Goddess rolls its local damage; see its own test.
  for (const u of UNIQUES.filter(u=>u.slot==='weapon' && u.id!=='grace_of_the_goddess')) {
    const b = weaponById.get(u.baseId);
    assert.ok(b,u.id);
    const phys = (n,i)=>Math.round((n+(u.localFlatPhys?.[i] ?? 0))*(100+(u.localPhys ?? 0))/100);
    const avg = ([a,z]=[0,0])=>(a+z)/2;
    const [base,min,max,crit,aps,ele=0,chaos=0] = expected[u.id] ?? [
      b.id,phys(b.physMin,0),phys(b.physMax,1),b.baseCrit*(1+(u.localCrit ?? 0)/100),
      b.baseAps*(1+(u.localAps ?? 0)/100),
      avg(u.localFlatFire)+avg(u.localFlatCold)+avg(u.localFlatLight),avg(u.localFlatChaos)
    ];
    const low = unique(u.id,1);
    for (const it of [low,unique(u.id),buildCodexPreviewItem(u),normalizeItem(structuredClone(low))]) {
      assert.deepEqual([it.baseId,it.physMin,it.physMax],[base,min,max],u.id);
      assert.ok(Math.abs(it.baseCrit-crit)<1e-8 && Math.abs(it.aps-aps)<1e-8,u.id);
      assert.ok(Math.abs(it.pDps-(min+max)/2*aps)<1e-8,u.id);
      assert.ok(Math.abs(it.eDps-ele*aps)<1e-8 && Math.abs(it.cDps-chaos*aps)<1e-8,u.id);
      assert.equal(it.totalDps,it.pDps+it.eDps+it.cDps);
    }
  }
  assert.match(renderItemCardHtml(unique('cospri')), /7\.15%/);
  const wasp = unique('wasp_nest');
  assert.equal(equippedStats({weapon:wasp}).gear.lifeOnHit,40+wasp.stats.lifeOnHit);
});

test('Grace of the Goddess keeps rolled local damage through reload, Divine and volatile corruption',t=>{
  const wand = unique('grace_of_the_goddess',1);
  const base = weaponById.get('prophecy_wand');
  const check = (it,pct=it.stats.localPhys) => {
    assert.equal(it.physMin,Math.round(base.physMin*(100+pct)/100));
    assert.equal(it.physMax,Math.round(base.physMax*(100+pct)/100));
    assert.ok(Math.abs(it.pDps-(it.physMin+it.physMax)/2*it.aps)<1e-8);
  };
  assert.deepEqual([wand.weaponType,wand.baseCrit,wand.aps],['wand_1h',8.7,1.5]);
  for (const [stat,[min,max]] of Object.entries({localPhys:[300,350],physAsExtraFire:[10,50],physAsExtraCold:[10,50],
    physAsExtraLight:[10,50],maxSacredWispsBonus:[1,1],summonedSacredWispsBonus:[1,1]})) {
    assert.ok(wand.stats[stat]>=min && wand.stats[stat]<=max,stat);
    assert.deepEqual(wand.rollRanges[stat],[min,max]);
  }
  assert.equal(wand.implicits.length,1);
  assert.ok(wand.implicits[0].stat==='spellDamage' && wand.implicits[0].val>=36 && wand.implicits[0].val<=40);
  check(wand);
  const saved = normalizeItem(JSON.parse(JSON.stringify(wand)));
  assert.deepEqual([saved.stats,saved.implicits,saved.pDps],[wand.stats,wand.implicits,wand.pDps]);
  const roll = t.mock.method(Math,'random',()=>0);
  applyOrbMutation(saved,'divine');
  assert.equal(saved.stats.localPhys,300);
  check(saved);
  roll.mock.mockImplementation(()=>.9999);
  applyOrbMutation(saved,'divine');
  assert.equal(saved.stats.localPhys,350);
  check(normalizeItem(structuredClone(saved)));
  applyOrbMutation(saved,'volatile_vaal');
  roll.mock.restore();
  check(saved);
  check(normalizeItem(structuredClone(saved)));
  check(buildCodexPreviewItem(UNIQUES.find(u=>u.id==='grace_of_the_goddess')),325);
  const html = renderItemCardHtml(wand);
  assert.equal(html.split('Increased Physical Damage').length,2);
  assert.match(html,/of Physical Damage as Extra Lightning Damage/);
});

test('Grace of the Goddess adds each element from Physical Damage and stacks across two wands',()=>{
  const wand = unique('grace_of_the_goddess');
  Object.assign(wand.stats,{physAsExtraFire:10,physAsExtraCold:20,physAsExtraLight:30});
  const one = equippedStats({weapon:wand});
  const {base} = computeSkillDamageBreakdown('kinetic_blast',one,[],1);
  for (const [e,pct] of [['fire',.1],['cold',.2],['light',.3]]) assert.ok(Math.abs(base[e]-base.phys*pct)<1e-6,e);
  assert.deepEqual([one.maxSacredWispsBonus,one.summonedSacredWispsBonus],[1,1]);
  const two = equippedStats({weapon:wand,offhand:{...structuredClone(wand),slot:'weapon'}});
  assert.deepEqual([two.maxSacredWispsBonus,two.summonedSacredWispsBonus],[2,2]);
});

test('Lost Unity drops in the core pool with exact ranges and raises every defense',()=>{
  const ring = makeItem('ring1','unique',80,0,{uniqueId:'lost_unity'});
  const [implicit] = ring.implicits;
  assert.ok(implicit.stat==='globalDefenses' && implicit.val>=5 && implicit.val<=7);
  assert.deepEqual([ring.rollRanges.elemRes,ring.rollRanges.chaosRes],[[10,20],[23,37]]);
  assert.deepEqual([ring.grantedAuraId,ring.grantedAuraLvl],['herald_of_the_hive',30]);
  const saved = normalizeItem(structuredClone(ring));
  assert.deepEqual([saved.stats,saved.implicits,saved.rollRanges],[ring.stats,ring.implicits,ring.rollRanges]);
  const none = equippedStats({}), worn = equippedStats({ring1:ring});
  for (const key of ['armorPct','evaPct','esPct']) assert.equal(worn[key]-none[key],implicit.val,key);
  assert.match(renderItemCardHtml(ring),/Grants Level 30 Herald of the Hive/);
});

test('legacy unique weapons replace random bases and obsolete rolls while preserving upgrades',()=>{
  const hero = createNewSave('ranger');
  hero.equipped.weapon = {slot:'weapon',rarity:'unique',id:'windripper',ilvl:10,
    stats:{dmg:55,attackSpeed:14,bowCrit:4,coldAttack:32,lightAttack:32,iiq:17},
    rollRanges:{dmg:[40,60],attackSpeed:[10,18],bowCrit:[3,5],iiq:[12,18]},baseStat:{stat:'dmg',val:55}};
  hero.inventory = [{slot:'weapon',rarity:'unique',fx:'poet',baseId:'royal_bow',weaponType:'bow',
    implicits:[{source:'base',stat:'elementalAttack',val:18},{source:'corruption',stat:'hp',val:10}]}];
  const save = migrateSave(JSON.parse(JSON.stringify(migrateSave(hero))));
  const bow = save.equipped.weapon;
  assert.equal(bow.baseId,'spine_bow');
  assert.equal(bow.baseStat,undefined);
  assert.deepEqual(bow.stats,{iiq:17,iir:30});
  assert.deepEqual(bow.rollRanges,{iiq:[12,18],iir:[24,37]});
  assert.deepEqual([bow.coldMin,bow.coldMax,bow.lightMin,bow.lightMax],[55,105,20,130]);
  const wand = save.inventory[0];
  assert.equal(wand.weaponType,'wand_1h');
  assert.deepEqual(wand.implicits.map(m=>m.stat),['hp','spellDamage']);
});

test('weapon families open two adjacent tiers and the entire endgame triad',()=>{
  assert.equal(new Set(WEAPON_BASES.map(b=>b.id)).size,123);
  for (const type of Object.keys(weapons)) {
    const bases = WEAPON_BASES.filter(b=>b.weaponType===type);
    assert.deepEqual(bases.filter(b=>!b.cannotRollCaster).map(b=>b.minILvl),[1,10,20,30,40,50,60,68,74,78]);
    for (const b of bases) {
      for (const m of b.implicit || []) assert.ok(STAT_META[m.stat],m.stat);
      const item = normalizeItem({slot:'weapon',weaponType:type,rarity:'normal',ilvl:b.minILvl,baseId:b.id,mods:[]});
      const mult = b.name === 'Runic Hatchet' ? 1.12 : 1;
      assert.deepEqual([item.baseName,item.physMin,item.physMax,item.baseCrit,item.baseAps],
        [b.name,Math.round(b.physMin*mult),Math.round(b.physMax*mult),b.baseCrit,b.baseAps]);
      assert.deepEqual(item.implicits.map(m=>[m.stat,m.val]),(b.implicit || []).map(m=>[m.stat,m.min]));
      assert.ok(item.baseId && !item.baseStat && !item.stats.dmg);
    }
    for (let level=1;level<=100;level++) {
      const expected = bases.filter(b=>!b.cannotRollCaster && b.minILvl<=level).slice(level>=78?-3:-2);
      const attack = bases.findLast(b=>b.cannotRollCaster && b.minILvl<=level);
      if (attack) expected.push(attack);
      const actual = expected.map((_,i)=>pickWeaponBase(type,level,i/expected.length));
      assert.deepEqual([...new Set(actual)],expected);
    }
  }
});

test('local physical prefixes rebuild from the base once, survive saves and scour cleanly',()=>{
  const bow = weapon('bow');
  assert.equal(bow.name,'Crude Bow');
  assert.deepEqual(bow.implicits,[]);
  bow.rarity='rare';
  bow.mods=[{stat:'physAttack',val:5},{stat:'localPhys',val:75},{stat:'hybridPhys',val:25}];
  rebuildItemStats(bow);
  const restored = normalizeItem(JSON.parse(JSON.stringify(bow)));
  assert.deepEqual([restored.physMin,restored.physMax],[20,36]);
  assert.equal(restored.stats.accuracy,75);
  const html = renderItemCardHtml(restored);
  assert.match(html,/Physical Damage:.*20&ndash;36.*Critical Strike Chance:.*5.0%.*Attacks per Second:.*1.40.*poe-divider/s);
  assert.doesNotMatch(html,/Added Physical & Spell Damage/);
  const st = equippedStats({weapon:restored});
  assert.equal(st.gear.physAttack,undefined);
  assert.ok(applyOrbMutation(restored,'scouring').ok);
  assert.deepEqual([restored.name,restored.physMin,restored.physMax],['Crude Bow',5,13]);
});

test('local damage, speed and DPS rebuild from rolls and stay out of global gear',()=>{
  const bow = weapon('bow');
  bow.rarity='rare';
  bow.mods=[{stat:'physAttack',val:3,damageMax:7},{stat:'localPhys',val:120},
    {stat:'fireAttack',val:4,damageMax:8},{stat:'attackSpeed',val:20}];
  rebuildItemStats(bow);
  assert.deepEqual([bow.physMin,bow.physMax,bow.fireMin,bow.fireMax],[18,44,4,8]);
  assert.equal(bow.aps,1.4*1.2);
  assert.equal(bow.pDps,31*bow.aps);
  assert.equal(bow.eDps,6*bow.aps);
  assert.equal(bow.totalDps,bow.pDps+bow.eDps);
  assert.equal(normalizeItem(structuredClone(bow)).totalDps,bow.totalDps);
  const html=renderItemCardHtml(bow);
  assert.match(html,/Added 3 to 7 Physical Damage/);
  assert.match(html,/Added 4 to 8 Fire Damage/);
  assert.match(html,/Total DPS: <b>62.2/);
  const st=equippedStats({weapon:bow,ring1:{stats:{fireAttack:2}}});
  assert.equal(st.gear.fireAttack,2);
  assert.equal(st.gear.localPhys,undefined);
  assert.equal(st.gear.attackSpeed,undefined);
  for (const roll of [0,0.5,1]) {
    const hit=computeSkillDamageBreakdown('split_arrow',st,[],1,{weaponRoll:roll});
    assert.ok(Math.abs(hit.base.fire-(6+4*roll)*SKILLS.split_arrow.dmg)<1e-8);
  }
  assert.ok(applyOrbMutation(bow,'scouring').ok);
  assert.equal(bow.eDps,0);
  assert.equal(bow.totalDps,9*1.4);
});

test('Divine rerolls both endpoints and dual wield averages local damage before attack scaling',t=>{
  const main=weapon('claw'), offhand=weapon('axe_1h');
  main.rarity='rare';
  main.mods=['coldAttack','lightAttack','chaosAttack'].map(stat=>({stat,kind:'prefix',val:3,min:3,max:8,tier:5}));
  t.mock.method(Math,'random',()=>0.999);
  assert.ok(applyOrbMutation(main,'divine').ok);
  for (const m of main.mods) assert.deepEqual([m.val,m.damageMax],[5,8]);
  assert.equal(main.eDps,13*main.aps);
  assert.equal(main.cDps,6.5*main.aps);
  const st=equippedStats({weapon:main,offhand});
  for (const e of ['cold','light','chaos']) {
    assert.equal(st.weapon[e+'Min'],2.5);
    assert.equal(st.weapon[e+'Max'],4);
    assert.equal(computeSkillDamageBreakdown('cleave',st).base[e],3.25*SKILLS.cleave.dmg*1.2);
  }
  assert.deepEqual(computeSkillDamageBreakdown('arc',st).base,computeSkillDamageBreakdown('arc',{...st,weapon:null}).base);
  const wind=unique('windripper');
  const stats=equippedStats({weapon:wind});
  assert.deepEqual([stats.weapon.lightMin,stats.weapon.lightMax],[20,130]);
  assert.equal(stats.weapon.baseCrit,wind.baseCrit);
  assert.equal(stats.gear.lightAttack,undefined);
});

test('bows share suffix slots for projectile levels and tiered additional projectiles',()=>{
  const bow=weapon('bow');
  const pool=affixPool(bow);
  for (const stat of ['projectileLevel','extraProj']) {
    const mods=pool.filter(m=>m.stat===stat);
    assert.deepEqual(mods.map(m=>m.kind),['suffix']);
    assert.deepEqual(mods[0].tiers.map(t=>[t.minILvl,t.min,t.max]),[[50,1,1],[78,2,2]]);
  }
  assert.equal(affixPool(off('quiver')).find(m=>m.stat==='extraProj').tiers[0].max,1);
  bow.rarity='rare';
  bow.mods=[{stat:'projectileLevel',val:1,kind:'prefix'},{stat:'extraProj',val:2,kind:'suffix'}];
  normalizeItem(bow);
  assert.equal(bow.suffixes.length,2);
  assert.equal(equippedStats({weapon:bow}).extraProj,2);
});

test('weapon range, crit and APS apply to attacks independently of spells',t=>{
  const main = weapon('claw'), offhand = weapon('axe_1h');
  const st = equippedStats({weapon:main,offhand});
  const plain = {...st,weapon:null};
  assert.deepEqual(st.weapon,{physMin:5,physMax:11,baseCrit:6.15,baseAps:1.55});
  const damage = (id,stats)=>computeSkillDamageBreakdown(id,stats).base.phys;
  const speed = (id,stats)=>computeSkillCastParams(id,stats).effSpdMult;
  assert.equal(damage('ethereal_knives',st),damage('ethereal_knives',plain));
  assert.equal(speed('arc',st),speed('arc',plain));
  assert.equal(skillBaseCrit(SKILLS.arc,st),skillBaseCrit(SKILLS.arc,plain));
  assert.equal(skillBaseCrit(SKILLS.cleave,st),st.crit+(6.15-st.classCrit));
  assert.ok(Math.abs(speed('cleave',st)/speed('cleave',plain)-1.55)<1e-8);
  const base = damage('cleave',plain);
  assert.equal(damage('cleave',st),base+8*SKILLS.cleave.dmg*1.2);
  const rng = t.mock.method(Math,'random',()=>0);
  assert.equal(castDamage('cleave',st,[],1).base.phys,base+5*SKILLS.cleave.dmg*1.2);
  rng.mock.mockImplementation(()=>.75);
  assert.equal(castDamage('cleave',st,[],1).base.phys,base+9.5*SKILLS.cleave.dmg*1.2);
  const uniqueBow = unique('quill_rain');
  assert.ok(uniqueBow.baseId && !uniqueBow.stats.dmg && !uniqueBow.rollRanges.dmg);
});

test('a focus keeps its Energy Shield range at every item level',()=>{
  for (const [slot,opts,stat,min,max] of [
    ['offhand',{offhandType:'focus'},'es',70,130]
  ]) for (const rarity of ['normal','magic','rare']) {
    const range = level => {
      const b = makeItem(slot,rarity,level,0,opts).baseStat;
      return [b.stat,b.min,b.max];
    };
    assert.deepEqual(range(1),range(100));
    if (rarity==='rare') assert.deepEqual(range(97),[stat,min,max]);
  }
});

function equippedStats(equipped) {
  const hero = createNewSave('ranger');
  hero.equipped = equipped;
  setState(hero);
  return getPlayerStats();
}

test('weapon restrictions and conversion apply to the converted base before hit scaling',()=>{
  const damage = (st,id='split_arrow')=>computeSkillDamageBreakdown(id,st,[],1);
  const dagger = unique('cold_iron');
  const cold = equippedStats({weapon:dagger});
  assert.equal(gearSkillLevel(SKILLS.arc,cold),0);
  assert.equal(gearSkillLevel(SKILLS.leap_slam,cold),dagger.stats.spellLevel);
  assert.equal(damage(cold,'arc').totalDmg,0);
  assert.equal(damage(equippedStats({weapon:unique('starforge')}),'arc').totalDmg,0);
  const forge = equippedStats({weapon:unique('voidforge'),helm:{stats:{chaosFlat:15}}});
  const base = damage(forge,'leap_slam').base;
  assert.equal(base.phys+base.chaos,0);
  assert.equal([base.fire,base.cold,base.light].filter(Boolean).length,1);
  const sin = equippedStats({ring1:unique('original_sin')});
  assert.equal(sin.poisonChance,0);
  assert.ok(damage(sin,'arc').base.chaos>0);
  const quill = equippedStats({weapon:unique('quill_rain')});
  const plain = damage({...quill,uniques:new Set()});
  assert.ok(Math.abs(damage(quill).totalDmg/plain.totalDmg-0.7)<1e-8);
});

test('Masterful Form follows Badge of Brotherhood when it raises or lowers the Frenzy cap', async ()=>{
  const {chooseAscendancy,changeAscendancyNode}=await load('engine/ascendancy');
  const hero=createNewSave('duelist');
  hero.level=100;
  hero.equipped={amulet:{fx:'badge',stats:{}},ring1:{stats:{maxPower:2}}};
  setState(hero);
  assert.ok(chooseAscendancy('slayer'));
  assert.ok(changeAscendancyNode('16306'));
  function caps(){
    const {maxFrenzy,maxEnd}=getPlayerStats();
    return [maxFrenzy,maxEnd];
  }
  assert.deepEqual(caps(),[5,5]);
  hero.equipped.ring1.stats={maxFrenzy:3,maxEnd:1};
  assert.deepEqual(caps(),[3,4]);
  hero.equipped.amulet=null;
  assert.deepEqual(caps(),[6,6]);
  assert.ok(changeAscendancyNode('16306',true));
  assert.deepEqual(caps(),[6,4]);
});

test('Maven belts replace the original charge effects',async t=>{
  const {runtime} = await load('state/store');
  const previous = runtime.player.charges;
  t.after(()=>{ runtime.player.charges = previous; });
  const stats = belt=>{
    runtime.player.charges = {end:3,endT:9,frenzy:3,frenzyT:9,power:3,powerT:9};
    return equippedStats({belt:unique(belt)});
  };
  const arn = stats('arn_anguish');
  assert.equal(arn.seqDoubleDmg,arn.effEnd*3);
  assert.equal(arn.elemDr,0);
  const graven = stats('graven_secret');
  assert.equal(graven.powerCrit,0);
  assert.equal(graven.elemDr,graven.effPower*3+graven.effEnd*4);
  const olesya = stats('olesya_delight');
  assert.equal(olesya.frenzyDamage,0);
  assert.equal(olesya.moreDot,olesya.effFrenzy*8);
});

test('unique defenses respect elemental caps and attribute tradeoffs',()=>{
  const lore = equippedStats({chest:unique('loreweave'),offhand:unique('aegis')});
  assert.equal(lore.maxRes,78);
  assert.equal(lore.maxChaosRes,75);
  const omni = equippedStats({amulet:unique('omni')});
  assert.equal(omni.accuracy,0);
  assert.equal(omni.omni,omni.str+omni.int+omni.dex);
});

test('Svallin rolls spell block and lowers both block caps by ten points',()=>{
  const shield = unique('svallin');
  assert.deepEqual(shield.rollRanges.spellBlock,[10,15]);
  assert.ok(shield.stats.spellBlock >= 10 && shield.stats.spellBlock <= 15);
  assert.equal(equippedStats({offhand:shield}).spellBlockChance,shield.stats.spellBlock);
  const capped = equippedStats({offhand:shield,helm:{stats:{block:80,spellBlock:80}}});
  assert.deepEqual([capped.blockChance,capped.spellBlockChance],[65,65]);
  const card = renderItemCardHtml(shield,{showRollRanges:true});
  assert.ok(card.includes('+'+shield.stats.spellBlock+'(10-15)% Chance to Block Spell Damage'));
  for (const kind of ['Attack','Spell']) assert.ok(card.includes('-10% to maximum Chance to Block '+kind+' Damage'));
  delete shield.stats.spellBlock;
  delete shield.rollRanges.spellBlock;
  normalizeItem(shield);
  assert.equal(shield.stats.spellBlock,12);
  assert.deepEqual(shield.rollRanges.spellBlock,[10,15]);
});

test('Mageblood caps legacy resistance and rerolls all four Legacies and duplicate effect on Divine',t=>{
  const belt = unique('mageblood');
  belt.legacies = ['ruby','sapphire','topaz','ruby'];
  belt.legacyDupPct = 15;
  assert.equal(getMagebloodSummary(belt).stats.maxRes,4);
  t.mock.method(Math,'random',()=>0.999);
  assert.ok(applyOrbMutation(belt,'divine').ok);
  assert.deepEqual(belt.legacies,Array(4).fill(MAGES_LEGACY_KEYS.at(-1)));
  assert.equal(belt.legacyDupPct,25);
});

test('only rare monsters gain quantity and rarity for each modifier', () => {
  const mods = [{id:'armored'}, {id:'toxic'}, {id:'berserk'}];
  for (const [rarity, multiplier] of Object.entries({normal:1, magic:1.35, rare:2, unique:3.5, boss:3.5})) {
    assert.deepEqual(monsterLootBonus({rarity}), {multiplier, iiq:0, iir:0});
  }
  assert.deepEqual(monsterLootBonus({rarity:'rare', mods}), {multiplier:2, iiq:30, iir:300});
  assert.deepEqual(monsterLootBonus({rarity:'magic', mods}), {multiplier:1.35, iiq:0, iir:0});
  assert.deepEqual(monsterLootBonus({rarity:'rare', isLeagueBoss:true, mods}), {multiplier:3.5, iiq:0, iir:0});
});

test('monster bonuses apply beyond the ordinary gear rarity cap', t => {
  t.mock.method(Math, 'random', () => 0.8);
  function gear(monster) {
    return rollDrop({level:76, rarityBonus:1, monster, dropMult:1, pb:{}, opts:{source:'afterlight'}}).item.rarity;
  }
  assert.equal(gear(monsterLootBonus({rarity:'rare'})), 'magic');
  assert.equal(gear(monsterLootBonus({rarity:'rare', mods:[{id:'toxic'}]})), 'rare');
  assert.equal(gear(monsterLootBonus({rarity:'unique'})), 'rare');
});

test('level bonuses and fixed unique ranges',t=>{
  t.mock.method(Math,'random',()=>0.999);
  for (const [rarity,bonus] of Object.entries({normal:0,magic:1,rare:2,boss:2})) {
    const {item} = rollDrop({level:76,rarityBonus:1,dropMult:1,pb:{},opts:{rarity}});
    assert.equal(item.itemLevel,76+bonus);
  }
  const u = makeItem('weapon','unique',80);
  const ranges = structuredClone(u.rollRanges);
  applyOrbMutation(u,'divine');
  for (const [k,[,max]] of Object.entries(ranges)) assert.equal(u.stats[k],max);
  assert.deepEqual(u.rollRanges,ranges);
});

test('new Duelists start with dual swords, Cleave, Leap Slam and Pride',()=>{
  const hero = migrateSave(JSON.parse(JSON.stringify(createNewSave('duelist'))));
  assert.deepEqual(hero.hotbar,['cleave',null,null,null,null,'leap_slam']);
  assert.deepEqual(hero.unlockedSkills,{cleave:1,leap_slam:1});
  assert.deepEqual(hero.activeAuras,['pride']);
  assert.equal(hero.equipped.weapon.weaponType,'sword_1h');
  assert.equal(hero.equipped.offhand.weaponType,'sword_1h');
  setState(hero);
  assert.ok(getPlayerStats().dual);
});

test('class starters, dual wield, hidden tags and invalid casts',()=>{
  for (const cls of Object.keys(starters)) {
    const hero = createNewSave(cls);
    for (const id of hero.hotbar.filter(Boolean)) assert.equal(weaponError(SKILLS[id],hero.equipped),'');
  }
  for (const w of Object.keys(weapons)) {
    const two = w==='bow' || w.endsWith('_2h');
    assert.ok(hasItemTag(weapon(w),two ? 'two_hand_weapon' : 'one_hand_weapon'));
    assert.equal(fitsOffhand('ranger',weapon(w),off('quiver')),w==='bow');
    assert.equal(fitsOffhand('witch',weapon(w),off('focus')),!two);
  }
  assert.deepEqual(off('quiver').tags,[]);
  assert.ok(hasItemTag(off('focus'),'shield'));
  for (const [cls,type] of Object.entries({marauder:'axe_1h',ranger:'dagger',shadow:'claw',templar:'claw',duelist:'wand_1h',witch:'wand_1h'}))
    assert.ok(fitsOffhand(cls,weapon(type),weapon(type)));
  const h = createNewSave('marauder');
  setState(h);
  assert.equal(castSkill('split_arrow',0,0,true),false);
  h.equipped.offhand = weapon('axe_1h');
  const st = getPlayerStats();
  assert.ok(st.dual);
  const speed = dual=>computeSkillCastParams('cleave',{...st,dual}).effSpdMult;
  assert.equal(speed(true),speed(false)*1.1);
  h.equipped = {weapon:weapon('bow')};
  assert.equal(castSkill('leap_slam',0,0,true),false);
  assert.equal(castSkill('fireball',0,0,true),false);
});

test('legacy migration preserves rolls through reload and inspection hides internal tags',()=>{
  const hero = createNewSave('marauder');
  hero.equipped.weapon = {slot:'weapon',rarity:'magic',name:'Blade',ilvl:51,stats:{dmg:5,crit:4},
    mods:[{stat:'crit',val:4}],baseStat:{stat:'dmg',val:5,min:3,max:7}};
  hero.equipped.offhand = {slot:'offhand',rarity:'normal',stats:{es:10}};
  const save = migrateSave(JSON.parse(JSON.stringify(migrateSave(hero))));
  const {weapon:w,offhand:o} = save.equipped;
  assert.equal(w.weaponType,'sword_1h');
  assert.equal(o.offhandType,'shield');
  assert.equal(w.itemLevel,51);
  assert.ok(w.baseId && !w.baseStat && !w.stats.dmg);
  assert.equal(normalizeItem(structuredClone(w)).baseId,w.baseId);
  assert.equal(w.mods[0].tier,3);
  assert.equal(w.mods[0].value,4);
  const item = makeItem('offhand','rare',85,0,{offhandType:'focus'});
  const basic = renderItemCardHtml(item);
  assert.doesNotMatch(basic,/Item Level:|PREFIX|SUFFIX/);
  const card = renderItemCardHtml(item,{showRollRanges:true});
  assert.match(card,/Item Level: 85/);
  assert.match(card,/IMPLICIT.*PREFIX.*SUFFIX/s);
  for (const label of ['IMPLICIT','PREFIX','SUFFIX']) assert.equal(card.split(label).length,2);
  assert.doesNotMatch(card,/Shield &bull; Offhand/i);
});

test('hover shows affix groups and tiers on both item cards without Alt', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const focus = () => ({
    ...makeItem('offhand','rare',85,0,{offhandType:'focus'}),
    mods:[{kind:'prefix',stat:'hp',tier:1,val:90,min:85,max:95},{kind:'suffix',stat:'fireRes',tier:2,val:35}]
  });
  hero.equipped.offhand = focus();
  canvas.classList = {remove(){},contains:()=>false};
  const item = focus();
  showTooltip({altKey:false}, item);
  const cards = canvas.innerHTML.split('CURRENTLY EQUIPPED');
  assert.equal(cards.length,2);
  for (const card of cards) assert.match(card,/PREFIX.*90\(85-95\).*>T1<.*SUFFIX.*>T2</s);
  showTooltip({altKey:false}, item, {compare:false});
  assert.match(canvas.innerHTML,/PREFIX.*>T[0-9]+<.*SUFFIX/s);
});

test('legacy caster keeps the blade and receives only one usable fallback',()=>{
  const hero = createNewSave('duelist');
  hero.hotbar = ['fireball',null,null,null,null,'flame_dash'];
  hero.unlockedSkills = {fireball:1,flame_dash:1};
  hero.equipped.offhand = null;
  delete hero.equippedGems;
  const blade = hero.equipped.weapon;
  delete blade.weaponType;
  const save = migrateSave(JSON.parse(JSON.stringify(migrateSave(hero))));
  assert.deepEqual(save.hotbar,['fireball',null,null,null,null,'flame_dash']);
  assert.equal(save.equipped.weapon.weaponType,'sword_1h');
  assert.equal(save.inventory.filter(it=>it.weaponType==='wand_1h').length,1);
});

test('one elemental suffix only mitigates its own damage type',()=>{
  const hero = createNewSave('ranger');
  hero.equipped = {helm:{stats:{fireRes:42}}};
  setState(hero);
  const st = getPlayerStats();
  assert.equal(st.elementRes.fire,st.elementRes.cold+42);
  assert.equal(st.elementRes.cold,st.chaosRes);
  assert.ok(mitigateElements('fire',false,st)<mitigateElements('cold',false,st));
});

test('highest rolls stay gated with extreme rarity and show gold T1 badges',t=>{
  t.mock.method(Math,'random',()=>0.99999);
  const low = makeItem('boots','rare',10,0,{rarityBonus:100});
  assert.ok(low.mods.every(m=>m.tier===5));
  const high = makeItem('boots','rare',82,0,{rarityBonus:100});
  assert.ok(high.mods.every(m=>m.tier===1));
  assert.match(renderItemCardHtml(high,{showRollRanges:true}),/#f7e1a0.*T1/);
  const fire = affixPool(high).find(a=>a.stat==='fireRes');
  assert.deepEqual(fire.tiers.map(t=>[t.minILvl,t.min,t.max]),[[1,10,15],[11,16,22],[26,23,29],[41,30,36],[68,37,42]]);
});

test('unique cards separate mechanics, notes and rolled stats for new and legacy items', async () => {
  const { UNIQUES } = await load('data/uniques');
  const { buildCodexPreviewItem } = await load('ui/modals/codexModal');
  setState(createNewSave('ranger'));
  for (const def of UNIQUES) {
    const item = buildCodexPreviewItem(def);
    item.affix = 'legacy paragraph';
    const html = renderItemCardHtml(item, { isCodexPreview:true });
    assert.doesNotMatch(html, /legacy paragraph/);
    if (def.fx === 'lone_walkers_boots') {
      assert.equal(html.split('0% Mana Reservation').length - 1, 1);
    } else {
      assert.equal(html.split('\u2605 ').length - 1, def.affixLines.length, def.id);
    }
    for (const note of def.affixNotes || []) assert.ok(html.includes(note.replaceAll('&','&amp;').replaceAll("'",'&#39;')), def.id);
  }
});

test('gloves roll mutually exclusive T2/T1 phys-to-element conversion prefixes up to 40%', () => {
  const convStats = ['convPhysToLight', 'convPhysToCold', 'convPhysToFire'];
  const expectedTiers = [
    { tier: 2, minILvl: 50, min: 20, max: 29, weight: 4 },
    { tier: 1, minILvl: 78, min: 30, max: 40, weight: 1 },
  ];
  for (const defenseBase of ['str', 'dex', 'int']) {
    const pool = affixPool({ slot: 'gloves', defenseBase, tags: [] });
    for (const stat of convStats) {
      const entry = pool.find(a => a.stat === stat);
      assert.ok(entry, `missing ${stat} on ${defenseBase} gloves`);
      assert.equal(entry.kind, 'prefix');
      assert.equal(entry.affixId, 'physConversion');
      assert.deepEqual(entry.tiers, expectedTiers);
    }
  }
  const otherBases = [
    ...Object.keys(weapons).map(weaponType => ({ slot: 'weapon', weaponType, tags: weapons[weaponType][1] })),
    ...['quiver', 'focus', 'shield'].map(offhandType => ({ slot: 'offhand', offhandType, tags: [] })),
    ...['helm', 'boots', 'chest', 'ring1', 'belt', 'amulet'].map(slot => ({ slot, defenseBase: 'str', tags: [] })),
  ];
  for (const base of otherBases) {
    const pool = affixPool(base);
    for (const stat of convStats) {
      assert.equal(pool.some(a => a.stat === stat), false, `${stat} should only be on gloves`);
    }
  }

  const st = equippedStats({
    weapon: { baseId: 'short_bow', slot: 'weapon', weaponType: 'bow', rarity: 'normal', ilvl: 10, physMin: 100, physMax: 100, baseCrit: 5, aps: 1, stats: {} },
    gloves: { slot: 'gloves', rarity: 'rare', ilvl: 78, stats: { convPhysToCold: 40 } },
  });
  assert.equal(st.conv.physToCold, 40);
  const bd = computeSkillDamageBreakdown('tornado_shot', { ...st, rawFlatDmg: 0, dmgPct: 0, physDmgPct: 0, coldDmgPct: 0, elemDmgPct: 0, gear: {} }, [], 1);
  assert.equal(bd.base.cold, 40);
  assert.equal(bd.base.phys, 60);
});

test('every class keeps dual 1H maces after reload without changing mixed weapon rules', () => {
  for (const cls of Object.keys(starters)) {
    const hero = createNewSave(cls);
    const main = weapon('mace_1h');
    const offhand = weapon('mace_1h');
    assert.ok(fitsOffhand(cls, main, offhand), cls);
    assert.equal(fitsOffhand(cls, main, weapon('mace_2h')), false, cls);
    assert.equal(fitsOffhand(cls, main, weapon('axe_1h')), cls === 'marauder' || cls === 'duelist', cls);
    hero.equipped.weapon = main;
    hero.equipped.offhand = offhand;
    const restored = migrateSave(JSON.parse(JSON.stringify(hero)));
    assert.equal(restored.equipped.offhand?.weaponType, 'mace_1h', cls);
    setState(restored);
    assert.equal(getPlayerStats().dual, true, cls);
  }
});

test('all classes can dual-wield two 1H wands but cannot mix wands with other 1H weapons', () => {
  const classes = ['marauder', 'ranger', 'duelist', 'shadow', 'templar', 'witch'];
  const wand = () => weapon('wand_1h');
  const otherOneHand = ['sword_1h', 'axe_1h', 'mace_1h', 'dagger', 'claw', 'sceptre_1h'];
  for (const cls of classes) {
    assert.equal(fitsOffhand(cls, wand(), wand()), true, `${cls} should dual-wield 2x wand_1h`);
    assert.equal(fitsOffhand(cls, wand(), off('shield')), true, `${cls} wand + shield`);
    assert.equal(fitsOffhand(cls, wand(), off('focus')), true, `${cls} wand + focus`);
    assert.equal(fitsOffhand(cls, wand(), off('quiver')), false, `${cls} wand + quiver`);
    for (const other of otherOneHand) {
      assert.equal(fitsOffhand(cls, wand(), weapon(other)), false, `${cls} wand + ${other}`);
      assert.equal(fitsOffhand(cls, weapon(other), wand()), false, `${cls} ${other} + wand`);
    }
    const hero = createNewSave(cls);
    hero.equipped.weapon = wand();
    hero.equipped.offhand = wand();
    const migrated = migrateSave(JSON.parse(JSON.stringify(hero)));
    assert.equal(migrated.equipped.weapon.weaponType, 'wand_1h', `${cls} migration keeps mainhand wand`);
    assert.equal(migrated.equipped.offhand.weaponType, 'wand_1h', `${cls} migration keeps offhand wand`);
  }
});

test('equipItem auto-equips second 1H wand into empty offhand and replaces correctly', async () => {
  const origDoc = globalThis.document;
  const origLocalStorage = globalThis.localStorage;
  const origInnerWidth = globalThis.innerWidth;
  const makeEl = () => ({
    classList: { add(){}, remove(){}, toggle(){}, contains:()=>false },
    style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', className: '', children: [],
    addEventListener(){}, removeEventListener(){}, setAttribute(){}, getAttribute: () => null, removeAttribute(){},
    querySelector: () => makeEl(), querySelectorAll: () => [],
    closest: () => null, appendChild(){}, insertBefore(){}, remove(){}, contains: () => false,
  });
  const el = makeEl();
  globalThis.innerWidth = 1280;
  globalThis.document = {
    body: el,
    getElementById: () => el,
    querySelectorAll: () => [],
    querySelector: () => el,
    createElement: () => makeEl(),
    addEventListener(){},
  };
  globalThis.localStorage = { getItem: () => null, setItem(){}, removeItem(){} };
  try {
    const { equipItem } = await load('ui/modals/invModal');
    const hero = createNewSave('ranger');
    hero.level = 100;
    hero.equipped.helm = {slot:'helm',stats:{int:200}};
    const wand1 = makeItem('weapon', 'normal', 20, 0, { weaponType: 'wand_1h' });
    const wand2 = makeItem('weapon', 'normal', 20, 0, { weaponType: 'wand_1h' });
    const wand3 = makeItem('weapon', 'normal', 20, 0, { weaponType: 'wand_1h' });
    const wand4 = makeItem('weapon', 'normal', 20, 0, { weaponType: 'wand_1h' });
    hero.equipped.weapon = null;
    hero.equipped.offhand = null;
    hero.inventory = [wand1, wand2, wand3, wand4];
    setState(hero);

    assert.equal(equipItem(0), true);
    assert.equal(hero.equipped.weapon, wand1);
    assert.equal(hero.equipped.offhand, null);

    // Second wand auto-fills empty offhand
    assert.equal(equipItem(hero.inventory.indexOf(wand2)), true);
    assert.equal(hero.equipped.weapon, wand1);
    assert.equal(hero.equipped.offhand, wand2);

    // Third wand replaces mainhand by default
    assert.equal(equipItem(hero.inventory.indexOf(wand3)), true);
    assert.equal(hero.equipped.weapon, wand3);
    assert.equal(hero.equipped.offhand, wand2);
    assert.ok(hero.inventory.includes(wand1));

    // Forced offhand replaces offhand
    assert.equal(equipItem(hero.inventory.indexOf(wand4), 'offhand'), true);
    assert.equal(hero.equipped.weapon, wand3);
    assert.equal(hero.equipped.offhand, wand4);
    assert.ok(hero.inventory.includes(wand2));
  } finally {
    globalThis.document = origDoc;
    globalThis.localStorage = origLocalStorage;
    if (origInnerWidth === undefined) delete globalThis.innerWidth;
    else globalThis.innerWidth = origInnerWidth;
  }
});

test("The Poet's Pen grants a fixed +2 to spells on new and saved wands",()=>{
  const pen = unique('poets_pen');
  assert.equal(pen.stats.spellLevel,2);
  pen.stats.spellLevel = 1;
  pen.rollRanges.spellLevel = [1,2];
  normalizeItem(pen);
  assert.equal(pen.stats.spellLevel,2);
  assert.deepEqual(pen.rollRanges.spellLevel,[2,2]);
});

test('dual-wielding two 1H wands sets dual, sums stats/energy and stacks unique wand effects', async () => {
  const { energyBudget } = await load('data/energy');
  const main = {
    ...makeItem('weapon', 'rare', 82, 0, { weaponType: 'wand_1h' }),
    energy: 30,
    implicits: [{ source: 'base', stat: 'spellDamage', val: 30 }],
    mods: [
      { stat: 'spellDamage', kind: 'prefix', val: 50 },
      { stat: 'fireSpellLevel', kind: 'prefix', val: 1 },
    ],
  };
  rebuildItemStats(main);
  const offhand = {
    ...makeItem('weapon', 'rare', 82, 0, { weaponType: 'wand_1h' }),
    energy: 25,
    implicits: [{ source: 'base', stat: 'spellDamage', val: 35 }],
    mods: [
      { stat: 'spellDamage', kind: 'prefix', val: 45 },
      { stat: 'fireSpellLevel', kind: 'prefix', val: 1 },
    ],
  };
  rebuildItemStats(offhand);

  const hero = createNewSave('shadow');
  hero.equipped = { weapon: main, offhand };
  setState(hero);
  const st = getPlayerStats();
  assert.equal(st.dual, true);
  assert.equal(st.gear.spellDamage, 160);
  assert.equal(gearSkillLevel(SKILLS.fireball, st), 4);
  assert.equal(energyBudget(hero).maximum, hero.level + 55);

  const vb1 = unique('void_bat');
  const vb2 = unique('void_bat');
  const stOne = equippedStats({ weapon: vb1 });
  const stTwo = equippedStats({ weapon: vb1, offhand: vb2 });
  assert.equal(stTwo.dual, true);
  assert.equal(stTwo.maxPower, stOne.maxPower + vb2.stats.maxPower);
  // Ralakesh sets effPower = maxPower; verify +25% spellIncrease per Power Charge per Void Battery
  const rala = unique('ralakesh');
  const s1 = equippedStats({ weapon: vb1, boots: rala });
  const s2 = equippedStats({ weapon: vb1, offhand: vb2, boots: rala });
  const imp1 = vb1.implicits.reduce((s, m) => s + (m.stat === 'spellDamage' ? m.val : 0), 0);
  const imp2 = vb2.implicits.reduce((s, m) => s + (m.stat === 'spellDamage' ? m.val : 0), 0);
  assert.equal(s1.gear.spellDamage, vb1.stats.spellDamage + imp1);
  assert.equal(s2.gear.spellDamage, vb1.stats.spellDamage + imp1 + vb2.stats.spellDamage + imp2);
  assert.equal(s1.spellIncrease, s1.gear.spellDamage + s1.effPower * 25);
  assert.equal(s2.spellIncrease, s2.gear.spellDamage + s2.effPower * 50);

  const ob1 = unique('obliteration');
  const ob2 = unique('obliteration');
  assert.equal(equippedStats({ weapon: ob1 }).oblitCount, 1);
  assert.equal(equippedStats({ weapon: ob1, offhand: ob2 }).oblitCount, 2);
});

const { ARMOR_BASES, armorDropPool } = await load('data/armorBases');
const { recomputeLocalDefenses, getVaalPool } = await load('state/items');
const { benchRecipes } = await load('data/bench');
const { applyBenchCraft } = await load('state/bench');
const armorTypes = [['str','armor','localArmor'],['dex','eva','localEvasion'],['int','es','localEs']];
const armorSlots = [['helm',{}],['chest',{}],['gloves',{}],['boots',{}],['offhand',{offhandType:'shield'}]];

test('75 armor bases span iLvl 1 to 84, one defense each and without attribute requirements',()=>{
  assert.equal(ARMOR_BASES.length,75);
  assert.equal(new Set(ARMOR_BASES.map(b=>b.id)).size,75);
  for (const [slot] of armorSlots) for (const [type] of armorTypes) {
    const bases = ARMOR_BASES.filter(b=>b.slot===slot && b.defenseBase===type);
    assert.equal(bases.length,5);
    assert.equal(bases[0].minILvl,1);
    assert.equal(bases[4].minILvl,84);
    const key = {str:'armor',dex:'evasion',int:'es'}[type];
    bases.forEach((b,i)=>{
      for (const k of ['armor','evasion','es']) assert.equal(b[k]>0,k===key,b.id);
      if (i) assert.ok(b.minILvl>bases[i-1].minILvl && b[key]>bases[i-1][key]);
    });
    for (const level of [1,25,50,84]) for (const b of armorDropPool(slot,type,level)) assert.ok(b.minILvl<=level);
  }
  for (const b of [...ARMOR_BASES,...WEAPON_BASES]) for (const k of ['reqStr','reqDex','reqInt']) assert.ok(!(k in b),b.id);
});

test('armor bases roll only their own defense on drops, crafts, the bench and corruption',()=>{
  const defense = /^(armor|eva|es)(Pct)?$|^local(Armor|Evasion|Es)(Flat|Pct)$/;
  for (const [slot,opts] of armorSlots) for (const [type,,local] of armorTypes) {
    const own = [local+'Flat',local+'Pct'];
    const only = (mods,label) => { for (const m of mods) if (defense.test(m.stat)) assert.ok(own.includes(m.stat),[slot,type,label,m.stat].join(' ')); };
    const item = makeItem(slot,'normal',100,0,{...opts,defenseBase:type});
    assert.deepEqual(affixPool(item).filter(a=>defense.test(a.stat)).map(a=>a.stat),own);
    assert.equal(affixPool(item).some(a=>a.stat==='hybridLife'),slot==='chest' && type==='str');
    only(benchRecipes(item),'bench');
    if (type!=='int') only(getVaalPool(item),'vaal');
    for (let i=0;i<40;i++) only(makeItem(slot,'rare',100,0,{...opts,defenseBase:type}).mods,'drop');
    for (const orb of ['alchemy','chaos','chaos','chaos']) { applyOrbMutation(item,orb); only(item.mods,orb); }
  }
});

test('local defenses scale the item once: 100 base and 100% give 200',()=>{
  for (const [type,stat,local] of armorTypes) {
    const field = stat==='eva' ? 'evasion' : stat;
    const it = makeItem('gloves','normal',84,0,{defenseBase:type});
    it.rarity = 'rare';
    const base = it[field];
    it.mods = [{stat:local+'Pct',kind:'prefix',val:100}];
    rebuildItemStats(it);
    assert.equal(it[field],2*base);
    it.mods.push({stat:local+'Flat',kind:'prefix',val:50});
    rebuildItemStats(it);
    rebuildItemStats(it);
    assert.equal(it[field],2*(base+50));
    assert.equal(it.stats[stat],it[field]);
    const st = equippedStats({gloves:it}), none = equippedStats({});
    for (const k of [local+'Pct',local+'Flat']) assert.equal(st.gear[k],undefined);
    assert.equal(st.gear[stat],it[field]);
    assert.equal(st[stat+'Pct'],none[stat+'Pct']);
    assert.match(renderItemCardHtml(it),new RegExp('#93c5fd">'+it[field]+'<'));
  }
  const raw = {baseEs:100,implicits:[],suffixes:[],prefixes:[{stat:'localEsPct',statKey:'localEsPct',val:100,value:100}]};
  recomputeLocalDefenses(raw);
  assert.deepEqual([raw.armor,raw.evasion,raw.es],[0,0,200]);
});

test('every craft and a save round trip keep local defenses current',()=>{
  const it = makeItem('chest','normal',84,0,{defenseBase:'str'});
  const verify = () => {
    const sum = s => it.mods.filter(m=>m.stat===s).reduce((n,m)=>n+m.val,0);
    const flat = sum('localArmorFlat')+2*sum('hybridLife');
    assert.equal(it.armor,Math.round((it.baseArmor+flat)*(100+sum('localArmorPct'))/100));
    assert.equal(it.stats.armor,it.armor);
    const copy = normalizeItem(JSON.parse(JSON.stringify(it)));
    assert.deepEqual([copy.baseId,copy.armor,copy.name,copy.stats],[it.baseId,it.armor,it.name,it.stats]);
  };
  verify();
  assert.ok(applyBenchCraft(it,{chaos:9},'localArmorPct-3'));
  verify();
  for (let i=0;i<20;i++) for (const orb of ['scouring','alchemy','annulment','exalted','divine','chaos','scouring','transmute','regal']) {
    if (applyOrbMutation(it,orb).ok) verify();
  }
  it.foreseeing = {seed:7,previews:{}};
  const seen = getHinekoraPreview(it,'chaos').outcomeItem;
  assert.ok(applyForeseenSnapshot(it,seen));
  verify();
  assert.equal(it.armor,seen.armor);
});

test('saved armor gains a base, keeps its tiers and does not change again',()=>{
  const old = () => ({slot:'chest',rarity:'rare',ilvl:80,itemLevel:80,name:'Astral Plate',defenseBase:'str',
    baseStat:{stat:'armor',min:220,max:360,val:300},implicits:[],stats:{armor:900,armorPct:40,esPct:10,hp:90},mods:[
      {stat:'armor',kind:'prefix',tier:1,min:501,max:700,val:700},{stat:'armorPct',kind:'prefix',tier:1,min:31,max:40,val:31,fractured:true},
      {stat:'esPct',kind:'prefix',tier:4,min:9,max:14,val:10}]});
  const it = normalizeItem(old());
  assert.equal(it.baseId,'body_str_4');
  assert.equal(it.name,'Astral Astral Plate');
  assert.ok(!it.baseStat);
  assert.deepEqual(it.mods.map(m=>[m.stat,m.tier,m.val,!!m.fractured]),
    [['localArmorFlat',1,220,false],['localArmorPct',1,86,true],['esPct',4,10,false]]);
  assert.equal(it.armor,Math.round((711+220)*1.86));
  assert.deepEqual(it.stats,{armor:it.armor,esPct:10});
  const again = normalizeItem(JSON.parse(JSON.stringify(it)));
  assert.deepEqual(JSON.parse(JSON.stringify(again)),JSON.parse(JSON.stringify(it)));
  assert.equal(normalizeItem({slot:'offhand',offhandType:'shield',rarity:'normal',ilvl:5,name:'Iron Shield',defenseBase:'int',stats:{es:60}}).name,'Twig Spirit Shield');
});

test('all 15 shield bases have innate block that rises with item level',()=>{
  const expected = {str:[20,23,25,27,29],dex:[19,21,23,25,27],int:[18,20,22,24,26]};
  for (const [type,block] of Object.entries(expected))
    assert.deepEqual(ARMOR_BASES.filter(b=>b.slot==='offhand' && b.defenseBase===type).map(b=>b.baseBlock),block);
  assert.ok(ARMOR_BASES.every(b=>b.slot==='offhand' || !b.baseBlock));
});

test('local block is a prefix on every shield and on nothing else',()=>{
  for (const [slot,opts] of [...armorSlots,['offhand',{offhandType:'focus'}],['offhand',{offhandType:'quiver'}],['weapon',{}],['belt',{}],['ring1',{}],['amulet',{}]])
    for (const [type] of armorTypes) {
      const affix = affixPool(makeItem(slot,'normal',100,0,{...opts,defenseBase:type})).find(a=>a.stat==='localBlockPct');
      assert.equal(!!affix,opts.offhandType==='shield',slot);
      if (!affix) continue;
      assert.equal(affix.kind,'prefix');
      assert.deepEqual(affix.tiers.map(t=>[t.tier,t.minILvl,t.min,t.max,t.weight]),
        [[5,1,25,34,100],[4,13,35,44,85],[3,30,45,54,65],[2,45,55,64,45],[1,72,65,75,25]]);
    }
});

test('a Divine Orb rerolls an older shield prefix within its new local block tier',()=>{
  const it = makeItem('offhand','normal',84,0,{offhandType:'shield'});
  it.rarity = 'rare';
  it.mods = [{stat:'localBlockPct',kind:'prefix',tier:1,min:30,max:35,val:33}];
  const copy = normalizeItem(JSON.parse(JSON.stringify(it)));
  assert.equal(copy.mods[0].val,33);
  applyOrbMutation(copy,'divine');
  const mod = copy.mods[0];
  assert.deepEqual([mod.tier,mod.min,mod.max],[1,65,75]);
  assert.ok(mod.val>=65 && mod.val<=75);
  assert.equal(copy.blockChance,Math.round(copy.baseBlock*(1+mod.val/100)));
});

test('flat block no longer rolls on shields, but older rolls survive a reload',()=>{
  for (const [type] of armorTypes) {
    const it = makeItem('offhand','normal',100,0,{offhandType:'shield',defenseBase:type});
    assert.ok(!affixPool(it).some(a=>a.stat==='block'));
    assert.ok(!benchRecipes(it).some(x=>x.stat==='block'));
    it.rarity = 'rare';
    it.mods = [{stat:'block',kind:'prefix',tier:1,min:11,max:14,val:12}];
    const copy = normalizeItem(JSON.parse(JSON.stringify(it)));
    assert.deepEqual([copy.mods[0].stat,copy.mods[0].val,copy.stats.block],['block',12,copy.blockChance+12]);
    for (const orb of ['divine','exalted']) applyOrbMutation(copy,orb);
    assert.ok(copy.mods.some(m=>m.stat==='block'));
    applyOrbMutation(copy,'chaos');
  }
});

test('shields roll spell block as a prefix that adds only to spell block',()=>{
  for (const [slot,opts] of [...armorSlots,['offhand',{offhandType:'focus'}],['offhand',{offhandType:'quiver'}],['weapon',{}],['belt',{}],['ring1',{}],['amulet',{}]])
    for (const [type] of armorTypes) {
      const affix = affixPool(makeItem(slot,'normal',100,0,{...opts,defenseBase:type})).find(a=>a.stat==='spellBlock');
      assert.equal(!!affix,opts.offhandType==='shield',slot);
      if (!affix) continue;
      assert.equal(affix.kind,'prefix');
      assert.deepEqual(affix.tiers.map(t=>[t.tier,t.minILvl,t.min,t.max,t.weight]),
        [[5,1,6,7,100],[4,13,8,9,85],[3,30,10,11,65],[2,45,12,13,45],[1,72,14,15,25]]);
    }
  const it = makeItem('offhand','normal',84,0,{offhandType:'shield',defenseBase:'str'});
  const before = equippedStats({offhand:it});
  it.rarity = 'rare';
  it.mods = [{stat:'spellBlock',kind:'prefix',tier:1,min:14,max:15,val:15}];
  rebuildItemStats(it);
  const st = equippedStats({offhand:it});
  assert.deepEqual([st.spellBlockChance-before.spellBlockChance,st.blockChance],[15,before.blockChance]);
  assert.match(renderItemCardHtml(it),/15%[^]*Chance to Block Spell Damage/);
});

test('local block scales the shield once, through crafts, saves and player stats',()=>{
  const shield = type => makeItem('offhand','normal',84,0,{offhandType:'shield',defenseBase:type});
  const it = shield('int');
  assert.deepEqual(it.implicits,[]);
  it.baseId = 'shield_int_5';
  normalizeItem(it);
  assert.deepEqual([it.baseBlock,it.blockChance,it.stats.block],[26,26,26]);
  assert.match(renderItemCardHtml(it),/Chance to Block: <b[^>]*#f1f5f9">26%</);
  it.rarity = 'rare';
  it.mods = [{stat:'localBlockPct',kind:'prefix',val:25}];
  rebuildItemStats(it);
  rebuildItemStats(it);
  assert.equal(it.blockChance,33);
  assert.equal(it.stats.localBlockPct,undefined);
  assert.match(renderItemCardHtml(it),/Chance to Block: <b[^>]*#93c5fd">33%</);
  const st = equippedStats({offhand:it}), none = equippedStats({});
  assert.equal(st.gear.localBlockPct,undefined);
  assert.equal(st.blockChance-none.blockChance,33);
  // Older shields keep their flat block roll. It stays global and is not scaled.
  it.mods.push({stat:'block',kind:'prefix',val:10});
  rebuildItemStats(it);
  assert.deepEqual([it.blockChance,it.stats.block],[33,43]);

  let rolled = 0;
  for (let i=0;i<60;i++) {
    const drop = shield(['str','dex','int'][i%3]);
    for (const orb of ['alchemy','chaos','exalted','divine','annulment','chaos','scouring']) {
      applyOrbMutation(drop,orb);
      const pct = drop.mods.filter(m=>m.stat==='localBlockPct').reduce((n,m)=>n+m.val,0);
      if (pct) rolled++;
      assert.equal(drop.blockChance,Math.round(drop.baseBlock*(100+pct)/100));
      const copy = normalizeItem(JSON.parse(JSON.stringify(drop)));
      assert.deepEqual([copy.blockChance,copy.stats],[drop.blockChance,drop.stats]);
    }
  }
  assert.ok(rolled>0);
});

test('saved shields lose the old block implicit and keep corruptions',()=>{
  const it = makeItem('offhand','rare',84,0,{offhandType:'shield',defenseBase:'str'});
  const corruption = {stat:'block',val:5,min:4,max:6,tier:1,source:'corruption'};
  it.implicits = [{stat:'block',val:12,min:8,max:14,tier:1,source:'base'},corruption];
  it.foreseeing = {seed:7,previews:{chaos:{}}};
  const before = equippedStats({offhand:structuredClone({...it,implicits:[corruption]})}).gear.block;
  normalizeItem(it);
  assert.deepEqual(it.implicits.map(m=>[m.stat,m.val,m.source]),[['block',5,'corruption']]);
  assert.deepEqual(it.foreseeing.previews,{});
  assert.equal(equippedStats({offhand:it}).gear.block,before);
  assert.ok(makeItem('offhand','normal',84,0,{offhandType:'focus'}).implicits.length);
});

test('shields saved before innate block gain it on load, uniques included',()=>{
  const old = makeItem('offhand','rare',84,0,{offhandType:'shield',defenseBase:'str'});
  const expected = structuredClone(old);
  for (const k of ['baseBlock','blockChance']) delete old[k];
  old.stats.block -= expected.blockChance;
  assert.deepEqual(normalizeItem(old).stats,expected.stats);

  const aegis = unique('aegis');
  assert.equal(aegis.baseBlock,26);
  assert.equal(equippedStats({offhand:aegis}).blockChance-equippedStats({}).blockChance,26+aegis.stats.block);
});

test('armor uniques have bases, local defenses and stable rolls',async()=>{
  const { UNIQUES } = await load('data/uniques');
  const { armorById } = await load('data/armorBases');
  const { gearStats } = await load('state/items');
  const { buildCodexPreviewItem } = await load('ui/modals/codexModal');
  const plain = x => JSON.parse(JSON.stringify(x,(k,v)=>k==='mods' ? undefined : v));
  const opts = u => ({uniqueId:u.id,source:u.id==='solid_river'?'doorkeeper':'pinnacle'});
  const total = (base,flat=0,pct=0) => Math.round((base+flat)*(100+pct)/100);
  const list = UNIQUES.filter(u=>['helm','chest','gloves','boots'].includes(u.slot) || (u.slot==='offhand' && makeItem('offhand','unique',84,0,opts(u)).offhandType==='shield'));
  assert.equal(list.length,95);
  for (const u of UNIQUES.filter(u=>!list.includes(u) && u.slot!=='weapon')) assert.ok(!armorById.has(makeItem(u.slot,'unique',84,0,{...opts(u),inMirage:true}).baseId),u.id);
  for (const u of list) {
    const it = makeItem(u.slot,'unique',84,0,opts(u));
    if (u.id==='tabula') { assert.ok(!it.baseId); continue; }
    const base = armorById.get(it.baseId);
    assert.ok(base && base.slot===u.slot,u.id);
    const verify = x => {
      const s = x.stats;
      assert.equal(x.armor,total(base.armor,s.localArmorFlat,s.localArmorPct),u.id);
      assert.equal(x.evasion,total(base.evasion,s.localEvasionFlat,s.localEvasionPct),u.id);
      assert.equal(x.es,total(base.es,s.localEsFlat,s.localEsPct),u.id);
    };
    verify(it);
    for (const [stat,val] of [['armor',base.armor],['eva',base.evasion],['es',base.es]]) {
      assert.ok(!(stat in it.stats),u.id);
      if (u[stat]) assert.ok(val>0,u.id+' base lacks '+stat);
    }
    assert.deepEqual(plain(normalizeItem(plain(it))),plain(it),u.id);
    for (const orb of ['divine','volatile_vaal']) for (let i=0;i<4;i++) {
      const copy = structuredClone(it);
      applyOrbMutation(copy,orb);
      if (!copy.destroyed) verify(copy);
    }
    const worn = gearStats(it);
    assert.ok(!Object.keys(worn).some(k=>k.startsWith('local')),u.id);
    const card = buildCodexPreviewItem(u);
    assert.equal(card.baseId,it.baseId);
    verify(card);
  }
});

test("Shavronne's Wrappings scales its own Energy Shield, including from older saves",()=>{
  const it = normalizeItem({slot:'chest',rarity:'unique',fx:'shavs',name:"Shavronne's Wrappings",ilvl:80,implicits:[],
    stats:{es:320,spellDamage:30,esPct:20},rollRanges:{es:[256,390],spellDamage:[24,37],esPct:[16,24]}});
  assert.equal(it.baseId,'body_int_4');
  assert.deepEqual(it.stats,{localEsFlat:320,spellDamage:30,localEsPct:20});
  assert.deepEqual(it.rollRanges,{spellDamage:[24,37],localEsFlat:[256,390],localEsPct:[16,24]});
  assert.equal(it.es,Math.round((168+320)*1.2));
  const st = equippedStats({chest:it}), none = equippedStats({});
  assert.equal(st.esPct,none.esPct);
  assert.equal(st.gear.es,it.es);
  assert.match(renderItemCardHtml(it),/Vaal Regalia[^]*Energy Shield: <b[^>]*>586</);
});

test('Solid River keeps its total',()=>{
  const river = normalizeItem({slot:'helm',rarity:'unique',fx:'solid_river',ilvl:84,stats:{es:446},rollRanges:{es:[396,496]}});
  assert.deepEqual([river.es,river.stats.localEsFlat,river.rollRanges.localEsFlat],[446,300,[250,350]]);
});

test('both Skins grant one fixed global modifier to all three defences on new and saved items',()=>{
  for (const fx of ['skin_loyal','skin_lords']) {
    const skin = unique(fx);
    // Necromantic Aegis has no effect without a shield.
    if (fx === 'skin_lords') skin.grantedKeystone = 45175;
    const legacy = normalizeItem({...skin,
      stats:{skillLvl:skin.stats.skillLvl,armorPct:85,evaPct:110,esPct:94},
      rollRanges:{skillLvl:skin.rollRanges.skillLvl,armorPct:[80,122],evaPct:[80,122],esPct:[80,122]}});
    assert.deepEqual(legacy.stats,skin.stats);
    assert.deepEqual(legacy.rollRanges,skin.rollRanges);
    assert.equal(legacy.grantedKeystone,skin.grantedKeystone);
    assert.deepEqual(skin.rollRanges.globalDefenses,[100,100]);
    assert.equal(skin.es,14);
    const html = renderItemCardHtml(skin);
    assert.equal(html.match(/100% increased Global Defences/g)?.length,1);
    const helm = {slot:'helm',stats:{armor:100,eva:100,es:100}};
    const st = equippedStats({chest:skin,helm});
    const base = equippedStats({helm});
    for (const k of ['armorPct','evaPct','esPct']) assert.equal(st[k]-base[k],100);
    const withoutHelm = equippedStats({chest:skin});
    const bare = equippedStats({});
    for (const k of ['maxEs','armor','eva']) {
      assert.equal(st[k]-withoutHelm[k],base[k]-bare[k]+100,k);
    }
  }
});

test('unique gloves with a base keep their global Attack Speed',()=>{
  const it = normalizeItem({slot:'gloves',rarity:'unique',fx:'malig_glv',ilvl:80,stats:{eva:140,attackSpeed:15}});
  assert.equal(equippedStats({gloves:it}).gear.attackSpeed,15);
});

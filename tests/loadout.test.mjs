import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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
const { MAX_GEM_INVENTORY_SIZE: CAP } = await load('data/constants');
const { createNewSave: freshSave, migrateSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { setState } = await load('state/store');
const { getPlayerStats } = await load('state/stats');
const { resolveAuras, auraCost } = await load('state/auras');
const { applyOrbMutation, canApplyOrbToItem, getHinekoraPreview, applyForeseenSnapshot } = await load('ui/modals/crafting');
const { audio } = await load('render/audio');
const { DEFAULT_SKILL_KEYS, SKILLS, AURAS } = await load('data/skills');
const { treeDraft } = await load('ui/modals/treeModal');
const { chooseAscendancy, optionsFor, changeAscendancyNode } = await load('engine/ascendancy');

const { energyBudget, energyCap } = await load('data/energy');
const { makeItem, normalizeItem } = await load('state/items');
const { changeSocket, reconcileEnergy, buyGem, changeActive, changeAura, changeSupport, collectMedium } = await load('state/gems');
const { computeSkillCastParams, computeSkillDamageBreakdown } = await load('state/stats');
const { socketMedium } = await load('state/mediums');
const { isSupportCompatible } = await load('data/supports');

test('legacy saves keep unlocked auras and migrate up to five distinct active slots', () => {
  const save = createNewSave('ranger');
  save.level = 25;
  delete save.auraSlots;
  delete save.skillKeys;
  save.activeAuras = ['grace', 'grace', 'invalid', 'purity', 'vitality', 'precision', 'anger', 'wrath'];
  for (const id of save.activeAuras) save.unlockedAuras[id] = 1;
  save.auraSupports = { grace: ['amplification','amplification','coc','conversion','restrain'] };
  save.skillSupports.split_arrow = ['amplification'];
  migrateSave(save);
  assert.deepEqual(save.activeAuras, ['grace','purity','vitality','precision','anger']);
  assert.deepEqual(save.auraSlots, save.activeAuras);
  assert.equal(save.unlockedAuras.wrath, 1);
  assert.deepEqual(save.auraSupports.grace, ['amplification','conversion','restrain']);
  assert.ok(!save.skillSupports.split_arrow.includes('amplification'));
  assert.deepEqual(save.skillKeys, DEFAULT_SKILL_KEYS);
  const regular = resolveAuras(save, 200, null, 0, 0);
  const withBoots = resolveAuras(save, 200, 'wrath', 20, 0);
  assert.deepEqual(withBoots.activeAuras, new Set([...save.auraSlots, 'wrath']));
  assert.equal(withBoots.reservedMpPct, regular.reservedMpPct);
  assert.equal(withBoots.reservedLifePct, regular.reservedLifePct);
  assert.equal(resolveAuras(save, 200, 'grace', 20, 0).effectiveAuraLevels.grace, 20);
});

test('aura supports only affect their linked aura and respect life and mana limits', () => {
  const save = createNewSave('berserker');
  setState(save);
  const base = getPlayerStats();
  save.auraSupports.determination = ['amplification','conversion'];
  const linked = getPlayerStats();
  assert.ok(linked.armor > base.armor);
  assert.equal(linked.reservedMpPct, 0);
  assert.equal(linked.reservedLifePct, 50);
  assert.equal(linked.maxHp, Math.round(base.maxHp * 0.5));
  assert.equal(auraCost(save, 'determination', 0).multiplier, 1.2);
  assert.equal(auraCost(save, 'grace', 0).multiplier, 1);
  assert.equal(resolveAuras(save, 0, null, 0, 100).activeAuras.size, 0);
  save.auraSupports.determination = ['restrain'];
  assert.equal(getPlayerStats().reservedMpPct, 38);
  save.auraSlots = save.activeAuras = ['wrath','anger','hatred'];
  for (const id of save.auraSlots) save.unlockedAuras[id] = 1;
  assert.equal(getPlayerStats().reservedMpPct, 50);
  assert.equal(getPlayerStats().activeAuras.size, 1);
  for (const id of ['anger','determination','grace','hatred','malevolence','pride','purity','wrath','zealotry'])
    assert.equal(AURAS[id].res, 50);
  assert.equal(auraCost(createNewSave('ranger'), 'malevolence', 0).mana, 50);
});

test('equipment grants are free and only gain support bonuses while slotted', () => {
  const save = createNewSave('ranger');
  save.auraSupports.grace = ['amplification'];
  const resolve = () => resolveAuras(save, 0, 'grace', 20, 0);
  assert.equal(resolve().reservedMpPct, 0);
  assert.ok(resolve().auraCosts.grace.multiplier > 1);
  save.auraSlots[0] = null;
  save.activeAuras = [];
  assert.equal(resolve().auraCosts.grace.multiplier, 1);
});

test('custom keys persist and malformed or conflicting bindings reset', () => {
  const save = createNewSave('ranger');
  save.skillKeys[1] = 'Digit3';
  assert.equal(migrateSave(save).skillKeys[1], 'Digit3');
  save.skillKeys[1] = 'Space';
  assert.deepEqual(migrateSave(save).skillKeys, DEFAULT_SKILL_KEYS);
  save.skillKeys[2] = '<invalid>';
  assert.deepEqual(migrateSave(save).skillKeys, DEFAULT_SKILL_KEYS);
});

const { rebind, bindings, keyFor, defaultControls, restoreControls, validSkillKeys } = await load('data/controls');

test('every action can take movement, menu, modifier and navigation keys and survive migration', () => {
  const save = createNewSave('ranger');
  delete save.controls;
  assert.deepEqual(migrateSave(save).controls, defaultControls());
  for (const id of bindings) {
    for (const key of ['KeyW', 'KeyK', 'Escape', 'ControlLeft', 'Tab', 'ArrowUp', 'F9']) {
      const layout = { controls: defaultControls(), skillKeys: [...save.skillKeys] };
      rebind(layout, id, key);
      assert.ok(validSkillKeys(layout.skillKeys));
      layout.controls = restoreControls(layout.controls, layout.skillKeys);
      assert.equal(keyFor(layout, id), key, String(id));
    }
  }
});

test('swaps preserve unrelated shared defaults and unbound slots', () => {
  const save = createNewSave('ranger');
  rebind(save, 'left', 'KeyK');
  assert.equal(save.controls.skills, 'KeyA');
  rebind(save, 0, 'KeyD');
  assert.equal(save.controls.right, '');
  rebind(save, 1, 'KeyW');
  assert.equal(save.controls.up, 'KeyQ');
  assert.equal(save.skillKeys[2], '');
  rebind(save, 3, '');
  const restored = migrateSave(save);
  assert.deepEqual(restored.skillKeys, ['KeyD', 'KeyW', '', '', 'KeyR', 'Space']);
  assert.equal(restored.controls.interact, 'KeyE');
});

test('annulment preserves base, implicit and fractured stats and removes the desecrated copy', () => {
  const locked = { stat:'armor', val:10, fractured:true };
  const mod = { stat:'hp', val:50, desecrated:true };
  const item = { rarity:'rare', ilvl:10, baseStat:{stat:'armor',val:20}, mods:[locked, mod],
    implicits:[{ stat:'speed', val:2 }], desecratedMod:mod };
  assert.ok(applyOrbMutation(item, 'annulment').ok);
  assert.deepEqual(item.mods, [locked]);
  assert.deepEqual(item.stats, { armor:30 });
  assert.equal(item.implicits.length, 1);
  assert.equal(canApplyOrbToItem(item,'annulment'), false);
  for (const flags of [{corrupted:true}, {mirrored:true}, {rarity:'unique'}])
    assert.equal(canApplyOrbToItem({...item, mods:[mod], ...flags},'annulment'), false);
});

test('foreseen annulment applies exactly the previewed modifier removal', () => {
  const item = { rarity:'magic', ilvl:10, mods:[{stat:'hp',val:50},{stat:'mp',val:10}], foreseeing:{seed:15} };
  const preview = getHinekoraPreview(item,'annulment');
  assert.equal(item.mods.length,2);
  assert.equal(preview.outcomeItem.mods.length,1);
  applyForeseenSnapshot(item,preview.outcomeItem);
  assert.deepEqual(item.mods,preview.outcomeItem.mods);
});

test('T0 and T1 samples are reserved for drops, including T1 annulments', () => {
  const played = [];
  const mixer = { ...audio, _canPlay:()=>true, _playSample:id=>played.push(id),
    playSubImpact(){}, playTransient(){}, playChime(){} };
  mixer.playItemUse(5);
  mixer.playItemUse(6);
  assert.deepEqual(played,[]);
  mixer.playCurrencyDrop('annulment');
  mixer.playCurrencyDrop('divine');
  assert.deepEqual(played,['t1','t0']);
});

test('draft allocations, mastery, Ascendancy and currency edits stay isolated', () => {
  const save = createNewSave('berserker');
  save.level = 25;
  setState(save);
  const d = treeDraft();
  const def = optionsFor(d.classId)[0];
  assert.ok(chooseAscendancy(def.id,d));
  assert.ok(changeAscendancyNode(def.nodes.find(n=>n.connections.includes('0')).id,false,d));
  d.allocatedNodes.push(8);
  d.allocatedMasteries[8] = 'test';
  d.currencies.gold -= 150;
  assert.equal(save.allocatedNodes.length,1);
  assert.deepEqual(save.allocatedMasteries,{});
  assert.equal(save.allocatedAscendancyNodes.length,0);
  assert.equal(save.currencies.gold,350);
});

test('legacy Pride transfers its level and refunds sockets once without changing reservation', () => {
  const save = createNewSave('berserker');
  save.unlockedSkills.pride = 12;
  save.hotbar[2] = 'pride';
  save.skillSockets.pride = 5;
  save.skillSupports.pride = ['increased_duration'];
  save.cocTriggers.cleave = 'pride';
  const before = {...save.currencies};
  migrateSave(save);
  migrateSave(save);
  assert.equal(SKILLS.pride, undefined);
  assert.equal(AURAS.pride.res, 50);
  assert.equal(save.unlockedAuras.pride, 12);
  assert.deepEqual(save.activeAuras, ['determination']);
  assert.equal(save.hotbar[2], null);
  assert.equal(save.unlockedSkills.pride, undefined);
  assert.equal(save.skillSupports.pride, undefined);
  assert.equal(save.skillSockets.pride, undefined);
  assert.equal(save.cocTriggers.cleave, undefined);
  assert.equal(save.currencies.energy_core, before.energy_core + 4);
});

test('Pride reserves mana and ramps only physical damage while active', async t => {
  const { applyDamage } = await load('engine/combat');
  const save = createNewSave('berserker');
  save.unlockedAuras.pride = 1;
  save.auraSlots[0] = 'pride';
  save.activeAuras = ['pride'];
  setState(migrateSave(save));
  const stats = getPlayerStats();
  assert.equal(stats.reservedMpPct, 50);
  assert.equal(stats.prideRadius, 220 * (1 + stats.aoe / 100));
  assert.equal(stats.pridePct, 15);
  t.mock.method(Math,'random',()=>0.5);
  const hit = (prideTime, elem='phys') => {
    const target = { hp:10000, maxHp:10000, x:0, y:0, es:0, prideTime };
    applyDamage(target,100,elem,[],'cleave');
    return target.maxHp - target.hp;
  };
  const base = hit(0);
  assert.ok(base > 0);
  assert.ok(Math.abs(hit(2) / base - 1.225) < 1e-8);
  assert.ok(Math.abs(hit(4) / base - 1.30) < 1e-8);
  assert.equal(hit(4,'fire'),hit(0,'fire'));
  save.unlockedAuras.pride = 25;
  assert.equal(getPlayerStats().pridePct,25);
  save.auraSupports.pride = ['amplification','restrain'];
  assert.ok(getPlayerStats().pridePct > 25);
  assert.ok(getPlayerStats().reservedMpPct < 50);
  save.activeAuras = [];
  assert.equal(getPlayerStats().prideRadius,0);
  assert.equal(hit(4),base);
});

function gemHero() {
  const hero = createNewSave('ranger');
  hero.level = 75;
  setState(hero);
  return hero;
}

test('purchases are free, create distinct items and never spend past a full tab', () => {
  const hero = gemHero();
  for (let i=0; i<CAP; i++) assert.equal(buyGem('support','spell_echo'), '');
  assert.equal(new Set(hero.gemInventory.map(g => g.id)).size, CAP);
  assert.match(buyGem('active','arc'), /space/);
  assert.ok(!('uncut_gem' in hero.currencies));
  assert.equal(hero.gemInventory.length, CAP);
});

test('a full tab permits an active swap and dormant links retain their socket across reload', () => {
  const hero = gemHero();
  buyGem('active','fireball');
  changeActive(0, hero.gemInventory[0].id);
  assert.equal(changeSocket('fireball', false, true), '');
  buyGem('support','spell_echo');
  const echo = hero.gemInventory.at(-1);
  assert.equal(changeSupport('fireball', 1, echo.id), '');
  const fireball = hero.equippedGems.fireball.active;
  buyGem('active','cleave');
  const cleave = hero.gemInventory.at(-1);
  while (hero.gemInventory.length < CAP) buyGem('active','arc');
  assert.equal(changeActive(0, cleave.id), '');
  assert.equal(hero.gemInventory.length, CAP);
  assert.ok(hero.gemInventory.includes(fireball));
  const saved = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(saved);
  assert.deepEqual(saved.equippedGems.cleave.supports, [null, echo]);
  assert.deepEqual(saved.skillSupports.cleave, [null,'spell_echo']);
  assert.equal(isSupportCompatible(SKILLS.cleave, 'spell_echo'), false);
  const st = getPlayerStats();
  for (const calc of [computeSkillCastParams, computeSkillDamageBreakdown]) {
    assert.deepEqual(calc('cleave', st, saved.skillSupports.cleave), calc('cleave', st, []));
  }
  assert.equal(changeActive(0, fireball.id), '');
  assert.deepEqual(computeSkillCastParams('fireball', getPlayerStats(), saved.skillSupports.fireball).supps, ['spell_echo']);
});

test('unequip checks the entire chain before returning any items', () => {
  const hero = gemHero();
  buyGem('active','fireball');
  changeActive(0, hero.gemInventory[0].id);
  assert.equal(changeSocket('fireball', false, true), '');
  for (const id of ['spell_echo','faster_casting']) {
    buyGem('support',id);
    assert.equal(changeSupport('fireball', -1, hero.gemInventory.at(-1).id), '');
  }
  while (hero.gemInventory.length < CAP - 2) buyGem('active','arc');
  const before = JSON.stringify(hero);
  assert.match(changeActive(0, null), /need 3 free slots/);
  assert.equal(JSON.stringify(hero), before);
  changeActive(1, hero.gemInventory.at(-1).id);
  assert.equal(changeActive(0, null), '');
  assert.equal(hero.hotbar[0], null);
  assert.equal(hero.gemInventory.length, CAP);
  assert.deepEqual(hero.gemInventory.slice(-3).map(g => g.gemId), ['fireball','spell_echo','faster_casting']);
});

test('legacy migration restores levels, sockets, links, loose skills and tier rolls once', () => {
  const hero = gemHero();
  delete hero.equippedGems;
  delete hero.gemInventory;
  delete hero.pendingGems;
  hero.hotbar[1] = 'fireball';
  hero.unlockedSkills.fireball = 14;
  hero.unlockedSkills.arc = 7;
  hero.skillSockets.fireball = 4;
  hero.skillSupports.fireball = ['spell_echo'];
  const roll = { uid:'a', mediumId:'wind_rhythm', tier:1, baseCooldown:0.6, castSpeedToCdr:0.82 };
  hero.ownedActivationMediums = [roll];
  hero.activationMediumUid.fireball = 'a';
  migrateSave(hero);
  assert.equal(hero.equippedGems.fireball.active.level,14);
  assert.equal(hero.equippedGems.fireball.active.xp,0);
  assert.equal(hero.equippedGems.fireball.active.sockets,4);
  assert.equal(hero.equippedGems.fireball.supports[0].gemId,'spell_echo');
  assert.equal(hero.gemInventory[0].level,7);
  assert.equal(socketMedium('fireball',null),true);
  assert.equal(hero.gemInventory.at(-1).kind,'medium');
  const reload = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.deepEqual(reload.gemInventory, hero.gemInventory);
  assert.deepEqual(reload.equippedGems, hero.equippedGems);
  assert.equal(socketMedium('fireball','a'),true);
  assert.equal(hero.gemInventory.length,1);
  while (hero.gemInventory.length < CAP) buyGem('active','arc');
  assert.equal(socketMedium('fireball',null),false);
  assert.match(collectMedium({...roll,uid:'b'}), /space/);
  assert.deepEqual(hero.ownedActivationMediums,[roll]);
});

test('legacy overflow is retained outside the bag until space opens', () => {
  const hero = gemHero();
  delete hero.equippedGems;
  hero.ownedActivationMediums = Array.from({length:CAP + 2}, (_,i) => ({
    uid:'roll'+i, mediumId:'wind_rhythm', tier:1, baseCooldown:0.6, castSpeedToCdr:0.82
  }));
  hero.hotbar[1] = 'fireball';
  hero.unlockedSkills.fireball = 1;
  migrateSave(hero);
  assert.equal(hero.gemInventory.length, CAP);
  assert.equal(hero.pendingGems.length, 2);
  assert.equal(socketMedium('fireball','roll' + (CAP + 1)), false);
  assert.equal(socketMedium('fireball','roll0'), true);
  assert.equal(hero.gemInventory.length, CAP);
  assert.equal(hero.gemInventory.at(-1).id,'roll' + CAP);
  assert.equal(hero.pendingGems.length, 1);
  const saved = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.deepEqual(saved.gemInventory, hero.gemInventory);
  assert.deepEqual(saved.pendingGems, hero.pendingGems);
});

test('legacy aura levels and shared supports become independent items without duplicating on reload', () => {
  const hero = gemHero();
  delete hero.equippedAuraGems;
  hero.unlockedAuras = { grace: 7, determination: 4, purity: 12 };
  hero.auraSlots = hero.activeAuras = ['grace', 'determination'];
  hero.auraSupports = { grace: ['restrain'], determination: ['restrain'] };
  hero.auraSupportLevels = { restrain: 6, conversion: 3 };
  migrateSave(hero);
  const a = hero.equippedAuraGems.grace;
  const b = hero.equippedAuraGems.determination;
  assert.equal(a.active.level, 7);
  assert.equal(a.active.xp, 0);
  assert.notEqual(a.supports[0].id, b.supports[0].id);
  assert.equal(a.supports[0].level, 1);
  assert.equal(b.supports[0].level, 1);
  assert.equal(auraCost(hero,'grace',0).mana, 38);
  assert.equal(auraCost(hero,'determination',0).mana, 38);
  assert.deepEqual(hero.gemInventory.map(g => [g.gemId,g.level]), [['purity',12],['conversion',1]]);
  assert.ok(!('auraSupportLevels' in hero));
  const reload = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.deepEqual(reload.gemInventory, hero.gemInventory);
  assert.deepEqual(reload.equippedAuraGems, hero.equippedAuraGems);
});

test('aura swaps keep support positions at capacity and unequip returns the whole chain atomically', () => {
  const hero = gemHero();
  const buy = (kind,id) => {
    assert.equal(buyGem(kind,id), '');
    return hero.gemInventory.at(-1).id;
  };
  const wrath = buy('aura','wrath');
  const link = buy('auraSupport','amplification');
  assert.ok(changeAura(1,link));
  assert.ok(changeSupport(hero.hotbar[0],0,link));
  assert.equal(changeSocket('grace', true, true), '');
  assert.equal(changeSocket('grace', true, true), '');
  assert.equal(changeSupport('grace',2,link,'auraSupport'),'');
  assert.ok(changeSupport('grace',0,buy('auraSupport','amplification'),'auraSupport'));
  assert.ok(changeSupport('grace',1,buy('support','spell_echo'),'auraSupport'));
  while (hero.gemInventory.length < CAP) buy('aura','purity');
  assert.equal(changeAura(0,wrath),'');
  assert.equal(hero.gemInventory.length,CAP);
  assert.ok(!hero.activeAuras.includes('grace'));
  const save = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(save);
  assert.deepEqual(save.auraSupports.wrath,[null,null,'amplification']);
  assert.equal(save.equippedAuraGems.wrath.supports[2].id,link);
  const before = JSON.stringify(save);
  assert.match(changeAura(0,null), /need 2 free slots/);
  assert.equal(JSON.stringify(save),before);
  assert.equal(changeAura(1,save.gemInventory.at(-1).id),'');
  assert.equal(changeAura(2,save.gemInventory.at(-1).id),'');
  assert.equal(changeAura(0,null),'');
  assert.deepEqual(save.gemInventory.slice(-2).map(g=>g.id),[wrath,link]);
});

test('Energy caps use base tags, level breakpoints and a stable roll', () => {
  const item = (slot, level, opts = {}) => makeItem(slot, 'normal', level, 0, opts);
  assert.equal(energyCap(item('chest',39)),0);
  assert.equal(energyCap(item('helm',40)),10);
  let prev = 10;
  for (let i=41; i<=82; i++) {
    const cap = energyCap(item('boots',i));
    assert.ok([1,2].includes(cap-prev));
    prev = cap;
  }
  assert.equal(prev,61);
  for (const [slot,opts,cap] of [
    ['weapon',{weaponType:'staff_2h'},122], ['weapon',{weaponType:'bow'},122],
    ['weapon',{weaponType:'dagger'},61], ['offhand',{offhandType:'shield'},61],
    ['offhand',{offhandType:'focus'},61], ['offhand',{offhandType:'quiver'},0],
    ['gloves',{},61], ['chest',{},122], ['belt',{},0], ['ring1',{},0]
  ]) {
    const it = item(slot,90,opts);
    assert.equal(energyCap(it),cap);
    const roll = it.energy;
    if (cap) assert.ok(roll >= 1 && roll <= cap);
    else assert.equal(roll,undefined);
    normalizeItem(it);
    assert.equal(it.energy,roll);
  }
});

test('Energy Core rerolls only Energy and stops at cap', t => {
  const it = makeItem('helm','rare',40);
  it.energy = 1;
  const before = structuredClone(it);
  t.mock.method(Math,'random',()=>0.999);
  assert.equal(applyOrbMutation(it,'energy_core').ok,true);
  assert.deepEqual(it,{...before, energy:10});
  assert.equal(applyOrbMutation(it,'energy_core').ok,false);
  assert.equal(canApplyOrbToItem(makeItem('boots','normal',39),'energy_core'),false);
});

test('Energy is shared, pauses the most expensive link first without displacing gems', () => {
  const hero = gemHero();
  const id = hero.hotbar[0];
  const aura = hero.auraSlots[0];
  hero.equipped.chest = {...makeItem('chest','normal',82), energy:110};
  assert.equal(changeSocket(id,false,true),'');
  for (const reserved of [20,35,85,185]) {
    assert.equal(changeSocket(aura,true,true),'');
    assert.equal(energyBudget(hero).reserved,reserved);
  }
  assert.match(changeSocket(id,false,true),/Energy/);
  assert.match(changeSocket(aura,true,true),/open/);
  buyGem('auraSupport','amplification');
  const gem = hero.gemInventory.at(-1);
  assert.equal(changeSupport(aura,4,gem.id,'auraSupport'),'');
  while (hero.gemInventory.length < CAP) buyGem('support','spell_echo');
  hero.equipped.chest.energy = 10;
  assert.equal(reconcileEnergy(hero),1);
  assert.equal(hero.pendingGems.length,0);
  assert.equal(hero.equippedAuraGems[aura].supports[4].id,gem.id);
  assert.equal(hero.auraSupports[aura].length,4);
  assert.equal(hero.skillSockets[id],2);
  assert.equal(changeSocket(id,false,false),'');
  assert.equal(energyBudget(hero).free,10);
  assert.equal(changeSocket(id,false,false),'The first socket is free.');
  migrateSave(hero);
  assert.equal(energyBudget(hero).reserved,75);
  assert.equal(hero.pendingGems.length,0);
  assert.equal(hero.equippedAuraGems[aura].supports[4].id,gem.id);
  hero.equipped.chest.energy = 100;
  assert.equal(reconcileEnergy(hero),0);
  assert.equal(hero.auraSupports[aura][4],'amplification');
  assert.equal(changeSocket(aura,true,false),'');
  assert.equal(hero.pendingGems[0].id,gem.id);
});

test('a fifth support stays equipped through Energy loss and reload and resumes at the exact threshold', () => {
  const hero = gemHero();
  buyGem('active','fireball');
  changeActive(0, hero.gemInventory.at(-1).id);
  hero.equipped.chest = {...makeItem('chest','normal',82), energy:100};
  for (let i=1;i<5;i++) assert.equal(changeSocket('fireball',false,true),'');
  buyGem('support','spell_echo');
  const echo = hero.gemInventory.at(-1);
  assert.equal(changeSupport('fireball',4,echo.id),'');
  hero.equipped.chest.energy = 99;
  assert.equal(reconcileEnergy(hero),1);
  const saved = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(saved);
  const casts = () => computeSkillCastParams('fireball', getPlayerStats(), saved.skillSupports.fireball).supps;
  assert.deepEqual(casts(),[]);
  assert.equal(saved.skillSockets.fireball,4);
  assert.equal(saved.equippedGems.fireball.active.sockets,5);
  assert.deepEqual(saved.equippedGems.fireball.supports[4],echo);
  assert.ok(!saved.gemInventory.some(g=>g.id===echo.id));
  assert.equal(changeSocket('fireball',false,true),'All sockets are open.');
  saved.equipped.chest.energy = 100;
  assert.equal(reconcileEnergy(saved),0);
  assert.deepEqual(casts(),['spell_echo']);
  assert.equal(energyBudget(saved).free,0);
});

test('old currency balances convert once and starter sockets cost nothing', () => {
  const hero = createNewSave('ranger');
  assert.deepEqual(energyBudget(hero),{free:1, maximum:1, reserved:0});
  Object.assign(hero.currencies,{jeweller_lesser:3,jeweller_greater:2,jeweller_perfect:1});
  migrateSave(hero);
  migrateSave(hero);
  assert.equal(hero.currencies.energy_core,6);
  assert.ok(!Object.keys(hero.currencies).some(key=>key.startsWith('jeweller_')));
});

test('uncut_gem is removed from currency, UI, drops, leagues, tracker and migrated saves', async () => {
  const { CURRENCIES } = await load('data/currencies');
  assert.ok(!Object.hasOwn(CURRENCIES, 'uncut_gem'));
  const leagues = readdirSync('src/engine/leagues').filter(f => f.endsWith('.ts'));
  const files = [
    'index.html',
    'src/engine/loot.ts',
    'src/engine/dropRoll.ts',
    ...leagues.map(f => 'src/engine/leagues/' + f),
    'src/ui/hud.ts',
    'src/ui/modals/statsModal.ts',
    'src/ui/modals/skillsModal.ts',
    'src/ui/modals/gachaModal.ts',
    'src/render/minimap.ts'
  ];
  for (const file of files) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /uncut_gem/, file);
  }
  const hero = createNewSave('ranger');
  hero.currencies.uncut_gem = 5;
  hero.tracker.currencyDrops.uncut_gem = 9;
  hero.deferredRituals = [{ kind: 'currency', curId: 'uncut_gem', amt: 1, cost: 100 }];
  hero.expeditionShop = [{ vendor: 'Tujen', kind: 'currency', curId: 'uncut_gem', amt: 2, cost: 18 }];
  migrateSave(hero);
  assert.ok(!('uncut_gem' in hero.currencies));
  assert.ok(!('uncut_gem' in hero.tracker.currencyDrops));
  assert.equal(hero.deferredRituals[0].curId, 'energy_core');
  assert.equal(hero.expeditionShop[0].curId, 'energy_core');
  setState(hero);
  for (const [kind, id] of [['active', 'fireball'], ['support', 'spell_echo'], ['aura', 'grace'], ['auraSupport', 'amplification']]) {
    assert.equal(buyGem(kind, id), '');
  }
  assert.equal(hero.gemInventory.length, 4);
  assert.ok(!('uncut_gem' in hero.currencies));
});

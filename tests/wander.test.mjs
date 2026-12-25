import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,load,r,enemy,castSkill,applyDamage,getPlayerStats,killEnemy} from './brandTotemFixture.mjs';

const {SKILLS}=await load('data/skills');
const {affixPool}=await load('data/affixes');
const {benchRecipes}=await load('data/bench');
const {weaponById,weapons,weaponError}=await load('data/weapons');
const {normalizeItem,getVaalPool,rollVaalImplicit,rollAffixValue}=await load('state/items');
const {skillAtLevel}=await load('data/skillLevels');
const {calculateSkillDamage}=await load('engine/skillDamage');
const {update}=await load('engine/update');
const {simulation}=await load('engine/clock');
const {computeSkillMetrics}=await load('ui/tooltip');
const blast='kinetic_blast', cluster='kinetic_blast_of_clustering', siphon='power_siphon';
const wand = (baseId,mods=[])=>normalizeItem({slot:'weapon',weaponType:'wand_1h',baseId,ilvl:85,rarity:'rare',mods});

test('all equipment, bench, jewel and corruption stats have explicit valid tags',async()=>{
  const {MOD_TAGS,modTagsFor,tagsForStats}=await load('data/modTags');
  const {jewelPool,jewelBones,themes,corruptions,bases,uniqueJewels}=await load('data/jewels');
  const {VAAL_IMPLICIT_POOL,VAAL_RING_IMPLICITS}=await load('data/currencies');
  const valid='attribute attack caster crit physical damage elemental fire cold lightning chaos ailment life mana defense resistance speed gem aura curse projectile drop quantity crafting passive stun brand totem'.split(' ');
  const untagged = [
    'flaskDuration','flaskGain','flaskRecovery','flaskSaving','maxPower','maxFrenzy','maxEnd',
    'chargeDurPct','endOnHit','endOnKill','frenzyOnKill','powerOnKill','frenzyOnHit',
    'cdr','aoe','lockPrefixes','lockSuffixes','skillsCostEs'
  ];
  assert.deepEqual(Object.keys(MOD_TAGS).filter(k=>!MOD_TAGS[k].length).sort(),untagged.sort());
  assert.deepEqual(modTagsFor('iir'),['drop']);
  assert.deepEqual(modTagsFor('extraProj'),['attack']);
  assert.deepEqual(modTagsFor('powerOnCrit'),['crit']);
  assert.deepEqual(modTagsFor('seqAoeSpeed'),['speed']);
  for (const [stat,tags] of Object.entries(MOD_TAGS)) {
    assert.ok(tags.every(tag=>valid.includes(tag)),stat);
    assert.equal(new Set(tags).size,tags.length,stat);
  }
  const check=k=>assert.ok(Object.hasOwn(MOD_TAGS,k),k);
  const {STAT_META}=await load('data/statsMeta');
  Object.keys(STAT_META).forEach(check);
  for (const base of weaponById.values()) for (const mod of base.implicit || []) check(mod.stat);
  const {SYNDICATE_SEQUENCES,DESECRATED_MOD_POOL}=await load('data/leagues');
  const items=Object.entries(weapons).map(([weaponType,[,tags]])=>({slot:'weapon',weaponType,tags}));
  for (const defenseBase of ['str','dex','int']) {
    for (const slot of ['helm','chest','gloves','boots','amulet','ring1','belt']) items.push({slot,defenseBase});
    for (const offhandType of ['focus','shield','quiver']) items.push({slot:'offhand',offhandType,defenseBase});
  }
  const mods=[...DESECRATED_MOD_POOL,...Object.values(SYNDICATE_SEQUENCES).flat(),...jewelBones,...corruptions,...VAAL_RING_IMPLICITS,...Object.values(VAAL_IMPLICIT_POOL).flat()];
  for (const item of items) mods.push(...affixPool(item),...benchRecipes({...item,itemLevel:100}));
  for (const jewel of bases) mods.push(...jewelPool({jewel,ilvl:85}));
  for (const u of Object.values(uniqueJewels)) Object.keys(u.stats||{}).forEach(check);
  for (const [theme,t] of Object.entries(themes)) {
    Object.keys(t.small).forEach(check);
    for (const m of jewelPool({jewel:t.size,cluster:{theme},ilvl:85})) {
      if (!m.notable) { mods.push(m); continue; }
      const {stats,tags}=t.notables[m.stat];
      Object.keys(stats).forEach(check);
      assert.deepEqual(tags,tagsForStats(...Object.keys(stats)));
      assert.deepEqual(m.tags,tags);
    }
  }
  for (const m of mods) {
    check(m.stat);
    const bonus=m.bonus || m.tiers?.[0]?.bonus;
    if (bonus) check(bonus.stat);
    assert.deepEqual(m.tags,tagsForStats(m.stat,bonus?.stat));
  }
  assert.deepEqual(modTagsFor('unknown'),[]);
});

test('hidden modifier tags cover attributes, critical strikes, life, skill levels and mixed rolls',async()=>{
  const {MOD_TAGS,modTagsFor}=await load('data/modTags');
  for (const stat of 'str dex int allAttributes strPct dexPct intPct'.split(' '))
    assert.deepEqual(modTagsFor(stat),['attribute']);
  for (const [stat,tags] of Object.entries(MOD_TAGS)) {
    if (/Level$|Lvl$/.test(stat)) assert.ok(tags.includes('gem'),stat);
    if (/crit/i.test(stat) || ['bowMulti','seqSniperFocus'].includes(stat)) assert.ok(tags.includes('crit'),stat);
    if (/life|^hp/i.test(stat) || ['leech','physLeech','seqRecoupPct'].includes(stat))
      assert.ok(tags.includes('life'),stat);
  }
  assert.deepEqual(modTagsFor('fireRes').sort(),['elemental','fire','resistance']);
  const it=wand('opal_wand',[{stat:'localPhys',val:20},{stat:'physDmgPct',val:10},
    {stat:'hp',val:10,bonus:{stat:'str',val:2}}]);
  for (const mod of it.mods.slice(0,2)) assert.deepEqual([...mod.tags].sort(),['attack','damage','physical']);
  const implicit=rollVaalImplicit(it);
  assert.deepEqual(implicit.tags,modTagsFor(implicit.stat==='physDmgPct'?'localPhys':implicit.stat));
  const saved=JSON.parse(JSON.stringify(it));
  assert.ok(saved.mods.every(m=>!('tags' in m)));
  assert.deepEqual(normalizeItem(saved).mods[2].tags,['life','attribute']);
});

test('attack bases block caster rolls on all paths and preserve the ordinary wand pool',()=>{
  const ordinary=affixPool(wand('opal_wand'));
  assert.ok(ordinary.some(m=>m.stat==='spellDamage'));
  for (const [id,level,dps] of [['WandK1',12,21.6],['WandK2',40,48],['WandK3',59,66.4]]) {
    const it=wand(id), base=weaponById.get(id);
    assert.deepEqual([base.minILvl,it.baseCrit,it.aps,it.pDps],[level,8.5,1.6,dps]);
    assert.ok(!('reqInt' in base));
    assert.ok(it.cannotRollCaster && !it.tags.includes('caster'));
    const pool=affixPool(it);
    assert.deepEqual(pool,ordinary.filter(m=>!m.tags.includes('caster')));
    for (const m of [...pool,...benchRecipes(it),...getVaalPool(it)]) assert.ok(!m.tags.includes('caster'));
    const stats=pool.map(m=>m.stat);
    for (const k of 'localPhys hybridPhys physAttack fireAttack coldAttack lightAttack chaosAttack attackSpeed attackCrit critMulti projectileSpeed mp manaRegenRate lifeOnHit lifeOnKill manaOnKill fireSpellPct dotMulti'.split(' ')) assert.ok(stats.includes(k),k);
    for (const k of 'accuracy reducedRequirements lightRadius physLeech physManaLeech igniteChance shockChance freezeChance elementalAttack'.split(' ')) assert.ok(!stats.includes(k));
    for (const [stat,expected] of [['attackSpeed',[4,17,19]],['attackCrit',[1,35,38]]]) {
      const t=pool.find(m=>m.stat===stat).tiers.at(-1);
      assert.deepEqual([t.tier,t.min,t.max],expected);
    }
  }
  const it=wand('WandK3',[{stat:'attackCrit',val:38},{stat:'fireSpellPct',val:80}]);
  assert.equal(it.baseCrit,8.5*1.38);
  assert.equal(it.stats.attackCrit,undefined);
  assert.equal(it.stats.fireDmgPct,80);
  for (const a of ordinary) for (const t of a.tiers) if (t.highMin!=null) {
    const m={stat:a.stat,tier:t.tier,min:t.min,max:t.max};
    rollAffixValue(it,m);
    assert.ok(m.val>=t.min && m.val<=t.lowMax && m.damageMax>=t.highMin && m.damageMax<=t.max);
  }
});

test('wand gates, attack timing, exact level rows and mana scaling',()=>{
  for (const id of [blast,cluster,siphon]) {
    const sk=SKILLS[id];
    assert.deepEqual(sk.requiredWeaponTypes,['wand_1h']);
    assert.ok(weaponError(sk,{weapon:{weaponType:'bow'}},['ballista_totem']));
    assert.ok(Math.abs(sk.attackSpeedMult-(id===siphon?187.5:143.75))<1e-8);
    const end=skillAtLevel(sk,40);
    assert.equal(end.mana,10);
  }
  assert.equal(skillAtLevel(SKILLS[blast],40).dmg,1.668);
  assert.equal(skillAtLevel(SKILLS[siphon],40).targets,11);
  assert.equal(skillAtLevel(SKILLS[cluster],20).manaAsPhysPct,15);
  setup();
  const stats={...getPlayerStats(),rawFlatDmg:0,weapon:null,gear:{},maxMp:1000,spellIncrease:0};
  const damage=opts=>calculateSkillDamage(r.player,cluster,{...stats,...opts},[],20).totalDmg;
  assert.ok(damage({})>0);
  assert.equal(damage({maxMp:2000}),2*damage({}));
  assert.equal(damage({spellIncrease:100}),damage({attackIncrease:stats.attackIncrease+150}));
});

function prepare(id,stats={},quality=0) {
  const hero=setup([],stats);
  hero.hotbar=[id];
  hero.unlockedSkills[id]=1;
  hero.equippedGems[id]={active:{kind:'active',gemId:id,level:1,quality},supports:[]};
  r.keys={};
  r.player.snapLock=0;
}

test('kinetic impacts create area explosions on each pierce and convert projectile count for Clustering',()=>{
  prepare(blast);
  enemy(300); enemy(390);
  castSkill(blast,400,200);
  const shot=r.projectiles[0];
  shot.pierces=1;
  assert.equal(shot.kinetic.mult,.6);
  for (let i=0;i<8;i++) update(1/60);
  assert.equal(r.effects.filter(f=>f.type==='nova' && f.r===shot.burstRadius).length,8);
  prepare(cluster,{extraProj:2},20);
  castSkill(cluster,400,200);
  assert.equal(r.projectiles.length,1);
  assert.equal(r.projectiles[0].kinetic.count,6);
  assert.equal(r.projectiles[0].kinetic.mult,1);
  assert.equal(computeSkillMetrics(cluster).projCount,1);
});

test('Power Siphon needs targets, fires once per target and rewards timely deaths',()=>{
  prepare(siphon);
  castSkill(siphon,400,200);
  assert.equal(r.projectiles.length,0);
  prepare(siphon,{extraProj:1},20);
  for(let i=0;i<7;i++) enemy(300,120+i*30);
  castSkill(siphon,400,200);
  assert.equal(r.projectiles.length,5);
  assert.equal(new Set(r.projectiles.map(p=>p.vy)).size,5);
  const [a,b]=r.enemies;
  applyDamage(a,10,'phys',[],siphon);
  assert.equal(a.siphonUntil,simulation.time+.5);
  a.exileSummon=true;
  killEnemy(a);
  assert.equal(r.player.charges.power,1);
  assert.equal(computeSkillMetrics(siphon).critMulti,getPlayerStats().critMulti+30);
  b.hp=b.maxHp*.09;
  b.exileSummon=true;
  applyDamage(b,10,'phys',[],siphon);
  assert.ok(b.dead);
  assert.equal(r.player.charges.power,2);
});

test('wall impacts omit blocked sectors and preserve the spread radius',t=>{
  prepare(blast);
  t.mock.method(Math,'random',()=>.5);
  for (let row=0;row<40;row++) r.grid[row*40+5]=0;
  castSkill(blast,450,200);
  const shot=r.projectiles[0];
  for(let i=0;i<6;i++) update(1/60);
  const effects=r.effects.filter(f=>f.type==='nova' && f.r===shot.burstRadius);
  assert.equal(effects.length,2);
  for (const f of effects) {
    assert.ok(f.x<320);
    assert.ok(Math.abs(Math.hypot(f.x-320,f.y-200)-shot.kinetic.spread)<.01);
  }
});

test('rare hits can grant a charge and late deaths cannot grant another',t=>{
  prepare(siphon);
  t.mock.method(Math,'random',()=>.1);
  const e=Object.assign(enemy(),{rarity:'rare',exileSummon:true});
  applyDamage(e,10,'phys',[],siphon);
  assert.equal(r.player.charges.power,1);
  for (let i=0;i<6;i++) simulation.advance(100,()=>{},()=>false);
  killEnemy(e);
  assert.equal(r.player.charges.power,1);
});

test('a level one character can socket all three wand attacks at any gem level',async()=>{
  const {createGem,changeActive}=await load('state/gems');
  for (const id of [blast,cluster,siphon]) {
    const hero=setup();
    assert.equal(hero.level,1);
    for (const level of [1,20,21]) {
      const gem=createGem('active',id,level);
      hero.gemInventory.push(gem);
      changeActive(3,gem.id);
      assert.equal(hero.equippedGems[id].active.id,gem.id);
      const {sk}=computeSkillMetrics(id);
      assert.equal(sk.reqLvl,undefined);
      assert.equal(sk.reqLvlStart,undefined);
      assert.equal(sk.reqInt,undefined);
      assert.deepEqual(sk.requiredWeaponTypes,['wand_1h']);
    }
  }
});

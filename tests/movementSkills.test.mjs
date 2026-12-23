import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill, getPlayerStats } from './brandTotemFixture.mjs';

const { SKILLS } = await load('data/skills');
const { computeSkillCastParams } = await load('state/stats');
const { computeSkillMetrics } = await load('ui/tooltip');
const { update } = await load('engine/update');
const { TILE_SIZE } = await load('data/constants');

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

function resetMove(nodes = [], stats = {}, weaponType = 'wand_1h') {
  const hero = setup(nodes, stats);
  hero.equipped.weapon.weaponType = weaponType;
  hero.skillSockets = {};
  hero.skillSupports = {};
  Object.assign(r, {
    movementGlobalCooldown: 0,
    movementGlobalCooldownMax: 0,
    skillCharges: {},
    skillChargeMax: {},
    skillChargeUseLock: {},
    skillCds: {},
    skillCdMax: {},
  });
  Object.assign(r.player, {
    phaseDashT: 0,
    phaseRunT: 0,
    phaseMeleeT: 0,
    phaseSecondary: 0,
    phaseSpeed: 0,
    phaseMore: 0,
    cycloneT: 0,
    cycloneSpeed: 0,
    charges: { end: 0, frenzy: 0, power: 0 },
  });
  return hero;
}

test('flame_dash teleports, stops before walls, hits landing AoE, spawns wall, uses 3 charges with level CDR, and triggers GCD', () => {
  const hero = resetMove([], {}, 'axe_1h');
  hero.unlockedSkills.flame_dash = 20;
  // Flame Dash blinks across a thin wall when the landing tile is walkable
  const midWallTileX = Math.floor(400 / TILE_SIZE);
  const pyTile = Math.floor(200 / TILE_SIZE);
  r.grid[pyTile * r.mapW + midWallTileX] = 0;

  const target = enemy(475, 200);
  const params = computeSkillCastParams('flame_dash', getPlayerStats(), [], 20);
  assert.equal(params.maxCharges, 3);
  close(params.effectiveCd, .5 / 1.19);

  castSkill('flame_dash', 600, 200);
  assert.equal(r.player.x, 475, 'should blink across thin wall when landing is floor');
  assert.ok(target.hp < target.maxHp, 'landing AoE should hit nearby enemy');
  assert.ok(r.effects.some(ef => ef.type === 'wall' && ef.skillId === 'flame_dash'), 'should leave flame wall trail');
  assert.equal(r.skillCharges.flame_dash, 2);
  assert.ok(r.movementGlobalCooldown > 0);
  assert.equal(computeSkillMetrics('flame_dash').aoeRadius, 65);

  // Flame Dash backs up when the landing tile itself is a wall
  const endWallTileX = Math.floor(750 / TILE_SIZE);
  r.grid[pyTile * r.mapW + endWallTileX] = 0;
  r.skillChargeUseLock.flame_dash = 0;
  r.movementGlobalCooldown = 0;
  castSkill('flame_dash', 900, 200);
  assert.ok(r.player.x > 475 && r.player.x < endWallTileX * TILE_SIZE, `expected backup before blocked endpoint, got ${r.player.x}`);
});

test('Whirling Blades uses fixed weapon-independent timing, level curves and Shadow weapons',async()=>{
  const {skillAtLevel}=await load('data/skillLevels');
  const id='whirling_blades', sk=SKILLS[id];
  assert.deepEqual(sk.requiredWeaponTypes,['dagger','claw','sword_1h']);
  for (const [level,mana,dmg] of [[1,8,1.4],[20,12,2.2]]) {
    const gem=skillAtLevel(sk,level);
    assert.equal(gem.mana,mana);
    close(gem.dmg,dmg);
  }
  resetMove([],{},'axe_1h');
  assert.equal(castSkill(id,300,200),false);
  for (const weapon of sk.requiredWeaponTypes) {
    resetMove([],{},weapon);
    castSkill(id,300,200);
    close(r.player.x,300);
    assert.ok(r.movementGlobalCooldown>0);
  }
  for (const baseAps of [1,2]) {
    const st={weapon:{baseAps},atkSpd:100};
    close(computeSkillCastParams(id,st,[],1).stepCd,1.3);
  }
});

test('Whirling Blades hits each crossed enemy once per dash and stops at the first wall',t=>{
  t.mock.method(Math,'random',()=>.5);
  resetMove([],{},'claw');
  const id='whirling_blades';
  const targets=[enemy(225),enemy(335,230),enemy(450),enemy(330,260)];
  const hits=targets.map(e=>{
    let hp=e.hp, count=0;
    Object.defineProperty(e,'hp',{get:()=>hp,set:v=>{if(v<hp) count++; hp=v;}});
    return ()=>count;
  });
  castSkill(id,700,200);
  close(r.player.x,460);
  assert.deepEqual(hits.map(read=>read()),[1,1,1,0]);
  castSkill(id,200,200);
  close(r.player.x,460);
  r.skillChargeUseLock[id]=r.movementGlobalCooldown=0;
  castSkill(id,200,200);
  assert.deepEqual(hits.map(read=>read()),[2,2,2,0]);
  r.skillChargeUseLock[id]=r.movementGlobalCooldown=0;
  r.grid[Math.floor(200/TILE_SIZE)*r.mapW+4]=0;
  castSkill(id,460,200);
  assert.ok(r.player.x<4*TILE_SIZE && r.player.x>4*TILE_SIZE-1);
  assert.deepEqual(hits.map(read=>read()),[3,2,2,0]);
});

test('leap_slam requires melee weapon, leaps, damages within 75px, stuns full-life enemy, and sets GCD', () => {
  resetMove([], {}, 'wand_1h');
  assert.equal(castSkill('leap_slam', 400, 200), false);
  assert.equal(r.player.x, 200);

  resetMove([], {}, 'axe_1h');
  const full = enemy(470, 200);
  const injured = enemy(490, 200);
  injured.hp = injured.maxHp - 10;
  castSkill('leap_slam', 600, 200);
  assert.equal(r.player.x, 485);
  assert.ok(full.hp < full.maxHp);
  assert.ok(injured.hp < injured.maxHp);
  assert.ok((full.stunT || 0) > 0, 'full-life enemy should be stunned by Leap Slam');
  assert.ok(!(injured.stunT > 0), 'injured enemy should not get full-life Leap Slam stun');
  assert.ok(r.movementGlobalCooldown > 0);
});

test('blink_arrow requires bow, blinks, fires 6 piercing arrows (scales with lmp), and sets GCD', () => {
  resetMove([], {}, 'axe_1h');
  assert.equal(castSkill('blink_arrow', 500, 200), false);

  const hero = resetMove([], {}, 'bow');
  castSkill('blink_arrow', 600, 200);
  assert.equal(r.player.x, 500);
  assert.equal(r.projectiles.length, 6);
  assert.ok(r.projectiles.every(pr => pr.pierces === 2));
  assert.ok(r.movementGlobalCooldown > 0);

  resetMove([], {}, 'bow');
  hero.skillSockets.blink_arrow = 2;
  hero.skillSupports.blink_arrow = ['lmp'];
  castSkill('blink_arrow', 600, 200, false, null, 1, { supps: ['lmp'] });
  assert.equal(r.projectiles.length, 8);
});

test('flicker requires a Shadow weapon, hits nearest enemy, uses attack time without consuming Frenzy, and sets GCD', () => {
  resetMove([], {}, 'bow');
  assert.equal(castSkill('flicker', 400, 200), false);

  resetMove([], {}, 'dagger');
  const e = enemy(360, 200);
  castSkill('flicker', 600, 200);
  assert.ok(r.player.x > 300 && r.player.x < 360);
  assert.ok(e.hp < e.maxHp);
  assert.ok(!r.skillCds.flicker);
  assert.ok(r.movementGlobalCooldown > 0);
  r.movementGlobalCooldown = 0;
  r.player.charges.frenzy = 1;
  assert.ok(!castSkill('flicker',600,200));
  assert.equal(r.player.charges.frenzy,1);
});

test('movement attacks scale their fixed or weapon-based attack time with global speed',()=>{
  const hero=resetMove([],{},'axe_1h');
  Object.assign(hero.equipped.weapon,{baseId:'test',baseAps:1.6,aps:1.6*1.25});
  const st={...getPlayerStats(),atkSpd:30,attackSpeedBonus:20,cdrMult:4};
  for (const sk of Object.values(SKILLS).filter(s=>s.kind==='attack' && s.tags.includes('Movement'))) {
    const params=computeSkillCastParams(sk.id,st,['second_wind']);
    close(params.stepCd,(sk.id==='whirling_blades' ? 2.6 : 1/2+.25)/1.5);
    assert.equal(params.maxCharges,1);
    assert.equal(sk.cd,0);
  }
});

test('caster movement recharge scales with recovery independently from rapid Flame Dash casts',()=>{
  resetMove();
  for (const id of ['phase_dash','phase_run','flame_dash']) {
    close(computeSkillCastParams(id,{cdrMult:2},[]).effectiveCd,.25);
    const p=computeSkillCastParams(id,{},['second_wind']);
    close(p.effectiveCd,.5/1.2);
    assert.equal(p.maxCharges,id==='flame_dash'?5:3);
  }
  for(let i=4;i>=0;i--){
    const p=castSkill('flame_dash',i%2?0:600,200,false,null,1,{supps:['second_wind']});
    close(p.stepCd,.05);
    assert.equal(r.skillCharges.flame_dash,i);
    update(.06);
  }
  assert.equal(r.skillCharges.flame_dash,0);
  update(.13);
  assert.equal(r.skillCharges.flame_dash,1);
});

test('phase_dash requires no weapon, teleports, grants 2s phasing +25% speed, ignores Frenzy, persists on attack, sets GCD', () => {
  const hero = resetMove([], {}, 'bow');
  hero.equipped = {};
  const baseSpeed = getPlayerStats().speed;
  r.player.charges.frenzy = 3;

  castSkill('phase_dash', 600, 200);
  assert.equal(r.player.x, 480);
  assert.equal(r.player.charges.frenzy, 3);
  close(r.player.phaseDashT, 2.0);
  assert.equal(r.player.phaseRunT, 0);
  assert.equal(getPlayerStats().speed, baseSpeed + Math.round(baseSpeed * 0.25));
  assert.ok(r.movementGlobalCooldown > 0);
  assert.equal(computeSkillMetrics('phase_dash').totalDps, 0);

  hero.equipped = { weapon: { id: 'axe', slot: 'weapon', weaponType: 'axe_1h', handedness: '1h', rarity: 'rare', stats: {} } };
  castSkill('cleave', 600, 200);
  close(r.player.phaseDashT, 2.0);
});

test('phase_run stays in place, skips GCD, consumes Frenzy, speeds player, grants stealth, and converts to melee phys buff', () => {
  const hero = resetMove([], {}, 'axe_1h');
  hero.unlockedSkills.phase_run = 20;
  hero.equipped = {};
  const baseSpeed = getPlayerStats().speed;
  r.player.charges.frenzy = 2;

  castSkill('phase_run', 600, 200);
  assert.equal(r.player.x, 200);
  assert.equal(r.player.y, 200);
  assert.equal(r.movementGlobalCooldown, 0);
  assert.equal(r.player.charges.frenzy, 0);
  close(r.player.phaseRunT, 5.4);
  close(r.player.phaseSpeed, 0.39);
  close(r.player.phaseMore, 0.3);
  assert.equal(getPlayerStats().speed, baseSpeed + Math.round(baseSpeed * 0.39));
  assert.equal(computeSkillMetrics('phase_run').totalDps, 0);

  // Immediately able to cast a real dash skill right after phase_run
  castSkill('flame_dash', 600, 200);
  assert.ok(r.player.x > 200);
  close(r.player.phaseRunT, 0);
  close(r.player.phaseMeleeT, 0.6);

  // Re-cast phase_run and verify enemy stealth (dormancy) in update()
  r.skillCds = {};
  r.movementGlobalCooldown = 0;
  r.player.x = 200;
  r.player.phaseMeleeT = 0;
  castSkill('phase_run', 600, 200);
  const stalker = enemy(260, 200);
  stalker.speed = 150;
  update(1 / 30);
  assert.equal(stalker.x, 260, 'enemy should stay dormant while player has Phase Run stealth');

  // Attacking consumes phaseRunT and boosts melee physical damage by phaseMore (+30% at lv20)
  hero.equipped = { weapon: { id: 'axe', slot: 'weapon', weaponType: 'axe_1h', handedness: '1h', rarity: 'rare', stats: { physMin: 100, physMax: 100 } } };
  const origRandom = Math.random;
  Math.random = () => 0.99; // prevent crits and variance from skewing ratio
  try {
    const targetA = enemy(240, 200);
    r.player.rage = 0;
    r.player.phaseRunT = 0;
    r.player.phaseMeleeT = 0;
    castSkill('cleave', 240, 200);
    const unbuffedDmg = targetA.maxHp - targetA.hp;

    r.skillCds = {};
    r.player.rage = 0;
    const targetB = enemy(240, 200);
    r.player.phaseRunT = 3.0;
    r.player.phaseSecondary = 0.6;
    r.player.phaseMore = 0.3;
    castSkill('cleave', 240, 200);
    const buffedDmg = targetB.maxHp - targetB.hp;
    assert.ok(unbuffedDmg > 0);
    close(buffedDmg / unbuffedDmg, 1.3, 1e-4);
  } finally {
    Math.random = origRandom;
  }
});

test('whirlwind and flicker_leap execute properly without setting movementGlobalCooldown', () => {
  resetMove([], {}, 'axe_1h');
  const cycTarget = enemy(250, 200);
  castSkill('whirlwind', 250, 200);
  assert.ok(cycTarget.hp < cycTarget.maxHp);
  assert.ok(r.player.cycloneT > 0);
  assert.ok(r.player.cycloneSpeed > 0);
  assert.equal(r.movementGlobalCooldown, 0);

  resetMove([], {}, 'dagger');
  const flickTarget = enemy(380, 200);
  const splashTarget = enemy(410, 200);
  castSkill('flicker_leap', 600, 200);
  assert.ok(r.player.x > 300 && r.player.x < 380);
  assert.ok(flickTarget.hp < flickTarget.maxHp);
  assert.ok(splashTarget.hp < splashTarget.maxHp);
  assert.equal(r.movementGlobalCooldown, 0);

  assert.equal(SKILLS.phase_dash.type, 'dash_phase');
  assert.equal(SKILLS.phase_run.type, 'phase_run');
});

test('frostblink requires no weapon, blinks immediately to cursor (clamped to 280px), chills both endpoints, and locks recast for cast time', () => {
  const hero = resetMove([], {}, 'bow');
  hero.equipped = {};
  const depart = enemy(220, 200);
  const arrive = enemy(440, 200);
  const extras = [enemy(205, 200), enemy(210, 200), enemy(430, 200), enemy(435, 200)];

  const params = castSkill('frostblink', 430, 200);
  close(params.stepCd,.85);
  close(r.player.x, 430);
  close(r.skillChargeUseLock.frostblink, .85);
  close(r.movementGlobalCooldown, .85);
  castSkill('frostblink', 200, 200);
  close(r.player.x, 430);
  assert.ok(depart.hp < depart.maxHp);
  assert.ok(arrive.hp < arrive.maxHp);
  assert.ok(extras.every(e => e.hp < e.maxHp));
  const grounds = r.effects.filter(ef => ef.type === 'gem_ground' && ef.skillId === 'frostblink');
  assert.deepEqual(grounds.map(g => g.x), [200, 430]);
  assert.ok(!r.skillCds.frostblink);
  assert.equal(computeSkillMetrics('frostblink').aoeRadius, 100);

  // Clamps blink distance to 280px
  r.skillCds = {};
  r.skillChargeUseLock = {};
  r.movementGlobalCooldown = 0;
  r.player.x = 200;
  castSkill('frostblink', 900, 200);
  close(r.player.x, 480);
});

test('triggered Frostblink blinks immediately and adds cast time to trigger cooldown',()=>{
  resetMove();
  close(computeSkillCastParams('frostblink',{castSpeedBonus:70,cdrMult:2},['second_wind']).stepCd,.5);
  castSkill('frostblink',430,200,true,null,1,{triggerCooldown:.15});
  close(r.player.x,430);
  close(r.skillCds.frostblink,1);
  castSkill('frostblink',200,200,true);
  close(r.player.x,430);
});

test('CoC and CwC add their trigger intervals to Frostblink cast time',async()=>{
  const {triggerCastOnCrit}=await load('engine/combat');
  const {startChannel,tickSupportEffects}=await load('engine/supportEffects');
  const hero=resetMove([],{},'axe_1h');
  hero.cocTriggers.whirlwind=['frostblink'];
  triggerCastOnCrit('whirlwind',enemy(400,200),1);
  close(r.player.x,400);
  close(r.skillCds.frostblink,.85+5/30);
  r.skillCds.frostblink=0;
  startChannel('whirlwind',1,200,200);
  tickSupportEffects(.35,getPlayerStats());
  close(r.player.x,200);
  close(r.skillCds.frostblink,.85+.35);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,getPlayerStats,castSkill} from './brandTotemFixture.mjs';

const {makeItem,normalizeItem}=await load('state/items');
const {applyOrbMutation}=await load('ui/modals/crafting');
const {renderItemCardHtml}=await load('ui/tooltip');
const {computeSkillCastParams:params}=await load('state/stats');
const {calculateSkillDamage:damage}=await load('engine/skillDamage');
const {damagePlayer}=await load('engine/combat');
const {skillAtLevel}=await load('data/skillLevels');
const {SKILLS}=await load('data/skills');
const {supportCost}=await load('data/supports');
const {passivePath}=await load('engine/treeRefund');
const {PASSIVE_NODES:nodes}=await load('data/passiveTree');
const whispers=(source='pinnacle')=>makeItem('amulet','unique',84,0,{uniqueId:'whispers_of_infinity',source});

test('Whispers is boss restricted, has no requirements and preserves its implicit on Divine',t=>{
  assert.throws(()=>whispers('map'),/Unavailable/);
  assert.throws(()=>whispers('legion'),/Unavailable/);
  const rng=t.mock.method(Math,'random',()=>0);
  const item=whispers();
  assert.deepEqual([item.reqLvl,item.reqStr,item.reqDex,item.reqInt],[0,0,0,0]);
  assert.equal(item.implicits[0].val,20);
  assert.deepEqual(item.stats,{chaosAttackMinPer100Mp:5,chaosAttackMaxPer100Mp:20,es:50,mpPct:-60});
  rng.mock.mockImplementation(()=>.999);
  assert.equal(whispers().implicits[0].val,30);
  applyOrbMutation(item,'divine');
  assert.equal(item.implicits[0].val,20);
  assert.deepEqual(item.stats,{chaosAttackMinPer100Mp:10,chaosAttackMaxPer100Mp:25,es:100,mpPct:-40});
  assert.deepEqual(normalizeItem(structuredClone(item)).stats,item.stats);
  const html=renderItemCardHtml(item);
  for(const text of ['Seaglass Amulet','Faster Start','Skills Cost Energy Shield','You are rewritten']) assert.ok(html.includes(text),text);
});

test('attack rolls scale per full 100 final mana before effectiveness, independent of reservation',()=>{
  const hero=setup([],{mp:500});
  hero.activeAuras=hero.auraSlots=['herald_ice'];
  hero.unlockedAuras.herald_ice=1;
  const before=getPlayerStats();
  const item=hero.equipped.amulet=whispers();
  const st=getPlayerStats();
  assert.equal(st.mpPct,before.mpPct+item.stats.mpPct);
  assert.equal(st.maxMp,Math.round(st.baseMp*(1+st.mpPct/100)));
  assert.equal(st.reservedMpPct,before.reservedMpPct);
  assert.ok(st.reservedMpPct>0);
  assert.equal(st.esRechargeDelay,3/(1+item.implicits[0].val/100));
  assert.equal(st.esRechargeMult,before.esRechargeMult);
  const eff=skillAtLevel(SKILLS.whirlwind,1).addedDmgEff;
  for(const [weaponRoll,value] of [[0,item.stats.chaosAttackMinPer100Mp],[1,item.stats.chaosAttackMaxPer100Mp]]){
    const hit=damage(r.player,'whirlwind',st,[],1,{weaponRoll});
    assert.equal(hit.base.chaos,Math.floor(st.maxMp/100)*value*eff);
    assert.equal(damage(r.player,'fireball',st,[],1,{weaponRoll}).base.chaos,0);
  }
});

test('ES pays attacks and life costs without fallback or Mana discounts',()=>{
  const hero=setup();
  hero.equipped.amulet=whispers();
  const wand=hero.equipped.weapon;
  hero.equipped.weapon=makeItem('weapon','normal',1,0,{weaponType:'sword_1h'});
  const st=getPlayerStats();
  const p=r.player;
  p.es=p.maxEs=st.maxEs;
  p.mp=0;
  const attack=castSkill('whirlwind',300,200);
  assert.ok(attack.manaCost>0);
  assert.equal(p.es,st.maxEs-attack.manaCost);
  hero.equipped.weapon=wand;
  const links=['lifetap','inspiration'];
  const cost=params('fireball',st,links);
  assert.equal(cost.manaCostMult,2);
  assert.equal(params('fireball',st,['archmage']).manaCost,Math.round(5*1.5)+Math.round(st.maxEs*.05));
  assert.equal(supportCost(0,st,1,undefined,10).manaCost,Math.round(st.maxEs*.1));
  const discounted={...st,skillCostMult:.7,manaCost:-5,maxEs:200};
  const archmage=params('fireball',discounted,['inspiration','archmage']);
  assert.equal(archmage.manaCost,Math.round(5*1.5*.7)+7);
  assert.equal(damage(p,'fireball',discounted,['inspiration','archmage']).base.light,
    archmage.archmageAddedLight*skillAtLevel(SKILLS.fireball,1).addedDmgEff);
  hero.skillSockets.fireball=2;
  hero.skillSupports.fireball=links;
  p.mp=500;
  p.es=cost.manaCost-1;
  assert.ok(!castSkill('fireball',300,200));
  assert.deepEqual([p.hp,p.mp,p.es],[500,500,cost.manaCost-1]);
  p.es=cost.manaCost;
  assert.ok(castSkill('fireball',300,200));
  assert.deepEqual([p.hp,p.mp,p.es],[500,500,0]);
});

test('each corrected wheel requires two points from its entry minor',()=>{
  for(const id of [861,57839,26294,37647,52090,35436,27301,31473,9194,2599,24721,34284,27422,53840,32738,
    51108,24716,64355,59976,21413,41305,49445,13703,58831,65273,24324,38922,22133,51748,34973,63944,20832,
    26023,55027,32932,5126,13922,36859,26564,
    21634,5289,61981,24256,7918,22356,56276,1340,50690,64226,21389,38849,58032,13935,50842,
    21602,15852,44824,2275,17608,42649,45608,
    55772,59866,45350,41119,529]){
    const wheel=nodes.filter(n=>n.wheelId===nodes[id].wheelId);
    const entry=wheel.find(n=>n.type==='minor' && n.links.some(i=>nodes[i].wheelId!==n.wheelId));
    const path=passivePath(new Set([entry.id]),id);
    assert.equal(path.length,3,nodes[id].name);
    assert.equal(nodes[path[1]].type,'minor');
  }
  for(const entry of [3469,30679])
    assert.deepEqual(passivePath(new Set([entry]),59866),[entry,6383,4656,59866]);
  // These inner rings hang off an outer ring minor.
  for(const [entry,middle,id] of [[36226,40705,21460],[33374,7609,7069]])
    assert.deepEqual(passivePath(new Set([entry]),id),[entry,middle,id]);
});

test('Mind Over Matter splits damage evenly between mana and life',()=>{
  setup(['Mind Over Matter']);
  r.player.es=0;
  damagePlayer(100,true,{dmgType:'phys'});
  assert.ok(r.player.hp<500);
  assert.equal(r.player.hp,r.player.mp);
});

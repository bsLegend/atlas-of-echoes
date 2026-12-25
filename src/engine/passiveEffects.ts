import {remaining,recent,trophyCount} from './passiveEvents';
import { conditions, statKeys, type Condition } from '../data/passiveModifiers';
import { gearStats } from '../state/items';
import { runtime, state } from '../state/store';
import { currentAscendancy } from './ascendancy';
import { getMasteryEffect } from '../data/passiveTree';

type Values=Record<string,number>;
export function lowLife(){
  const p=runtime.player;
  return p.hp<p.maxHp*.5;
}
// Hierophant: Ritual of Awakening (34434) and Pursuit of Faith (1105).
const RITUAL_PEN_PER_TOTEM=4, RITUAL_MAX_PEN=20, PURSUIT_TOTEM_AREA=20;
const add=(v:Values,k:string,n:number)=>{v[k]=(v[k]||0)+n;};
function merge(v:Values,x){
  for(const k in x) if(typeof x[k]==='number') add(v,k,x[k]);
}

// Cache only equipment-independent totals. Re-evaluate conditions and charges every query.
function compile(jewels,allocated:Set<number>,granted:string){
  const base:Values={}, flags=new Set<string>(), families=new Set<string>();
  const nodes=new Set<number>(), majors=new Set<number>(), keys=new Set<string>();
  const rules:Partial<Record<Condition,Values>>={}, stacks=[];
  function collect(n){
    if(!n) return;
    if(n.type==='mastery'){
      const effect=getMasteryEffect(n.masteryCat,state.allocatedMasteries[n.id]);
      if(!effect) return;
      families.add(n.masteryCat);
      flags.add(effect.id);
      if(effect.stats.masteryFlag) flags.add(effect.stats.masteryFlag);
      merge(base,effect.stats);
      return;
    }
    const stats=jewels.stats(n);
    if(!stats) return;
    nodes.add(n.id);
    if(stats.keystone) keys.add(stats.keystone);
    merge(base,stats);
    if(n.stack) stacks.push(n.stack);
    const rule=conditions[n.id];
    if(rule){
      const [condition,key,value]=rule;
      add(rules[condition]??={},key,value);
    }
  }
  for(const id of allocated) collect(jewels.nodes[id]);
  for(const id of jewels.granted) collect(jewels.nodes[id]);
  for(const id of granted.split(',').map(Number)) if(id&&!allocated.has(id)) collect(jewels.nodes[id]);
  for(const n of currentAscendancy()?.nodes??[]) if(state.allocatedAscendancyNodes.includes(n.id)){
    if(n.type==='major') majors.add(+n.id);
    merge(base,n.stats);
  }
  const ids=[...allocated];
  const choices=ids.map(i=>state.allocatedMasteries[i]);
  return {granted,base,nodes,majors,flags,keys,families,rules,stacks,ids,choices,
    sockets:state.socketedJewels,asc:state.ascendancyId,ascIds:state.allocatedAscendancyNodes.slice()};
}
let cache:ReturnType<typeof compile>;
export function passiveEffects(jewels,allocated:Set<number>,caps:Values,hasBadge=false,maxCharges=false,frenzyCap?:number,grantedNodes:number[]=[]){
  const granted=grantedNodes.join();
  if(!cache || cache.granted!==granted || cache.sockets!==state.socketedJewels || cache.asc!==state.ascendancyId ||
    cache.ascIds.length!==state.allocatedAscendancyNodes.length ||
    cache.ascIds.some((id,i)=>id!==state.allocatedAscendancyNodes[i]) ||
    cache.ids.length!==allocated.size || cache.ids.some((id,i)=>state.allocatedNodes[i]!==id || cache.choices[i]!==state.allocatedMasteries[id])){
    cache=compile(jewels,allocated,granted);
  }
  const {base,nodes,majors,flags,keys,families,rules,stacks}=cache;
  const v={...base}, has=(id:number)=>nodes.has(id), a=(id:number)=>majors.has(id), m=(id:string)=>flags.has(id);
  const p=runtime.player, eq=state.equipped, w=eq.weapon, off=eq.offhand;
  const weapon=w?.weaponType?.split('_')[0], dual=w?.handedness==='1h'&&off?.handedness==='1h';
  const shield=off?.offhandType==='shield', one=w?.handedness==='1h';
  const local=(slot,key)=>!slot||slot.bricked?0:(gearStats(slot)[key]||0)+(slot.implicits||[]).reduce((sum,i)=>sum+(i.stat===key?i.val:0),0);
  const attached=runtime.brands.filter(b=>b.attachedEnemyId!=null).length;
  const totems=runtime.totems.length, moving=p.stationaryT===0 && p.walkT>0;
  const channel=!!(p.channelDecayT>0 || runtime.winterOrbChannelTimer>0 || runtime.effects.some(e=>e.type==='gem_channel'));
  const fortified=p.fortifyT>0 || (a(31700)&&!!weapon&&!['bow','wand'].includes(weapon));
  const leech=!!remaining('leech'), low=lowLife();
  if(a(1734)) add(v,'maxEnd',1);
  if(a(44482)) add(v,'maxFrenzy',1);
  if(a(62504)) add(v,'maxPower',1);
  if(a(32947)) add(v,'maxFrenzy',2);
  if(a(4242)) add(v,'maxPower',1);
  const capP=caps.power+(v.maxPower||0);
  // Masterful Form and per-charge passives need Badge's adjusted Frenzy cap.
  const capF=hasBadge ? capP : caps.frenzy+(v.maxFrenzy||0);
  if(a(16306)) v.maxEnd=Math.max(v.maxEnd||0,capF-caps.end);
  const capE=caps.end+(v.maxEnd||0);
  // Ralakesh counts as maximum charges. Avidity fixes the Frenzy cap unless Badge replaces it.
  const charge=maxCharges ? {Endurance:capE,Power:capP,Frenzy:hasBadge ? capP : frenzyCap ?? capF} :
    {Endurance:Math.min(capE,p.charges?.end||0),
      Power:Math.min(capP,p.charges?.power||0),Frenzy:Math.min(capF,p.charges?.frenzy||0)};
  for(const s of stacks) add(v,statKeys[s.k],charge[s.type]*s.v);
  if(charge.Power===capP) merge(v,rules.maxPower);
  const plus=(key:string,n:number)=>{if(n)add(v,key,n);};
  if(a(62504)) plus('aoe',10*charge.Power);
  plus('elemDmgPct',v.elementalDamage);
  plus('armorPct',v.hybridDefense); plus('evaPct',v.hybridDefense);
  // Versatile Combatant grants shield block bonuses at half strength while dual wielding.
  const shieldShare=shield?1:dual&&has(50679)?.5:0;
  plus('block',(v.shieldBlock||0)*shieldShare+(shield||dual?v.dualShieldBlock||0:0)+
    (dual?v.dualBlock||0:!shield&&weapon==='staff'?v.staffBlock||0:0));
  plus('spellBlock',(v.shieldSpellBlock||0)*shieldShare+(v.staffShieldSpellBlock||0)*(weapon==='staff'?1:shieldShare));
  if(shield){
    plus('attackPhys',v.shieldAttackPhys);
    plus('endOnKill',v.shieldEndOnKill);
  }
  if(shield&&!has(45175)){
    plus('armor',local(off,'armor')*(v.shieldArmor||0)/100);
    plus('es',local(off,'es')*(v.shieldEs||0)/100);
  }
  if(dual) plus('attackSpeed',(v.dualSpeed||0)+(v.offSpeed||0)/2+(m('physical_new1')?12:0));
  if(w) plus('attackDamage',(one?v.oneDamage:v.twoDamage)||0);
  if(dual) plus('attackDamage',v.dualDamage);
  if(weapon && weapon!=='bow') plus('attackDamage',v[weapon+'Damage']);
  if(weapon==='wand') plus('spellDamage',v.wandDamage);
  if(weapon==='sword'){
    plus('attackMulti',v.swordMulti);
    plus('attackDamage',v.swordHitAilment);
    plus('attackAilmentDamage',v.swordHitAilment);
  }
  if(leech) plus('dmgPct',v.leechDamage);
  plus('chillEffectMod',v.coldEffect);
  plus('brittleEffectMod',v.coldEffect);
  for(const key of ['armor','eva']){
    if(v.chestDefense) plus(key,local(eq.chest,key)*v.chestDefense/100);
    if(v.bootsGlovesDefense) plus(key,(local(eq.gloves,key)+local(eq.boots,key))*v.bootsGlovesDefense/100);
  }
  if(remaining('moved')) plus('dmgPct',v.movedDamage);
  if(remaining('block')) plus('dmgPct',v.blockedDamage);
  if(remaining('dash')&&m('spell_4')) plus('spellDamage',30);
  if(remaining('freeze')&&m('cold_new1')) plus('castSpeed',15);
  if(remaining('onslaught')&&has(18703)){
    const speed=15*(1+(v.onslaughtEffect||0)/100);
    plus('atkSpd',speed); plus('moveSpeed',speed); if(m('evasion_new0')) plus('dodge',6);
  }
  if(remaining('adrenaline')&&has(22706)){plus('atkSpd',15);plus('moveSpeed',15);plus('physDr',5);plus('dmgPct',25);}
  if(has(1405)){plus('dodge',7.5*remaining('elusive'));plus('moveSpeed',5*remaining('elusive'));}
  if(has(44103)) plus('eva',local(eq.chest,'eva'));
  if(has(23690)) plus('es',local(eq.helm,'es')*.5);
  if(m('es_new1')) plus('mp',local(eq.helm,'es')*.15);
  if(has(62802)&&low) plus('regenPct',4);
  if(has(18865)&&p.es>0 || has(19069)&&leech) plus('regenPct',2);
  if(has(64355)) plus('maxBrandsPerEnemy',1);
  if(has(63933)) plus('castSpeed',Math.min(3,totems)*10);
  if(m('brand_0')) plus('brandActivationFreqPct',18);
  if(m('brand_1')) plus('brandAttachmentRangePct',35);
  if(m('brand_3')) plus('brandRecallCdrPct',25);
  if(m('brand_5')) plus('regenPct',Math.min(3,attached));
  if(m('totem_0')) plus('totemSpeed',18);
  plus('totemCastSpeedPct',v.totemSpeed); plus('totemAttackSpeedPct',v.totemSpeed);
  if(has(63635)) plus('totemAttackSpeedPct',Math.min(5,recent('totemAttack',3))*8);
  if(m('curse_0')) plus('curseEffectPct',15);
  if(m('curse_1')) plus('curseDurationPct',50);
  if(m('spell_1')) plus('spellArea',24);
  if(m('physical_new2')) plus('physDotMulti',18);
  if(channel){
    if(m('channel_1')) plus('physDr',8);
    if(m('channel_3')) plus('regenPct',2);
    if(m('channel_4')) plus('atkSpd',15);
  }
  if(has(63903)) v.doubleIgnite=1;
  if(has(54307)) plus('dodge',25);
  if(a(17988)) plus('regenPct',Math.min(4,recent('block'))*2);
  if(a(5819)) plus('moveSpeed',18);
  if(a(53816)) plus('armor',local(eq.chest,'armor'));
  if(a(56789)) plus('elemRes',charge.Endurance*3);
  if(a(9271)&&remaining('guard')) plus('physDr',40);
  if(a(50692)) plus('convPhysToFire',70);
  if(a(31364)) plus('shockEffectMod',15);
  if(a(24848)) plus('moveSpeed',Math.min(10,recent('skill'))*3);
  if(a(61627)) plus('projChain',1);
  if(a(26067)) plus('extraProj',2);
  if(a(51101)&&leech){plus('attackSpeed',25);plus('moveSpeed',15);}
  if(a(31344)) plus('extraCurses',1);
  if(a(53123)) v.allDamageCanIgnite=1;
  if(a(27038)) v.allDamageCanShock=1;
  if(a(40810)) v.allDamageCanChill=1;
  if(a(23572)) plus('castSpeed',Math.min(10,recent('kill'))*4);
  if(a(38180)) plus('meleeArea',Math.min(8,recent('meleeKill'))*8);
  if(a(8419)) plus('block',shield?12:dual?18:0);
  if(a(11412)) plus('auraEffect',35);
  const trophies=a(56967) ? trophyCount() : 0;
  if(trophies){
    plus('attackSpeed',2*trophies);
    plus('moveSpeed',2*trophies);
    plus('armorPct',4*trophies);
    plus('evaPct',4*trophies);
  }
  if(a(27604)&&remaining('inspire')) plus('attackSpeed',35);
  if(a(33940)&&fortified){plus('attackSpeed',25);plus('armorPct',40);}
  if(a(39790)&&p.stationaryT>=.5) plus('regenPct',6);
  if(a(34434)){plus('regenPct',totems*2);plus('totemElemPen',Math.min(RITUAL_MAX_PEN,totems*RITUAL_PEN_PER_TOTEM));}
  if(a(1105)){plus('maxTotems',1);plus('totemArea',PURSUIT_TOTEM_AREA);}
  if(a(28782)&&remaining('crit')>1){plus('moveSpeed',20);plus('dodge',15);}
  if(a(23225)) plus('atkSpd',20);
  if(a(29825)) plus('es',Math.floor(local(eq.chest,'eva')/5));
  if(a(51462)) plus('cdr',35);
  return {v,has,a,m,keys,flags,rules,weapon,dual,shield,one,channel,attached,leech,moving,fortified,familyCount:families.size,
    trophies,passiveChains:base.projChain||0};
}

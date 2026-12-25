import {runtime} from '../state/store';
import {simulation} from './clock';
import {counters,heal,mark,ready,recent,remaining} from './passiveEvents';
import {elementalCount,spread,type AilmentInstance} from './ailments';
import {nearby} from './ascendancyEffects';
import {SKILLS} from '../data/skills';
import {UNIQUE_EFFECTS} from '../data/uniqueEffects';
import type {passiveEffects} from './passiveEffects';

type Tree=ReturnType<typeof passiveEffects>;
type Gain=(type:string,n:number,st:any)=>boolean;
const elite=e=>e.isBoss||e.isLeagueBoss||e.rarity==='rare'||e.rarity==='unique'||e.isUnique;
const boss=e=>e.isBoss||e.isLeagueBoss||e.isPinnacleBoss;
function inc(key:string,n=1){
  const c=counters().count;
  return c[key]=(c[key]||0)+n;
}
export function onCast(st,sk,params,opts,triggered:boolean,paid:number,summon,gain:Gain,tx:number,ty:number){
  const {has,a,m,channel}=st.tree as Tree;
  const p=runtime.player, count=counters().count;
  const slam=sk.tags.includes('Slam'), proxy=opts.fromTotemId!=null;
  let scale=1;
  if(proxy){
    if(m('totem_5')) params.aoeMult*=1.25;
    if(slam&&a(53095)&&inc('slam'+opts.fromTotemId)%2===0) scale*=2;
    return scale;
  }
  if(opts.isRepeat) return 1;
  if(!triggered) recent('skill',4,true);
  const echo=(mult:number,t=.15)=>{
    if((runtime.pendingEchoCasts??=[]).length<32) runtime.pendingEchoCasts.push({t,skillId:sk.id,tx,ty,ox:p.x,oy:p.y,dmgScale:mult,keepSupps:true});
  };
  if(summon){
    mark('placed');
    if(m('totem_3')&&ready('summonHeal',1)) heal(p,3);
  }
  if(paid>0){
    if(m('mana_new0')&&inc('manaLife',paid)>=st.maxMp*.25){heal(p,5);count.manaLife%=st.maxMp*.25;}
    if(a(40510)&&inc('manaSpell',paid)>=st.maxMp*.2){mark('manaSpell');count.manaSpell%=st.maxMp*.2;}
  }
  if(params.isMovement||sk.type.startsWith('dash_')){
    mark('dash');mark('moved');count.slam=1;
    if(has(58921)) gain('frenzy',1,st);
    if(m('es_new0')&&ready('dashEs',3)) p.es=Math.min(p.maxEs,p.es+p.maxEs*.05);
    if(m('charge_new1')&&ready('refresh',6)) for(const k of ['end','frenzy','power']) if(p.charges[k]) gain(k,0,st);
    if(has(23090)&&ready('resetSlam',5)) for(const id in runtime.skillCds) if(SKILLS[id]?.tags.includes('Slam')) runtime.skillCds[id]=0;
    if(a(32251)){ count.rage=Math.min(10,p.rage||0);p.rage=(p.rage||0)-count.rage; }
  }
  if(summon) return scale;
  if(sk.tags.includes('AoE')&&a(57197)){
    const pack=nearby({x:tx,y:ty},260,6);
    if(pack.length>=2&&!pack.some(boss)) params.aoeMult*=1.45;
  }
  if(params.isAttack){
    if(st.dual&&!triggered){
      count.offHand=1-(count.offHand||0);
      if(count.offHand&&has(15085)&&remaining('mainCrit')) scale*=1.25;
    }
    if(runtime.totems.length) recent('totemAttack',3,true);
    if(a(13851)&&inc('attacks')%3===0) mark('castBurst');
    if(a(2872)&&sk.tags.includes('Bow')&&inc('bows')%3===0) echo(.65);
    if(a(13374)&&sk.tags.includes('Physical')&&inc('physical')%5===0) count.extraPhysical=1;
    if(a(6038)) count.chaosAttack=Number(inc('chaos')%4===0);
    if(slam){
      if(a(38999)&&inc('slams')%3===0) echo(.75);
      if(count.slam&&has(19794)) scale*=1.35;
      if(count.slam&&a(31667)) params.aoeMult*=1.6;
      if(count.rage&&a(32251)) scale*=1+.05*count.rage;
      count.slam=count.rage=0;
    }
  }
  if(params.isSpell){
    mark('cast');
    if(count.spell&&has(49254)) echo(.65);
    if(count.spell&&a(3458)) scale*=1.4;
    count.spell=0;
    if(triggered){
      if(m('channel_5')&&channel) scale*=1.2;
      if(a(28535)&&inc('triggers')%3===0) echo(.75);
      if(a(16940)&&recent('triggerHeal',1)<4){heal(p,3);recent('triggerHeal',1,true);}
    }
    if(sk.tags.includes('Lightning')) inc('lightning');
  }
  if(sk.tags.includes('AoE')&&a(47778)&&Math.random()<.3) echo(1,.3);
  return scale;
}

export function targetMemory(e:object){
  const map=counters().targets;
  if(!map.has(e)) map.set(e,{});
  return map.get(e);
}
export function resistanceLoss(e:object,key:string,tree:Tree){
  const status=counters().targets.get(e);
  if(!status) return 0;
  const now=simulation.time;
  if(key==='chaos')return tree.a(40813)&&status.chaos>now?.2:0;
  const exposure=tree.has(39085)&&status['eq'+key]>now;
  return (key==='fire'&&tree.a(33645)&&status.fire>now?.18:0)+(status.area>now&&tree.a(39834)?.18:0)
    +(exposure?.25+(tree.a(61259)?.18:0):0);
}
/** Bonuses to chaos damage taken, shared by hits, poison and Bane. `res` is a share of resistance removed. */
export function chaosBonuses(st,e){
  const {a,v}=st.tree as Tree, p=runtime.player;
  return {
    res:resistanceLoss(e,'chaos',st.tree)+(v.chaosPen||0)/100+(st.asc?.consumingQuestions?.15:0)
      +(a(27096)&&Math.hypot(e.x-p.x,e.y-p.y)<240?.2:0),
    more:a(25309)&&e.curses?.length?1.3:1
  };
}
export function targetEffects(st,e,sk,attack,spell,projectile,brand,proxy,periodic){
  const {rules,v,has,a,m,weapon,dual,one}=st.tree as Tree;
  const p=runtime.player, ail=e.ailments, cursed=!!e.curses?.length, chilled=ail?.chillEffect>0;
  const bleeding=ail?.bleedStacks>0, burning=ail?.isIgnited, marked=e.curses?.some(c=>c.kind==='mark');
  const range=Math.hypot(e.x-p.x,e.y-p.y);
  const area=sk?.dealsAreaDamage!==false && sk?.tags.includes('AoE'), melee=sk?.tags.includes('Melee'), slam=sk?.tags.includes('Slam');
  const mod:Record<string,number>={};
  function apply(values){
    for(const key in values) mod[key]=(mod[key]||0)+values[key];
  }
  if(cursed) apply(rules.cursed);
  if(chilled) apply(rules.chill);
  if(bleeding) apply(rules.bleed);
  if(burning) apply(rules.burn);
  if(ail?.shockEffect) apply(rules.shock);
  if(ail?.poisonStacks) apply(rules.poison);
  const inc=(cursed?v.cursedDamage||0:0)+(chilled?(v.chilledDamage||0)+(!periodic&&st.uniques?.has('hyperboreus')?UNIQUE_EFFECTS.hyperboreusChilledDamage:0):0)+(e.rarity==='rare'?v.rareDamage||0:0)
    +(burning&&st.uniques?.has('gangs_momentum')?UNIQUE_EFFECTS.gangDamage:0)
    +(!periodic&&cursed&&st.uniques?.has('doedre_scorn')?UNIQUE_EFFECTS.doedreDamagePerCurse*e.curses.length:0)
    +(e.hp<e.maxHp*.5?v.lowDamage||0:0)+(attack?(mod.attackDamage||0)+(mod[weapon+'Damage']||0)
    +(dual?mod.dualDamage||0:0)+(one?mod.oneDamage||0:mod.twoDamage||0):0)
    +(spell?mod.spellDamage||0:0)+(melee?mod.meleeDamage||0:0)+(slam?mod.slamDamage||0:0)
    +(projectile?mod.projectileDamage||0:0)+(area?mod.areaDamage||0:0)+(periodic?mod.dotDamage||0:0)
    +(proxy?(mod.totemDmgPct||0)+(elite(e)&&m('totem_4')?24:0):0)+(brand&&!periodic&&cursed&&m('brand_4')?20:0);
  let more=1;
  if(!periodic&&!proxy&&has(41970)) more*=.6;
  if(!periodic&&melee&&bleeding&&has(26294)) more*=1.35;
  if(a(62817)&&elite(e)) more*=1.25;
  if(a(5443)&&projectile&&marked) more*=1.3;
  if(a(55509)) more*=1+.14*elementalCount(ail);
  if(a(19083)&&!nearby(e,200,2).some(o=>o!==e&&!o.dead)) more*=1.25;
  if(a(758)&&boss(e)){
    const c=counters().count;
    if(c.boss!==e.id||!remaining('boss')){c.boss=e.id;c.since=simulation.time;}
    mark('boss',1.5);
    more*=1+.05*Math.min(8,Math.floor(simulation.time-c.since));
  }
  const multi=(mod.critMulti||0)+(attack?(v.attackMulti||0)+(mod.attackMulti||0):0)
    +(spell&&m('spell_3')?25:0)+(cursed&&m('curse_5')?25:0)+(projectile?v.projectileMulti||0:0)
    +(sk?.elem==='phys'?v.physMulti||0:0)+(chilled&&sk?.elem==='cold'&&has(8833)?30:0);
  const leech=(mod.leech||0)+(a(29630)&&bleeding?3:0)+(a(60462)&&spell&&p.mp>p.maxMp*.5?2:0)
    +(attack&&a(29662)&&['cold','light','fire'].includes(sk?.elem)?2:0);
  const shared=100+(st.dmgPct||0)+(attack?st.attackIncrease||0:spell?st.spellIncrease||0:0)
    +(brand?st.brandDmgPct||0:0);
  function component(k:string){
    const elemental=k!=='phys'&&k!=='chaos';
    const extra=inc+(mod[k+'DmgPct']||0)+(k==='phys'?(attack?mod.attackPhys||0:0)+(boss(e)?v.bossPhys||0:0):0)
      +(elemental?mod.elementalDamage||0:0);
    let factor=1+extra/Math.max(1,shared+(st[k+'DmgPct']||0));
    if(k==='chaos'&&cursed&&a(25309)) factor*=1.3;
    if(k==='cold'&&chilled&&a(40810)) factor*=1.2;
    if(elemental&&a(40059)&&range<240) factor*=1.18;
    if(elemental&&a(57197)&&boss(e)) factor*=1.25;
    return factor;
  }
  return {component,more,multi,leech,cursed,chilled,bleeding,burning,marked,range,area,mod};
}

export function hitEvents(st,e,added,attack,spell,melee,crit,dmg,hit,gain:Gain,noAilments=false){
  const {has,a,m}=st.tree as Tree;
  const p=runtime.player;
  if(attack) mark('attack');
  if(has(39085)||a(33645)||a(40813)||a(39834)||a(56967)||a(16848)||has(12128)){
    const effects=targetMemory(e);
    const until=simulation.time+4;
    if(attack&&a(56967)) effects.unavoidable=until;
    if(added.some(i=>i.type==='ignite')&&a(33645)) effects.fire=until;
    if(hit.chaos&&a(40813)) effects.chaos=until;
    if(has(39085)){
      for(const key of ['fire','light','cold']) if(hit[key]){
        for(const other of ['fire','light','cold']) effects['eq'+other]=key===other?0:until;
      }
    }
    if(hit.cold&&!has(40351)&&!noAilments){
      if(a(16848)&&e.ailments?.chillEffect) effects.coldHits=(effects.coldHits||0)+1;
      if(has(12128)&&crit) effects.coldCrits=(effects.coldCrits||0)+1;
      const fifth=effects.coldHits===5,third=effects.coldCrits===3;
      if(fifth||third){
        effects[fifth?'coldHits':'coldCrits']=0;
        const seconds=fifth?.6:1;
        spread(e,[{type:'freeze',magnitude:1,remaining:seconds,maxDuration:seconds}]);
        mark('freeze');
      }
    }
  }
  if(elite(e)){
    mark('hitElite');
    if(has(22706)&&ready('adrenalineCd',10)) mark('adrenaline',3);
  }
  for(const i of added){
    mark(i.type);
    if(['ignite','poison','bleed'].includes(i.type)) mark('damaging');
    if(!['poison','bleed','decay'].includes(i.type)) mark('elemental');
    if(i.type==='bleed'&&has(6289)&&ready('bleedHeal',1)) heal(p,2);
    if(i.type==='poison'&&a(61805)&&e.rarity==='rare'&&ready('cleanse',3)) cleanse(p);
  }
  for(const k of ['fire','light','cold']) if(hit[k]>0){
    const c=counters();
    if(c.lastElement&&c.lastElement!==k) mark('alternate');
    c.lastElement=k;
  }
  if(crit){
    mark('crit');
    if(attack&&st.dual&&!counters().count.offHand) mark('mainCrit',3);
    if(has(1405)&&!remaining('elusive')) mark('elusive');
    if(has(25058)&&recent('critHeal',1)<3){recent('critHeal',1,true);heal(p,2);}
    if(a(29844)&&e.ailments?.bleedStacks) heal(p,3);
  } else if(a(4242)) gain('power',1,st);
  if(spell&&has(9261)&&e.curses?.length) gain('power',1,st);
  if(melee&&a(24528)&&ready('rage',.2)){p.rage=Math.min(50,(p.rage||0)+3);p.rageDecayDelay=4;}
  if(spell&&m('spell_2')&&recent('mana',1)<10){recent('mana',1,true);p.mp=Math.min(st.effectiveMaxMp,p.mp+2);}
  if(e.ailments?.chillEffect&&m('cold_new0')) p.mp=Math.min(st.effectiveMaxMp,p.mp+2);
  if(a(48999)){p.es=Math.min(p.maxEs,p.es+.03*dmg);p.esLeechT=2;}
}

export function killEvents(st,e,dot){
  const {has,a,m}=st.tree as Tree;
  const p=runtime.player;
  recent('kill',4,true);
  if(st.uniques?.has('esh_mirror')&&e.ailments?.shockEffect) recent('shockedKill',4,true);
  if(e.ailments?.isFrozen) mark('shatter');
  if(has(18703)&&Math.random()<.25) mark('onslaught',5);
  if(m('dot_new1')&&dot) heal(p,2);
  if(m('curse_4')&&e.curses?.length) p.mp=Math.min(st.effectiveMaxMp,p.mp+p.maxMp*.03);
  if(a(37492)&&e.curses?.length) p.es=Math.min(p.maxEs,p.es+p.maxEs*.08);
  if(a(3554)){p.es=Math.min(p.maxEs,p.es+p.maxEs*.05);p.mp=Math.min(st.effectiveMaxMp,p.mp+p.maxMp*.05);}
  if(e.ailments?.instances.length){
    // Copying every inherited stack doubles the poison count with each nearby death.
    // Master Toxicist can keep chaining, but each kill passes on one strongest poison.
    const toxicist=a(1697), ruin=a(258);
    const list:AilmentInstance[]=[];
    let strongest:AilmentInstance | undefined;
    for(const i of e.ailments.instances as AilmentInstance[]){
      if(i.type==='poison'){
        if(toxicist && (!strongest || i.magnitude>strongest.magnitude ||
          (i.magnitude===strongest.magnitude && i.remaining>strongest.remaining))) strongest=i;
      } else if(i.type!=='bleed' && i.type!=='decay' &&
        (ruin || i.type==='ignite' && m('fire_new0') || i.type==='shock' && (m('lightning_new0') || has(40351)))){
        list.push(i);
      }
    }
    if(strongest) list.push(strongest);
    if(list.length) for(const other of nearby(e,160)) if(other!==e&&!other.dead) spread(other,list);
  }
}
function cleanse(p){p.igniteT=p.chillT=p.shockT=p.freezeT=0;}
export function tickPassives(dt:number,st,gain:Gain){
  const {has,a,m,moving}=st.tree as Tree;
  const p=runtime.player,c=counters();
  if(has(19732)&&p.hp<p.maxHp){
    const spent=Math.min(p.mp,.1*p.maxMp*dt,p.maxHp-p.hp);
    p.mp-=spent;p.hp+=spent;
  }
  if(moving&&a(65296)){heal(p,dt*5);p.mp=Math.min(st.effectiveMaxMp,p.mp+p.maxMp*.05*dt);}
  if(moving&&a(44482)&&inc('moveTime',dt)>=1){gain('frenzy',1,st);c.count.moveTime-=1;}
  if(runtime.mode==='map'){
    if(a(25651)&&inc('two',dt)>=2){gain('power',1,st);gain('end',1,st);c.count.two-=2;}
    if(m('charge_new0')&&inc('three',dt)>=3){
      gain(['end','frenzy','power'].sort((x,y)=>p.charges[x]-p.charges[y])[0],1,st);
      c.count.three-=3;
    }
    if(inc('five',dt)>=5){
      if(a(55146)){cleanse(p);heal(p,30);}
      if(a(4917)) c.barrier=.2*p.maxHp;
      c.count.five-=5;
    }
  }
  for(let i=c.recoup.length-1;i>=0;i--){
    const r=c.recoup[i];
    const gain=r.rate*Math.min(dt,r.seconds);
    if(r.mana) p.mp=Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+gain);
    else if(p.hp>0) p.hp=Math.min(p.maxHp,p.hp+gain);
    if((r.seconds-=dt)<=0)c.recoup.splice(i,1);
  }
}

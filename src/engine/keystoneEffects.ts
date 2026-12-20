const aliases = {
  'Chaos Inoculation':'ci', 'Resolute Technique':'rt', 'Mind Over Matter':'mom',
  'Elemental Overload':'eo', 'Unwavering Stance':'unwavering'
};
export function keystoneId(name:string):string {
  return aliases[name] ?? name.toLowerCase().replaceAll("'",'').replaceAll(' ','_');
}

// Impales belong to the struck enemy. Consume existing impales before adding this hit's stacks.
type Impale = { base:number; effect:number; hits:number; start:number; until:number; age:boolean };
type Impaled = { stacks:Impale[]; lockedUntil:number };
const impales = new WeakMap<object,Impaled>();

export function impaleCount(target:object,time:number) {
  return impales.get(target)?.stacks.filter(stack=>stack.until>time).length||0;
}

export function resolveImpales(target, physical:number, attack:boolean, st, clock, neighbours:()=>object[], mitigation=1) {
  const time=clock.time, g=st.gear, flags=st.masteryFlags;
  const old=impales.get(target);
  let damage=0;
  const first=!impaleCount(target,time);
  if (old) {
    const remove=!first && flags.has('impale_remove') && Math.random()<.2;
    const extend=!first && !remove && flags.has('impale_extend') && Math.random()<.1;
    old.stacks=old.stacks.filter(stack=>{
      if (stack.until<=time) return false;
      const effect=stack.effect+(stack.age && time-stack.start>=1?50:0);
      damage+=stack.base*(1+effect/100)*(remove?stack.hits:1);
      return !remove && (extend || --stack.hits>0);
    });
    if (!flags.has('impale_ignore')) damage*=mitigation;
  }
  if (!attack || !physical || !g.impaleChance || old?.lockedUntil>time ||
      Math.random()*100>=g.impaleChance) return damage;
  const impaler=st.keystones.has('the_impaler');
  const effect=(g.impaleEffect||0)+(first?g.firstImpale||0:0);
  clock.timers.impaled=time+4;
  for (const enemy of impaler ? new Set([target,...neighbours()]) : [target]) {
    const next=impales.get(enemy)??{stacks:[],lockedUntil:0};
    if (next.lockedUntil>time) continue;
    if (impaler) next.lockedUntil=time+5;
    for (let i=0;i<(impaler?6:1);i++) next.stacks.push({
      base:physical*.1,effect,hits:5+(g.extraImpaleHits||0),start:time,
      until:time+8*(1+(g.impaleDuration||0)/100),age:flags.has('impale_age')
    });
    impales.set(enemy,next);
  }
  return damage;
}

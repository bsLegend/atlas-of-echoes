const aliases = {
  'Chaos Inoculation':'ci', 'Resolute Technique':'rt', 'Mind Over Matter':'mom',
  'Elemental Overload':'eo', 'Unwavering Stance':'unwavering'
};
export function keystoneId(name:string):string {
  return aliases[name] ?? name.toLowerCase().replaceAll("'",'').replaceAll(' ','_');
}

// Impales belong to the struck enemy. Consume existing impales before adding this hit's stacks.
type Impale = { amount:number; hits:number; until:number };
const impales = new WeakMap<object,{ stacks:Impale[]; lockedUntil:number }>();
export function resolveImpales(target, physical:number, attack:boolean, st, time:number, neighbours:()=>object[]) {
  const old=impales.get(target);
  let damage=0;
  if (old) {
    old.stacks=old.stacks.filter(stack=>{
      if (stack.until<=time) return false;
      damage+=stack.amount;
      return --stack.hits>0;
    });
  }
  if (!attack || !physical || !st.gear.impaleChance || old?.lockedUntil>time ||
      Math.random()*100>=st.gear.impaleChance) return damage;
  const impaler=st.keystones.has('the_impaler');
  const amount=physical*.1*(1+(st.gear.impaleEffect||0)/100);
  for (const enemy of impaler ? new Set([target,...neighbours()]) : [target]) {
    const next=impales.get(enemy)??{stacks:[],lockedUntil:0};
    if (next.lockedUntil>time) continue;
    if (impaler) next.lockedUntil=time+5;
    for (let i=0;i<(impaler?6:1);i++) next.stacks.push({amount,hits:st.asc.masterOfMetal?6:5,until:time+8});
    impales.set(enemy,next);
  }
  return damage;
}

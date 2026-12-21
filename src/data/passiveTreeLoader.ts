import data from './approvedPassiveTree.json';
import { statKeys } from './passiveModifiers';

const keystones = {
  58556:'divine_shield',
  19732:'the_agnostic',
  31961:'melee_rt',
  41970:'ancestral_bond',
  57279:'blood_magic',
  63425:'zealots_oath',
  44941:'avatar_fire',
  39713:'glancing_blows',
  42343:'runebinder',
  23090:'call_to_arms',
  21210:'arsenal_of_vengeance',
  21650:'eternal_youth',
  24720:'imbalanced_guard',
  22088:'eo',
  34098:'mom',
  57257:'the_impaler',
  40907:'no_evade',
  17818:'crimson_dance',
  50288:'strength_spells',
  50679:'versatile_combatant',
  63903:'voracious_flame',
  12926:'iron_grip',
  45175:'necromantic_aegis',
  40351:'roiling_tempest',
  60247:'solipsism',
  56116:'magebane',
  10661:'iron_reflexes',
  12128:'bitter_frost',
  18663:'minion_instability',
  23540:'conduit',
  10808:'vaal_pact',
  23950:'wicked_ward',
  39085:'elemental_equilibrium',
  31703:'pain_attunement',
  13019:'bloodsoaked_blade',
  43988:'hex_master',
  56075:'eldritch_battery',
  49639:'supreme_ego',
  63620:'precise_technique',
  42178:'point_blank',
  11239:'wind_dancer',
  11455:'ci',
  62791:'lethe_shade',
  54922:'arrow_dancing',
  35255:'ghost_dance',
  24426:'ghost_reaver',
  54307:'acrobatics',
  23407:'perfect_agony',
};

type Node = {
  id:number; x:number; y:number; g?:number; o?:number; cx?:number; cy?:number;
  t:string; name:string; l:number[]; cat?:string; desc?:string; stats?:Record<string,number>;
  pair?:boolean; tag?:string; portal?:string; stack?:{type:string;k:string;v:number};
};
export function adaptGraph(list:Node[]) {
  const wheels = new Map<string,{cx:number;cy:number;r:number}>();
  const groups=new Map(list.map(n=>[n.id,n.g]));
  const terminal = new Set(list.filter(n=>n.t==='mastery').map(n=>n.id));
  return list.map(n=>{
    const {id,x,y,cx,cy,g,o,t,name}=n;
    const orbit=g+'/'+o;
    if (o && !wheels.has(orbit)) wheels.set(orbit,{cx,cy,r:Math.hypot(x-cx,y-cy)});
    const stats:Record<string,number>={};
    const lines:string[]=[];
    for (const [label,value] of Object.entries(n.stats??{})) {
      const key=statKeys[label];
      if (!key) throw Error('Unknown passive stat '+label);
      stats[key]=(stats[key]||0)+value;
      const [text,unit]=data.labels[label];
      if(key==='longshot'){
        lines.push(`Projectile hits deal up to ${value}% increased damage as they travel farther (maximum at 700 units).`);
        continue;
      }
      lines.push((value>0?'+':'')+value+unit+' '+text);
    }
    if(t==='keystone') Object.assign(stats,{keystone:keystones[id]});
    if(n.desc) lines.push(n.desc);
    if(n.portal) lines.push(n.portal);
    return {...n,id,x,y,name,type:t,stats,desc:lines.join('\n'),wheel:wheels.get(orbit),wheelId:g??(t==='mastery'?groups.get(n.l[0]):undefined),
      socket:t==='socket'?(name.startsWith('Large')?3:0):undefined,
      masteryCat:t==='mastery'?n.cat:undefined,clusterNotables:t==='mastery'?n.l:[],
      links:t==='mastery'?[]:n.l.filter(i=>!terminal.has(i))};
  });
}
export const tree = adaptGraph(data.nodes);
export const MASTERY_POOLS = Object.fromEntries(Object.entries(data.pools).map(([id,pool])=>[id,{
  ...pool,icon:'icon' in pool?pool.icon:'\u2727',effects:pool.effects.map(e=>({...e,stats:'stats' in e?e.stats:{masteryFlag:e.id}}))
}]));

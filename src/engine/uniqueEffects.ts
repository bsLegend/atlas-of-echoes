import { UNIQUE_EFFECTS as FX, UNIQUE_SKILLS, UNIQUE_SKILL_LEVEL } from '../data/uniqueEffects';
import { runtime } from '../state/store';
import { computeSkillDamageBreakdown, spellsDisabled } from '../state/stats';
import { recordRemnant } from './activeSkills';
import { simulation } from './clock';
import { computeMobBaseHp } from './mapGen';
import { hitEnemiesInRadius } from './spatial';

type Point = {x:number;y:number};

// Unique skills hit as triggered effects without a source skill, so they cannot set off
// Cast on Critical Strike, combos or other unique triggers.
export function castUniqueSkill(id:keyof typeof UNIQUE_SKILLS, at:Point, st, opts:Record<string,any>={}, seconds=1) {
  const skill:import('../types').SkillDef = UNIQUE_SKILLS[id];
  const {totalDmg,dmgMap} = computeSkillDamageBreakdown(id,st,[],UNIQUE_SKILL_LEVEL,{skill,weaponRoll:Math.random()});
  const r = skill.range*Math.sqrt(Math.max(0.25,1+(st.aoe||0)/100));
  if (skill.dot) hitEnemiesInRadius(at.x,at.y,r,totalDmg*seconds,skill.elem,[],null,false,true,null,{isDot:true,...opts});
  else {
    runtime.effects.push({mine:true,type:'nova',x:at.x,y:at.y,r,life:.24,maxLife:.24,color:skill.color});
    hitEnemiesInRadius(at.x,at.y,r,totalDmg,skill.elem,[],null,false,true,dmgMap,opts);
  }
}

function due(id:string, interval:number) {
  const deadlines = runtime.player.uniqueCooldowns ??= {};
  const last = deadlines[id] || 0, now = simulation.time;
  if (now+1e-9<last) return false;
  // Keep the cadence when a tick falls just after the deadline.
  deadlines[id] = (now-last<interval ? last : now)+interval;
  return true;
}

export function tickUniqueEffects(st, moving:boolean) {
  const p = runtime.player;
  if (p.hp<=0) return;
  if (st.uniques.has('death_oath') && due('death_oath',FX.deathAuraInterval)) {
    castUniqueSkill('death_aura',p,st,{},FX.deathAuraInterval);
  }
  if (!moving || spellsDisabled(st)) return;
  if (st.uniques.has('abberath_hooves') && due('abberath_hooves',FX.hoovesInterval)) {
    castUniqueSkill('abberaths_fury',p,st,{guaranteedIgnite:true});
  }
  if (st.uniques.has('corpsewalker') && due('corpsewalker',FX.corpseInterval)) {
    recordRemnant({x:p.x,y:p.y,maxHp:computeMobBaseHp(runtime.monsterLevel)});
  }
}

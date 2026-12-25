import type { computeSkillMetrics } from './tooltip';
import { gemArt } from './gemArt';
import { SUPPORT_GEMS, getEffectiveSkillTags, getSupportDefs } from '../data/supports';
import { ELEM_LIST, ELEM_META } from '../data/statsMeta';
import { ARC_DAMAGE_PER_CHAIN, ECHO_TWISTER, SKILLS } from '../data/skills';
import { MAX_BLADE_RADIUS, RADIUS_PER_BLADE } from '../engine/bladeVortex';
import { state } from '../state/store';
import { brandedTargetMultiplier } from '../engine/brands';
import { twisterLifetime } from '../engine/echoTwister';

type Metrics = ReturnType<typeof computeSkillMetrics>;
const row = (label:string,value:string|number) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const group = (title:string,rows:string) => rows ? `<section><h4>${title}</h4><dl>${rows}</dl></section>` : '';
const seconds = (n:number) => Number.isFinite(n) ? n.toFixed(2)+' s' : 'Unlimited';
const number = (n:number) => Math.round(n).toLocaleString();
const percent = (n:number) => +(n*100).toFixed(1)+'%';

// Many skills omit their damage types from sk.tags. Add them for display only, since tags also drive support and scaling rules.
export function skillTagPills(m:Metrics) {
  const tags:string[]=[...getEffectiveSkillTags(m.sk,m.supps)];
  if (m.sk.dmg>0) for (const type of m.sk.damageTypes ?? [m.sk.elem]) {
    const name=ELEM_META[type]?.name;
    if (name && !tags.includes(name)) tags.push(name);
  }
  return `<div class="flex flex-wrap gap-1 justify-center mt-1">${tags.map(t=>`<span class="skill-tag-pill ${t==='Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('')}</div>`;
}

function damageSplit(m:Metrics) {
  const types=ELEM_LIST.filter(t=>(m.dmgMap?.[t] || 0)>.01).sort((a,b)=>m.shares[b]-m.shares[a]);
  const name=(t:string)=>t==='all' ? 'All damage' : `<span style="color:${ELEM_META[t].color}">${ELEM_META[t].name}</span>`;
  const share=(t:string)=>m.shares[t]<1 ? '&lt;1%' : Math.round(m.shares[t])+'%';
  const blocked=m.brutalityBlocked ? '<div class="text-rose-400">Brutality blocks all non-Physical damage</div>' : '';
  if (!types.length) return blocked && `<div class="skill-summary-split">${blocked}</div>`;
  return `<div class="skill-summary-split">
    <div class="skill-summary-bar">${types.map(t=>`<i style="width:${m.shares[t].toFixed(2)}%;background:${ELEM_META[t].color}"></i>`).join('')}</div>
    <div class="skill-summary-types">${types.map(t=>`<span>${name(t)} ${share(t)}</span>`).join('')}</div>
    ${(m.appliedConversions || []).map(c=>`<div>${c.pct}% ${name(c.from)} converted to ${name(c.to)}</div>`).join('')}
    ${(m.appliedExtras || []).map(c=>`<div>${c.pct}% of ${name(c.from)} gained as extra ${name(c.to)}</div>`).join('')}
    ${blocked}
  </div>`;
}

export function skillSummary(m:Metrics,dpsLabel:string,warning:string) {
  const {sk,curseInfo:curse}=m;
  const cost=curse?.cost ?? `${m.manaCost} ${m.costResource}`;
  const timing=curse && curse.mode!=='Cast' ? curse.mode : `${seconds(m.effectiveCd)} ${m.timingLabel.toLowerCase()}`;
  let headline='';
  if (sk.id==='brand_recall') headline='Recalls and activates brands';
  else if (sk.id==='arcanist_brand') headline=state.brandTriggers.arcanist_brand?.length
    ? 'Triggers linked spells' : 'No spells linked';
  else if (curse && !m.bane) headline=Number.isFinite(curse.duration) ? 'Curse duration <strong>'+seconds(curse.duration)+'</strong>' : 'Curse aura';
  else if (m.totalDps>0) headline=`<span>${dpsLabel}</span><strong>${number(m.totalDps)}</strong>`;
  return `<div class="poe-card poe-card-skill skill-summary">
    <div class="poe-hdr poe-hdr-skill">${gemArt(sk.id,sk.color)}<span class="font-arpg">${sk.name}</span><b>Lv.${m.skLvl}</b></div>
    <div class="skill-summary-tags">${skillTagPills(m)}</div>
    ${warning ? `<div class="skill-summary-warning">${warning}</div>` : ''}
    ${headline ? `<div class="skill-summary-main">${headline}</div>` : ''}
    ${damageSplit(m)}
    <div class="skill-summary-use"><span>${cost}</span><span>${timing}</span></div>
    <div class="skill-detail-hint">Hold <kbd>Alt</kbd> for details</div>
  </div>`;
}

function impactStats(m:Metrics) {
  const {sk,projectiles:p}=m;
  if (!sk.proj || m.lob || sk.type==='winter_orb') return null;
  const all = ['ball_lightning','echo_twister','freezing_pulse','frostbolt','soulrend','frost_orb','scourge_arrow'].includes(sk.id);
  const innate = sk.id==='lightning_strike' && p.replacesPierce ? 0 : sk.pierces || 0;
  return {pierce:all ? 'All' : innate+p.extraPierce, chains:all ? 0 : p.extraChains, fork:!all && p.fork};
}

function flight(m:Metrics) {
  const {sk,projectiles:p,projCount}=m;
  const id=sk.id;
  if (id==='rain_of_arrows') return group('Area impacts',row('Additional arrows',projCount));
  if (id==='toxic_rain') return group('Area impacts',row('Spore pods',projCount));
  if (!sk.proj) return '';
  const tornado = id==='tornado_shot';
  const fork = getSupportDefs(m.supps).find(g=>g.fork);
  const pattern = sk.targets ? 'Auto-target' : p.randomDirection ? 'Random' : sk.cannotSplit ? 'Single' : p.nova || p.radial || id==='blink_arrow' ? 'Radial'
    : p.barrage || id==='barrage' ? 'Barrage' : p.volley ? 'Volley' : projCount>1 ? 'Spread' : 'Single';
  let rows = row(sk.targets ? 'Maximum targets' : tornado ? 'Primary arrows' : 'Projectiles',projCount);
  if (sk.targets) rows+=row('Projectiles per target',1);
  if (sk.explosions) rows+=row('Explosions per hit',+sk.explosions.toFixed(2));
  if (m.lob) {
    if (id==='rolling_magma') rows+=row('Bounces',2+p.extraChains);
    if (id==='forbidden_rite') rows+=row('Extra targeted shots','Up to 4');
    return group('Arcing projectiles',rows);
  }
  rows+=row('Pattern',pattern);
  if (m.projectileSpeed) rows+=row('Speed',number(m.projectileSpeed)+' px/s');
  if (tornado) rows+=row('Primary pierce','All')+row('Secondary arrows',3*projCount);
  if (id==='spark') rows+=row('Wall bounces',3)+row('Lifetime',seconds(2*m.castParams.durMult));
  if (id==='echo_twister') rows+=row('Lifetime',seconds(twisterLifetime(m.castParams.durMult)))
    +row('Radius out',m.aoeRadius+' px')+row('Radius on echo',Math.round(m.aoeRadius*ECHO_TWISTER.echoScale)+' px')
    +row('Hit interval',seconds(ECHO_TWISTER.hitInterval)+' per enemy');
  const impact=impactStats(m);
  if (!impact) return group('Projectiles',rows+row('Chaining, pierce & fork','None'));
  const interaction = row('Pierce',impact.pierce)
    +row('Chains',impact.chains)
    +row('Fork',impact.fork ? `${fork?.forkCount??2} shots × ${p.forkDepth} ${p.forkDepth===1?'stage':'stages'}` : 'None')
    +row('Return',p.canReturn ? percent(p.returnDamageMult)+' damage' : 'No')
    +(id==='ice_spear' ? row('Pierce lost at second form',1) : '');
  return group('Projectiles',rows)+group(tornado ? 'Secondary arrow hits' : 'On impact',interaction);
}

function mechanics(m:Metrics) {
  const {sk,brand,totem,projectiles:p,woRates,vortex}=m;
  let html=flight(m);
  if (sk.chains) {
    const chains=sk.chains+p.extraChains;
    html+=group('Chaining',row('Chains',chains)+row('Base + additional',sk.chains+' + '+p.extraChains)
      +row('Maximum targets',chains+1)+row('Per remaining chain','+'+percent(ARC_DAMAGE_PER_CHAIN)+' damage')+row('First hit bonus',percent(ARC_DAMAGE_PER_CHAIN*chains)));
  }
  if (sk.arcaneMightPct) html+=group('Wand attack',row('Required weapon','Wand')
    +row('Spell damage scaling',sk.arcaneMightPct+'%')
    +(sk.manaAsLightPct ? row('Mana as lightning damage',+sk.manaAsLightPct.toFixed(2)+'%')
      : sk.targets ? row('Per power charge','+10% crit chance, +'+(20+sk.quality/2)+'% multiplier') : '')
    +(sk.manaAsPhysPct ? row('Mana as physical damage',+sk.manaAsPhysPct.toFixed(2)+'%') : ''));
  if (brand || sk.id==='brand_recall') {
    let rows=row('Maximum brands',m.maxBrands)+row('Per enemy',m.maxBrandsPerEnemy);
    if (brand) rows+=row('Activations per second',+(1/brand.interval).toFixed(2))+row('Attachment range',Math.round(brand.range)+' px')
      +row('Attached time',seconds(brand.attached))+row('Detached time',seconds(brand.detached));
    if (sk.id==='storm_brand') rows+=row('Initial beams',3)+row('Chains per beam',p.extraChains);
    if (sk.id==='armageddon_brand') rows+=row('Impact delay',seconds(sk.impactDelay))
      +row('Burning ground',seconds(sk.groundDuration))+row('Burning ground damage',sk.groundDmgPct+'% of hit per second');
    if (sk.id==='wintertide_brand') rows+=row('Damage to nearby enemies',sk.areaDotPct+'%')+row('Stages kept on enemy death','50%');
    if (sk.id==='penance_brand') rows+=row('Energy to detonate',20);
    if (sk.maxEnergy) rows+=row('Maximum energy',sk.maxEnergy)+row('Damage at full energy','×'+(1+(sk.maxEnergy-1)*sk.moreDmgPerEnergy/100))
      +row('Energy kept on enemy death','50%')+row('Activation frequency bonuses','50% effect');
    if (sk.id==='arcanist_brand') rows+=row('Trigger order',(state.brandTriggers.arcanist_brand||[]).map(id=>SKILLS[id]?.name).join(' → ')||'No links');
    if (sk.id==='brand_recall') rows+=row('Cost per brand','20%')+row('Attachment range bonus','+'+(25+Math.min(20,(m.skLvl-1)*4))+'%');
    const bonus=brandedTargetMultiplier(sk.id,m.skLvl);
    if (bonus>1) rows+=row('Branded target bonus','+'+percent(bonus-1));
    html+=group('Brand mechanics',rows);
  }
  if (totem) html+=group('Totems',row('Maximum totems',totem.cap)+row('Summoned per cast',totem.count)
    +row('Life',number(totem.hp))+row('Lifetime',seconds(totem.life))+row('Firing interval',seconds(totem.interval))+row('DPS per totem',number(m.singleDps)));
  if (woRates) html+=group('Channel',row('Maximum stages',woRates.maxStages)+row('Base volleys per second',+woRates.base.toFixed(2))+row('Peak volleys per second',+woRates.max.toFixed(2))+row('Expected overlap',m.woOverlap+' bolts'));
  if (vortex) html+=group('Blade Vortex',row('Active blades',vortex.blades+' / '+sk.bv.maxBlades)+row('Radius per blade','+'+percent(RADIUS_PER_BLADE)+' (max '+percent(MAX_BLADE_RADIUS)+')')+row('Blade duration',seconds(vortex.duration))+row('Current hits per second',+vortex.rate.toFixed(2))+row('Peak hits per second',+vortex.maxRate.toFixed(2)));
  if (m.hasCoC) html+=group(m.supps.includes('cwc')?'Cast while Channelling':'Cast on Crit',
    (m.supps.includes('cwc')?'':row('Triggered spell area','+'+SUPPORT_GEMS.coc.triggerAreaPct+'%')+row('Chance to cast twice',SUPPORT_GEMS.coc.triggerRepeatChance+'%'))
    +row('Spell order',m.cocOrder)+row('Cooldown',m.cocIcdMs+' ms')+row('Maximum triggers/s',+m.cocMaxAPS.toFixed(2))
    +row('Estimated triggers/s',+m.cocProcsPerSec.toFixed(1))+row('Estimated DPS',number(m.cocEstDps)));
  if (m.medium) html+=group('Activation medium',row('DPS estimate',m.medium.mediumId==='still_attack'?'While stationary':'Triggered')
    +(m.medium.mediumId==='rhythm'?row('Movement bonus','Excluded'):''));
  return html;
}

export function skillDetails(m:Metrics,header:string,label:string,breakdown:string,supports:string,sockets:number) {
  const {sk,castParams:c}=m;
  const utility=sk.id==='brand_recall'||sk.id==='arcanist_brand'||sk.tags.includes('Curse');
  const periodic=sk.doesNotHit||['wintertide_brand','righteous_fire','flame_wall'].includes(sk.id);
  const damage=utility ? '' : group('Damage',
    row(label,number(m.totalDps))+
    (!periodic ? row('Hit range',number(m.dmgMin)+' – '+number(m.dmgMax))+row('Effective average hit',number(m.avgHit))
      +row('Critical chance',+m.critChance.toFixed(2)+'%')+row('Critical multiplier',m.critMulti+'%') : '')
    +(m.dotDps ? row('Damage over time',number(m.dotDps)+'/s') : '')
    +(sk.addedDmgEff ? row('Added damage effectiveness',percent(sk.addedDmgEff)) : ''));
  const timing=group('Skill use',row(m.costResource+' cost',m.manaCost)+row(m.timingLabel,seconds(m.effectiveCd))
    +(m.effectiveCd>0 && !m.curseInfo ? row('Uses per second',+(1/m.effectiveCd).toFixed(2)) : '')
    +(m.additionalStrikes ? row('Additional strike targets',m.additionalStrikes) : '')
    +(c.repeatCount ? row('Repeats',c.repeatCount)+row('Time per step',seconds(m.stepTime)) : '')
    +(m.maxCharges>1 ? row('Charges',m.maxCharges) : '')
    +(sk.id==='flame_dash' ? row('Cast time',seconds(m.stepTime)) : '')
    +(sk.type.startsWith('dash_') ? row('Movement cooldown','Shared') : '')
    +(sk.stages&&!m.woRates ? row('Maximum stages',sk.stages) : '')
    +(m.aoeRadius ? row('Area radius',m.aoeRadius+' px') : '')
    +(sk.tags.includes('AoE') ? row('Area radius multiplier',percent(c.aoeMult)) : '')
    +(sk.tags.includes('Duration') ? row('Duration multiplier',percent(c.durMult)) : ''));
  return `<div class="poe-card poe-card-skill skill-details" data-skill="${sk.id}">${header}
    <div class="skill-details-body">
      <p>${sk.desc}</p>
      <div class="skill-detail-columns"><div>${mechanics(m)}${timing}</div><div>${damage}${breakdown}
        ${m.combos.length ? '<h4>Interactions</h4>'+m.combos.map(text=>'<p>'+text+'</p>').join('') : ''}
      </div></div>
      ${supports ? '<h4>Linked supports · '+(m.supps.length+Number(!!m.medium))+'/'+sockets+'</h4><div class="skill-detail-links">'+supports+'</div>' : ''}
    </div>
    <div class="skill-detail-hint">Scroll for details · Release <kbd>Alt</kbd> to collapse</div>
  </div>`;
}

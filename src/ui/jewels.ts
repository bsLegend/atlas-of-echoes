import type { Item } from '../types';
import { clusterStats, socketCount, themes, uniqueJewels } from '../data/jewels';
import { auraModText } from '../data/watchersEye';
import { fmtStats, PASSIVE_NODES } from '../data/passiveTree';
import { STAT_META } from '../data/statsMeta';

function modifier(it:Item, key:string, value:string) {
  if (it.fx==='ringOfBlades' && key==='physDmgPct') return `${value}% increased Global Physical Damage`;
  const notable = themes[it.cluster?.theme]?.notables[key];
  if (notable) return `<b class="text-amber-200">${key}</b> · ${fmtStats(notable.stats)}`;
  if (key==='effect') return `+${value}% effect of small passives`;
  if (key.endsWith('AsChaos')) return `Gain ${value}% of ${key==='fireAsChaos'?'fire':key==='coldAsChaos'?'cold':'lightning'} damage as extra chaos damage`;
  const meta = STAT_META[key];
  return `+${value}${meta?.unit || ''} ${meta?.label || key}`;
}

export function boneText(mod, ranges=false) {
  return [mod,mod.bonus].filter(Boolean).map(part=>{
    const meta = STAT_META[part.stat === 'hybridPhys' ? 'localPhys' : part.stat];
    const range = ranges && part.min!==part.max ? ` (${part.min}–${part.max})` : '';
    return `+${part.val}${meta?.unit || ''}${range} ${meta?.label || part.stat}`;
  }).join(' · ');
}

export function jewelModifier(it:Item, m, ranges:boolean) {
  if (m.desecrated) return boneText(m,ranges);
  const value = m.val+(ranges && m.min!==m.max ? ' ('+m.min+'–'+m.max+')':'');
  const small = it.cluster && !themes[it.cluster.theme]?.notables[m.stat];
  return (small?'Small · ':'')+modifier(it,m.stat,value);
}

export function jewelDetails(it:Item, ranges=false, groupedAffixes?:string) {
  const lines:string[] = [];
  if (it.bricked) lines.push('<b class="text-rose-400">Unusable</b>');
  if (it.corrupted) lines.push('<b class="text-rose-400">Corrupted</b>');
  if (it.mirrored) lines.push('Mirrored');
  if (groupedAffixes === undefined) {
    for (const m of it.implicits) lines.push('Implicit · '+modifier(it,m.stat,String(m.val)));
  }
  const def = uniqueJewels[it.fx];
  if (def) {
    if (def.stats) lines.push(fmtStats(it.stats));
    for (const [key,[min,max]] of Object.entries(def.ranges || {})) {
      lines.push(modifier(it,key,it.stats[key]+(ranges?' ('+min+'–'+max+')':'')));
    }
    for (const m of it.auraMods || []) lines.push(auraModText(m,ranges));
    let text = def.text;
    if (it.fx==='impossibleEscape') {
      const keystone = PASSIVE_NODES[it.escapeKeystone]?.name || 'a random Keystone';
      text = text.replace('a random Keystone', `<strong class="text-amber-300">${keystone}</strong>`);
      lines.push(
        'Requires a connected non-cluster socket. Excludes the Keystone and jewel sockets. Cannot extend paths.',
        'Refund or connect remote passives before removal. Cannot be Divined.');
    } else if (def.bossOnly) lines.push('<span class="text-violet-200">Dropped only by the Cosmic Being in the Deep Echoes.</span>');
    lines.push(text, it.fx.startsWith('spectrum')?'Limit 3 Grand Spectrums':'Limit 1');
  }
  if (it.codexVoices) lines.push('Simulacrum bosses only · Three sockets', 'Rolls 1, 3, 5 or 7 small passives that grant nothing.');
  else if (it.cluster) {
    const theme = themes[it.cluster.theme];
    if (theme) lines.push(`Cluster Type · <b class="text-violet-200">${theme.label}</b>`);
    const slots = socketCount(it);
    lines.push(`<b class="text-violet-200">${it.cluster.count} passives · ${slots} socket${slots===1?'':'s'}</b>`);
    if (!ranges && groupedAffixes === undefined) {
      const {small,notables} = clusterStats(it);
      const count = it.cluster.count-slots-notables.length;
      lines.push(`${count} small · ${fmtStats(small)||'Grant nothing'}`);
    }
  }
  if (groupedAffixes !== undefined) return lines.join('<br>') + groupedAffixes;
  if (it.desecratedPending) lines.push('<span class="text-emerald-300">Unrevealed · Choose at the Well of Souls</span>');
  for (const m of it.mods) {
    if (m.desecrated) {
      lines.push(`<span class="text-emerald-300">${m.fractured?'◆ Fractured · ':''}Desecrated · ${boneText(m,ranges)}</span>`);
      continue;
    }
    if (it.cluster && !ranges && !themes[it.cluster.theme]?.notables[m.stat]) continue;
    lines.push((m.fractured?'◆ Fractured · ':'')+jewelModifier(it,m,ranges));
  }
  return lines.join('<br>');
}

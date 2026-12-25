import { attackCycle } from './attackCycle';
import { destinyFloor } from './destinyFloor';
import { drawArcana } from './arcana';
import { hiddenTarot } from '../engine/leagues/arcana';
import { keyHints } from '../ui/keyHints';
import { gearAction } from '../data/lootFilter';
import { bowShot, fractures, paintArrow, paintMote, twisterColor, twisterEchoes } from './combatArt';
import { paintGate } from './waygate';
import { floorPlan, planArea, sanctuarySky, skyCrop } from './sanctuary';
import { CURSE_DEFS } from '../data/curses';
import { graphics } from './astral/quality';
import { drawBladeVortex } from './bladeVortex';
import { fuseStacks } from '../engine/activeSkills';
import { wispOffset } from '../engine/sacredWisps';
import { drawBrandsTotems } from './brandsTotems';
import { dualWields } from './heroPose';
import { drawEventProp, drawEventBadge, eventColor } from './eventArt';
import { fissureSegments } from './abyssFissure';
import { escortTilt } from './leagueSpirits';
import { drawLeagueBadge, drawLeagueProp, leagueSizes, type LeagueArt } from './leagueArt';
import { deliriousPct } from '../engine/leagues/delirium';
import { LABEL_HEIGHT, lootLabels, lootTierTag } from './lootLabels';
import { CLASSES } from '../data/classes';

import { CHUNK_PX, CHUNK_TILES } from '../data/constants';

import { CURRENCIES } from '../data/currencies';

import { ABYSS_CHEST_TYPES, AFTERLIGHT_COFFIN_TYPES, EXPEDITION_CHEST_TIERS, LEGION_REWARDS, OUTLAW_CHEST_TYPES, OVERREALM_MARKERS } from '../data/leagues';

import { SHRINES, SHRINE_AURA_RADIUS, STRONGBOX_RARITY_META, STRONGBOX_TYPES } from '../data/mapEvents';

import { AURAS } from '../data/skills';

import { uniqueDropStyle } from './uniqueStyle';

import { ascCombat } from '../engine/ascendancyEffects';
import { passesLootFilter } from '../engine/loot';
import { nearestPickup } from '../engine/pickup';

import { canvas, ctx, worldToScreen } from './canvas';

import { getOrBakeChunk } from './chunks';

import { Engine3D } from './engine3d';

import { renderMinimap, renderTabOverlay } from './minimap';

import { SpriteBank } from './sprites';

import { dropTier, LOOT_TIERS } from '../data/lootTiers';

import { renderStats } from './renderStats';

import { runtime, state } from '../state/store';

import { updateDummyDpsPopup, updateTargetBar } from '../ui/hud';
import { monsterLook, monsterScale, variation } from '../data/monsterLooks';
import { drawPinnacleArena } from './pinnacleArena';
import { drawCampaign } from './crucible';
import type { Enemy } from '../types';



function drawCrawler(projected:boolean) {
  const c = runtime.crawler;
  if (!c) return;
  const pos = projected ? worldToScreen(c.x,c.y,10) : c;
  ctx.save();
  ctx.translate(pos.x,pos.y);
  ctx.rotate(c.angle);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#65d996';
  ctx.fillStyle = '#102923';
  for (const side of [-1,1]) {
    for (const x of [-6,0,6]) {
      ctx.beginPath();
      ctx.moveTo(x,0);
      ctx.lineTo(x-3,side*9);
      ctx.lineTo(x+2,side*13);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(-8,0);
  ctx.quadraticCurveTo(-26,-6,-15,-15);
  ctx.stroke();
  for (const x of [-15,-7,0,7]) {
    ctx.beginPath();
    ctx.arc(x,x===-15?-15:0,x===-15?3:5,0,2*Math.PI);
    ctx.fillStyle = x===-15 || x===7 ? '#bafa77' : '#102923';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSacredWisps(own: number) {
  const p = runtime.player;
  if (!own || !p.sacredWisps?.length) return;
  ctx.save();
  for (const w of p.sacredWisps) {
    const fade = own*Math.min(1,w.life*2);
    for (let i=8;i>=0;i--) {
      const at = wispOffset({id:w.id,orbitAng:w.orbitAng-i*.1}), k = 1-i/9;
      ctx.globalAlpha = fade*(i ? .4*k : 1);
      paintMote(ctx,p.x+at.x,p.y-10+at.y,2+3*k,i%3 ? '#8ee6ff' : i ? '#ffe3a1' : '#dff8ff');
    }
  }
  ctx.restore();
}

function drawAscendancyActors(projected: boolean) {
  if (!state?.ascendancyId) return;
  const a = ascCombat();
  ctx.save();
  function draw(at: { x:number, y:number }, color: string, icon = '') {
    const pos = projected ? worldToScreen(at.x,at.y,24) : at;
    const y = pos.y + 3*Math.sin(a.time*4 + at.x);
    const r = icon ? 15 : 9;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = icon ? '#101627e6' : color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pos.x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = icon ? color : '#ffffff';
    ctx.font = 'bold 18px AtlasSigils, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon || '✦',pos.x,y);
  }
  for (const o of a.orbs) draw(o,o.color);
  for (const s of a.spirits) {
    draw(s,'#6ee7b7','\uE101');
  }
  if (a.mirage) draw(a.mirage,'#fde68a','◎');
  if (a.clone) draw(a.clone,'#fa799f','\uE101');
  ctx.restore();
}

function exileLabel(e, x:number, y:number) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px AtlasSigils, Inter, sans-serif';
  ctx.strokeStyle = '#230512';
  ctx.lineWidth = 3;
  ctx.fillStyle = e.rogueExile.isPossessed ? '#86efac' : '#fde68a';
  ctx.strokeText(e.name,x,y);
  ctx.fillText(e.name,x,y);
  ctx.restore();
}

function drawAilments(e, x:number, y:number) {
  if (e.curses?.length) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px AtlasSigils, "Segoe UI Symbol", sans-serif';
    e.curses.forEach((curse,i)=>{
      const d = CURSE_DEFS[curse.id];
      const cx = x + (i-(e.curses.length-1)/2)*20;
      ctx.fillStyle = '#07051c';
      ctx.strokeStyle = e.hexproof && curse.kind==='hex' && !curse.bypassHexproof ? '#64748b' : d.color;
      ctx.lineWidth = curse.kind==='mark' ? 2 : 1;
      ctx.beginPath(); ctx.arc(cx,y,9,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(d.icon,cx,y);
    });
    ctx.restore();
    y -= 19;
  }
  const a = e.ailments;
  if (!a?.instances.length) return;
  const detail = e.isBoss || e.isLeagueBoss || e.rogueExile;
  const effect = (value:number) => detail ? Math.round(value*100)+'%' : '';
  const badges = [
    a.isIgnited && '\u{1F525}',
    a.bleedStacks && '\u{1FA78}'+a.bleedStacks,
    a.poisonStacks && '\u2620\uFE0F'+a.poisonStacks,
    a.chillEffect && '\u2744\uFE0F'+effect(a.chillEffect),
    a.isFrozen && '\u{1F9CA}',
    a.shockEffect && '\u26A1'+effect(a.shockEffect),
    a.scorchEffect && '\u2600\uFE0F'+effect(a.scorchEffect),
    a.brittleEffect && '\u{1F48E}'+effect(a.brittleEffect),
    a.sapEffect && '\u{1F300}'+effect(a.sapEffect)
  ].filter(Boolean);
  ctx.save();
  ctx.font = 'bold 11px AtlasSigils, Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i=0; i<badges.length; i+=5) {
    const row = badges.slice(i,i+5).join(' ');
    const width = Math.ceil(ctx.measureText(row).width)+6;
    ctx.fillStyle = 'rgba(4,7,20,0.87)';
    ctx.fillRect(x-width/2,y-8,width,16);
    ctx.fillStyle = '#fff4d8';
    ctx.fillText(row,x,y);
    y -= 17;
  }
  ctx.restore();
}

const labelHeights: Record<LeagueArt, number> = {
  breach: .96, abyss: .81, ritual: 1.03, legion: .98, afterlight: 1.01,
  mirage:1.04, djinn:1, overrealm: 1.12, expedition: .93, delirium: .93, outlaw: .93
};

/** Names the way home and the reward chest of a star. */
function drawExitLabels(solid: boolean) {
  const label = (at: { x: number; y: number }, high: number, flat: number, text: string, color: string) => {
    const s = solid ? worldToScreen(at.x, at.y, high) : { x: at.x, y: at.y - flat };
    drawWorldLabel(s.x, s.y, text, color);
  };
  if (runtime.mode !== 'map') return;
  if (runtime.portalPos && !runtime.inOutlawVault) label(runtime.portalPos, 146, 116, '\uE10A Return to Hideout (Click / [F])', '#7dd3fc');
  const chest = runtime.campaign?.chest;
  if (chest && !chest.opened && runtime.props.includes(chest)) label(chest, 104, 46, 'Star Rewards (Click / [F])', '#fde047');
}

function drawMirageMarker() {
  const marker = runtime.mirage || runtime.leagues.mirage;
  if (!marker) return;
  const { x, y } = marker;
  const id = runtime.mirage?.guards.size ? 'djinn' : 'mirage';
  const label = id === 'djinn' ? 'Bound Djinn' : runtime.mirage ? 'Return to map [F]' : 'Mirage [F]';
  if (!Engine3D.active) drawLeagueProp(ctx,id,x,y);
  const pos = Engine3D.active ? propLabel(id,x,y) : {x,y:y-119};
  drawWorldLabel(pos.x,pos.y,label,'#fde7c3',id);
}

// Approximate the projected silhouette including the depth of each model.
const handLabel = br => br.emerald ? 'Giant Breach Hand [F]' : 'Breach Hand (Touch)';
const legionLabel = lg => runtime.deepEcho
  ? lg.state === 'dormant' ? 'Giant Legion Pylon (Click / [F])' : `Frozen Exiles: ${runtime.deepEcho.stasisExiles.filter(s => s.inStasis).length}`
  : lg.state === 'dormant' ? 'Timeless Monolith (Touch / [F])' : `BREAKOUT ${Math.max(0, Math.ceil(lg.timer))}s (${lg.brokenCount}/${lg.totalSpawned})`;
/** Seconds until a frozen exile frees itself, as a draining bar that turns red near the end. */
function breakoutBar(e, x, y) {
  const { breakRemaining, breakDelay } = e.stasis, k = breakRemaining / breakDelay;
  ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(x - 22, y - 1, 44, 6);
  ctx.fillStyle = breakRemaining < 4 ? '#ef4444' : '#fbbf24'; ctx.fillRect(x - 21, y, 42 * k, 4);
}
const ritualLabel = rt => runtime.deepEcho
  ? `Cars Open ${runtime.deepEcho.carsArmedThisRitual} / ${runtime.deepEcho.carsTotalThisRitual}` : `Wave ${rt.wave}/${rt.maxWaves}`;

function propLabel(id: LeagueArt, x: number, y: number, height = labelHeights[id]) {
  const size = leagueSizes[id];
  const cam = Engine3D.cam;
  const point = Engine3D._tmpVec.set(x, 3, y).applyMatrix4(cam.matrixWorldInverse);
  point.y += size * height;
  point.applyMatrix4(cam.projectionMatrix);
  return { x: (point.x + 1) * canvas.width / 2, y: (1 - point.y) * canvas.height / 2 - 6 };
}

function drawMist() {
  const d=runtime.leagues?.delirium;
  if (!d || d.state==='done') return;
  const w=canvas.width,h=canvas.height,t=runtime.animTime;
  ctx.save();
  if (deliriousPct(runtime.player)) {
    const veil=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)/2);
    veil.addColorStop(0,'rgba(148,163,184,0.03)');
    veil.addColorStop(1,'rgba(148,163,184,0.22)');
    ctx.fillStyle=veil;
    ctx.fillRect(0,0,w,h);
    const plume=ctx.createRadialGradient(0,0,0,0,0,1);
    plume.addColorStop(0,'rgba(226,232,240,0.10)');
    plume.addColorStop(1,'rgba(148,163,184,0)');
    ctx.fillStyle=plume;
    for (let i=0;i<9;i++) {
      ctx.save();
      ctx.translate((t*(16+i)+i*457)%(w+600)-300,h*(0.1+i/10)+32*Math.sin(i+t*0.4));
      ctx.rotate(0.13*Math.cos(i+t*0.2));
      ctx.scale(320,48);
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
  }
  ctx.shadowBlur=10;
  ctx.shadowColor='#c084fc';
  ctx.strokeStyle='#e2e8f0';
  ctx.lineWidth=2;
  if (d.state==='active' && d.mode==='mirror') {
    for (const r of [d.innerR,d.outerR]) {
      if (!r || Math.abs(Math.hypot(runtime.player.x-d.x,runtime.player.y-d.y)-r)>Math.hypot(w,h)*2) continue;
      ctx.beginPath();
      for (let i=0;i<=200;i++) {
        const a=i*Math.PI/100;
        const pos=worldToScreen(d.x+r*Math.cos(a),d.y+r*Math.sin(a),3);
        ctx.lineTo(pos.x,pos.y);
      }
      ctx.stroke();
    }
  } else if (d.state==='dormant' || (d.mode==='arena' && !runtime.simulacrumState.fighting)) {
    const pos = worldToScreen(d.x, d.y);
    if (!Engine3D.active) drawLeagueProp(ctx, 'delirium', pos.x, pos.y, leagueSizes.delirium * runtime.cam.zoom);
    const label = Engine3D.active ? propLabel('delirium', d.x, d.y) : worldToScreen(d.x, d.y, 84);
    const arena = d.mode === 'arena';
    const prompt = runtime.simulacrumState?.wave === 15 ? 'Simulacrum complete [T]' : 'Simulacrum Beacon [F]';
    drawWorldLabel(label.x, label.y, arena ? prompt : 'Mirror of Delirium', '#e2e8f0', 'delirium');
  }
  ctx.restore();
}

let lastHeroWalk = 0, lastHeroT = 0;
const swings = attackCycle();

function strokeBoundary() {
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.shadowColor = String(ctx.strokeStyle);
  ctx.shadowBlur = 6;
  ctx.stroke();
  ctx.restore();
}

export function render() {
  const cw = canvas.width, ch = canvas.height, t = runtime.animTime;
  lootLabels.reset(cw, ch);
  // Compare visible enemy centers in pixels using this frame's camera.
  runtime.targetEnemy = null;
  let nearestSq = Infinity;
  function considerTarget(e: Enemy, height = 0) {
    if (e.dead || e.hp <= 0) return;
    if (!e.isBoss && !e.isLeagueBoss && e.rarity !== 'rare') return;
    const { x, y } = worldToScreen(e.x, e.y, height);
    if (x < 0 || x >= cw || y < 0 || y >= ch) return;
    const dx = x - runtime.mouse.x, dy = y - runtime.mouse.y;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq < nearestSq) {
      nearestSq = distanceSq;
      runtime.targetEnemy = e;
    }
  }

  if (typeof Engine3D !== 'undefined' && Engine3D.active) {
    Engine3D.syncAndRender(t);
    ctx.clearRect(0, 0, cw, ch);
    drawBrandsTotems(ctx,worldToScreen);
    ctx.textAlign = 'center';
    if (runtime.mode === 'map' && runtime.leagues) {
      drawArcana(true);
      drawMirageMarker();
      for (const { x, y, kind } of runtime.leagues.overrealm || []) {
        const s = kind === 'clock' ? worldToScreen(x, y, 88) : propLabel('overrealm', x, y);
        const marker = OVERREALM_MARKERS[kind];
        drawWorldLabel(s.x, s.y, marker.label, marker.color, kind === 'clock' ? undefined : 'overrealm');
      }
      runtime.leagues.breaches.forEach(br => {
        if (br.state === 'closed') { const s = propLabel('breach', br.x, br.y); drawWorldLabel(s.x, s.y - (br.emerald ? 60 : 0), handLabel(br), br.emerald ? '#6ee7b7' : '#e879f9', 'breach'); }
      });
      runtime.leagues.abysses.forEach(ab => {
        if (ab.state === 'dormant') { const s = propLabel('abyss', ab.headX, ab.headY); drawWorldLabel(s.x, s.y, 'Abyssal Crack (Approach)', '#4ade80', 'abyss'); }
        if (ab.depthsPortal && !ab.depthsPortal.entered && !ab.depthsPortal.locked) { const s = worldToScreen(ab.depthsPortal.x, ab.depthsPortal.y, 146); drawWorldLabel(s.x, s.y, '\uE10A ABYSSAL DEPTHS ([F])', '#34d399'); }
        if (ab.trove && !ab.trove.opened) {
          const cm = (ab.trove.chestType && ABYSS_CHEST_TYPES[ab.trove.chestType]) || ABYSS_CHEST_TYPES.trove;
          const s = worldToScreen(ab.trove.x, ab.trove.y, 80); drawWorldLabel(s.x, s.y, `${cm.icon} ${cm.name} (Click)`, cm.color);
        }
      });
      runtime.leagues.rituals.forEach(rt => {
        const s = propLabel('ritual', rt.x, rt.y);
        if (rt.state === 'guarded') drawWorldLabel(s.x, s.y, 'Ritual Altar (Clear Guards)', '#fda4af', 'ritual');
        else if (rt.state === 'ready') drawWorldLabel(s.x, s.y, 'Ritual Ready (Click / [F])', '#fb7185', 'ritual');
        else if (rt.state === 'active') drawWorldLabel(s.x, s.y, ritualLabel(rt), '#f43f5e', 'ritual');
        else if (rt.state === 'done') drawWorldLabel(s.x, s.y, 'Ritual Store (Click / [G])', '#fda4af', 'ritual');
      });
      (runtime.leagues.legions || []).forEach(lg => {
        if (lg.state === 'dormant') {
          const s = propLabel('legion', lg.x, lg.y);
          drawWorldLabel(s.x, s.y, legionLabel(lg), '#fbbf24', 'legion');
        } else if (lg.state === 'stasis') {
          const s = propLabel('legion', lg.x, lg.y);
          drawWorldLabel(s.x, s.y, legionLabel(lg), '#fde047', 'legion');
        }
        (lg.hoards || []).forEach(h => {
          if (h.opened) return;
          const rw = LEGION_REWARDS[h.rewardType] || LEGION_REWARDS.currency;
          const s = worldToScreen(h.x, h.y, 77);
          drawWorldLabel(s.x, s.y, `${rw.icon} War Hoard (${rw.label})`, rw.color);
        });
      });
      (runtime.leagues.expeditions || []).forEach(ex => {
        if (Math.hypot(ex.x - runtime.player.x, ex.y - runtime.player.y) > 950) return;
        if (ex.state === 'dormant') {
          const s = propLabel('expedition', ex.x, ex.y);
          drawWorldLabel(s.x, s.y, `Expedition Detonator (Click / [F])`, '#38bdf8', 'expedition');
        }
        (ex.remnants || []).forEach(rm => {
          if (rm.detonated) return;
          const s = worldToScreen(rm.x, rm.y, 58);
          drawWorldLabel(s.x, s.y, `\uE130 ${rm.reward.short} | ${rm.danger.short}${runtime.deepEcho ? ' [F]' : ''}`, rm.danger.color);
        });
        (ex.chests || []).forEach(ch => {
          if (!ch.unearthed || ch.opened) return;
          const cm = EXPEDITION_CHEST_TIERS[ch.tier] || EXPEDITION_CHEST_TIERS.normal;
          const s = worldToScreen(ch.x, ch.y, 64);
          drawWorldLabel(s.x, s.y, `${cm.icon} ${cm.name} (Click / [F])`, cm.color);
        });
      });
      (runtime.leagues.afterlights || []).forEach(al => {
        if (Math.hypot((al.curX ?? al.x) - runtime.player.x, (al.curY ?? al.y) - runtime.player.y) > 950) return;
        const cm = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
        if (al.state === 'dormant') {
          const s = propLabel('afterlight', al.x, al.y);
          drawWorldLabel(s.x, s.y, al.cargo ? 'Cargo Train · Pull the Lever [F]' : `Afterlight Vigil (${cm.name}) [F]`, al.cargo ? '#fde68a' : '#5eead4', 'afterlight');
        } else if (al.state === 'escort' || al.state === 'finale') {
          const s = propLabel('afterlight', al.curX, al.curY, labelHeights.afterlight - .23 * escortTilt(al));
          drawWorldLabel(s.x, s.y, `${al.cargo ? 'Cargo Train' : cm.name} (${Math.round((al.progress||0)*100)}%)`, al.cargo ? '#fde68a' : cm.color, 'afterlight');
        } else if (al.reliquary && !al.reliquary.opened) {
          const s = propLabel('afterlight', al.reliquary.x, al.reliquary.y, .76);
          drawWorldLabel(s.x, s.y, `${cm.icon} Afterlight Reliquary [F]`, cm.color);
        }
      });
      (runtime.leagues.outlaws || []).forEach(cv => {
        if (Math.hypot((cv.curX ?? cv.x) - runtime.player.x, (cv.curY ?? cv.y) - runtime.player.y) > 950) return;
        if (cv.state === 'dormant') {
          const s = propLabel('outlaw', cv.x, cv.y);
          const isBounty = !!cv.isBounty;
          drawWorldLabel(s.x, s.y, cv.echoCar ? 'Armored Car' : isBounty ? '\uE108 Rare Bounty Convoy [F]' : 'Outlaw Convoy [F]', isBounty ? '#fde047' : '#fbbf24', 'outlaw');
        } else if (cv.state === 'escort' || cv.state === 'finale') {
          const s = propLabel('outlaw', cv.x, cv.y);
          const statusTag = (cv.state === 'escort' && cv.inZone === false)
            ? ' • HOLD'
            : (cv.state === 'escort' && cv.overdriveMode === 'throttle')
              ? ' • \uE107 FULL THROTTLE'
              : (cv.state === 'escort' && cv.overdriveMode === 'overdrive')
                ? ' • \uE102 OVERDRIVE'
                : '';
          const label = cv.isBounty ? 'Outlaw Bounty' : 'Outlaw Ambush';
          drawWorldLabel(s.x, s.y, cv.label || `${label} (${Math.round((cv.progress||0)*100)}%${statusTag})`, cv.isBounty ? '#fde047' : '#fbbf24', 'outlaw');
        }
        (cv.chests || []).forEach(ch => {
          if (ch.opened) return;
          const cm = OUTLAW_CHEST_TYPES[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
          const s = worldToScreen(ch.x, ch.y, 64);
          drawWorldLabel(s.x, s.y, `${cm.icon} ${cm.name} [F]`, cm.color);
        });
      });
    } else if (runtime.mode === 'hideout') {
      runtime.props.forEach(pr => {
        if (!pr.label) return;
        const s = worldToScreen(pr.x, pr.y, pr.type === 'map_device' ? 106 : pr.type === 'vendor' ? 100 : pr.type === 'navali' ? -35 : pr.type === 'stash' ? 62 : 84);
        drawWorldLabel(s.x, s.y, pr.label, '#f3d299');
      });
    }
    if (runtime.mode === 'map') {
      drawExitLabels(true);
      (runtime.shrines || []).forEach(sh => {
        if (sh.claimed || Math.hypot(sh.x - runtime.player.x, sh.y - runtime.player.y) > 950) return;
        const sDef = SHRINES[sh.shrineId];
        const s = worldToScreen(sh.x, sh.y, 119);
        drawWorldLabel(s.x, s.y, `${sDef?.name || 'Shrine'} [E]`, eventColor(sh.shrineId), sh.shrineId);
      });
      (runtime.strongboxes || []).forEach(box => {
        if (box.state === 'opened' || Math.hypot(box.x - runtime.player.x, box.y - runtime.player.y) > 950) return;
        const tDef = STRONGBOX_TYPES[box.boxType];
        const rMeta = STRONGBOX_RARITY_META[box.rarity];
        const s = worldToScreen(box.x, box.y, 98);
        if (box.state === 'ambush') {
          drawWorldLabel(s.x, s.y, `\uE103 Guards Remaining: ${box.guardsRemaining ?? 0}`, '#ef4444');
        } else {
          drawWorldLabel(s.x, s.y, `${tDef?.name || 'Strongbox'}${box.corrupted ? ' [Corrupted]' : ''} [E]`, rMeta?.color || '#e2e8f0', box.boxType);
        }
      });
    }
    if (runtime.inAbyssDepths && runtime.depthsState) {
      [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
        const s = worldToScreen(pt.x, pt.y, 146);
        drawWorldLabel(s.x, s.y, '\uE10A Return to Map ([F] / [T])', '#38bdf8');
      });
      runtime.props.forEach(pr => {
        if (pr.type === 'abyss_chest' && !pr.opened) {
          const cm = (pr.chestType && ABYSS_CHEST_TYPES[pr.chestType]) || ABYSS_CHEST_TYPES.trove;
          const s = worldToScreen(pr.x, pr.y, 62);
          drawWorldLabel(s.x, s.y, `${cm.icon} ${cm.name} (Click)`, cm.color);
        }
      });
    } else if (runtime.bossRealm) {
      const rCol = runtime.bossRealm.color || '#c084fc';
      [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
        const s = worldToScreen(pt.x, pt.y, 146);
        drawWorldLabel(s.x, s.y, '\uE10A Return to Hideout ([F] / [T])', rCol);
      });
      runtime.props.forEach(pr => {
        if (pr.type === 'realm_chest' && !pr.opened) {
          const isBreach = pr.realmId === 'breach';
          const s = worldToScreen(pr.x, pr.y, isBreach ? 56 : 62);
          drawWorldLabel(s.x, s.y, isBreach ? '\uE13B Clasped Hand Hoard (Click)' : '\uE101 Eternal War Hoard (Click)', isBreach ? '#c084fc' : '#f59e0b');
        }
      });
    }
    if (runtime.inOutlawVault && runtime.outlawVaultState) {
      [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
        const s = worldToScreen(pt.x, pt.y, 146);
        drawWorldLabel(s.x, s.y, '\uE110 Exit Central Vault ([F] / [T])', '#fbbf24');
      });
      runtime.props.forEach(pr => {
        if (pr.type === 'vault_chest' && !pr.opened) {
          const cm = OUTLAW_CHEST_TYPES[pr.chestType] || OUTLAW_CHEST_TYPES.bounty_gold;
          const s = worldToScreen(pr.x, pr.y, 62);
          drawWorldLabel(s.x, s.y, `${cm.icon} ${cm.name} [F]`, cm.color);
        }
      });
    }
    const overlayCull = Math.max(950, Math.round(980 / (runtime.cam.zoom || 1)));
    Engine3D.visibleEnemies.forEach(e => {
      considerTarget(e, e.r);
      const top = e.isLegionHoard ? 40 : (e.isRealmBoss ? 61 : 49) * monsterScale(e)
        * (e.shrineBuffId === 'shrine_massive' ? 1.2 : 1) * (1 + .3*(e.rogueExile?.giantStage || 0));
      if (e.campaignTarget) {
        const pos = worldToScreen(e.x,e.y,top+26);
        drawWorldLabel(pos.x,pos.y,`◆ ${e.name}`,'#fde047');
      }
      if (runtime.mirage?.guards.has(e)) {
        const pos = worldToScreen(e.x,e.y,top+12);
        drawWorldLabel(pos.x,pos.y,'◆','#67e8f9');
      }
      if (e.overrealmRole === 'hunter' || e.overrealmRole === 'keeper') {
        const s = worldToScreen(e.x, e.y, top+24);
        drawWorldLabel(s.x, s.y, `◆ ${e.name}`, '#f472b6');
      }
      if (e.mods && e.mods.length) {
        const gs = worldToScreen(e.x, e.y, 2);
        const z = runtime.cam.zoom || 1;
        if (e.mods.some(m=>m.id==='siphoner')) {
          ctx.save(); ctx.strokeStyle = 'rgba(96,165,250,0.58)'; ctx.lineWidth = 2.2; ctx.setLineDash([10, 6]);
          ctx.beginPath(); ctx.ellipse(gs.x, gs.y, 130*z, 130*0.56*z, 0, 0, Math.PI*2); ctx.stroke(); ctx.restore();
        }
        if (e.mods.some(m=>m.id==='echoist')) {
          ctx.save(); ctx.strokeStyle = 'rgba(167,139,250,0.58)'; ctx.lineWidth = 2.0; ctx.setLineDash([8, 5]);
          ctx.beginPath(); ctx.ellipse(gs.x, gs.y, (e.r+16)*z, (e.r+16)*0.56*z, 0, 0, Math.PI*2); ctx.stroke(); ctx.restore();
        }
        if (e.mods.some(m=>m.id==='consecrator')) {
          ctx.save(); ctx.strokeStyle = 'rgba(254,240,138,0.52)'; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.ellipse(gs.x, gs.y, 105*z, 105*0.56*z, 0, 0, Math.PI*2); ctx.stroke(); ctx.restore();
        }
      }
      if (e.rewardType && (e.isLegionSergeant || e.isLegionGeneral || e.isLegionHoard)) {
        const rw = LEGION_REWARDS[e.rewardType] || LEGION_REWARDS.currency;
        const rs = worldToScreen(e.x, e.y, top+18);
        ctx.font = 'bold 16px AtlasSigils, Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#000'; ctx.fillText(rw.icon, rs.x + 1, rs.y + 1);
        ctx.fillStyle = rw.color; ctx.fillText(rw.icon, rs.x, rs.y);
      }
      if (e.shrineBuffId && SHRINES[e.shrineBuffId]) {
      ctx.save();
      ctx.strokeStyle = SHRINES[e.shrineBuffId].color + 'aa';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (e.inStasis) {
        const ss = worldToScreen(e.x, e.y, top);
        const bw = 34;
        ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(ss.x - bw/2 - 1, ss.y - 1, bw + 2, 6);
        ctx.fillStyle = e.brokenOut ? '#fbbf24' : '#a855f7';
        const left = Math.max(0, (e.stasisHp || 0) / Math.max(1, e.maxStasisHp || 1));
        ctx.fillRect(ss.x - bw/2, ss.y, bw * (e.brokenOut ? 1 : e.stasis ? left : 1 - left), 4);
        if (e.stasis) breakoutBar(e, ss.x, ss.y - 9);
      } else if (e.curses?.length || e.ailments?.instances.length || e.rogueExile || e.hp < e.maxHp || e.rarity === 'rare' || e.isBoss) {
        const s = worldToScreen(e.x, e.y, top);
        drawAilments(e,s.x,s.y-(e.rogueExile ? 32 : e.prideTime>0 ? 28 : 12));
        if (e.rogueExile) exileLabel(e,s.x,s.y-5);
        const bw = e.isBoss ? 84 : e.rarity === 'rare' ? 50 : 30;
        ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(s.x - bw/2 - 1, s.y - 1, bw + 2, 6);
        ctx.fillStyle = e.rarity === 'rare' ? '#facc15' : e.isBoss ? '#f97316' : '#ef4444';
        ctx.fillRect(s.x - bw/2, s.y, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
      if ((e.prideTime || 0) > 0) {
        const ps = worldToScreen(e.x, e.y, top+16);
        ctx.font = 'bold 11px AtlasSigils, Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#dc2626';
        ctx.fillText(e.prideTime >= 3.8 ? '\uE104▾' : '▾', ps.x, ps.y);
      }
    });
    runtime.groundLoot.forEach(l => {
      if (Math.hypot(l.x - runtime.player.x, l.y - runtime.player.y) > overlayCull) return;
      if (passesLootFilter(l)) drawLootTag(l, 12);
    });
    drawPickupBrackets();
    if (Array.isArray(runtime.phantasms) && runtime.phantasms.length) {
      runtime.phantasms.forEach(ph => {
        const s = worldToScreen(ph.x, ph.y, 26);
        const a = Math.max(0.25, Math.min(1, ph.life / Math.max(1, ph.maxLife || 15)));
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(192,132,252,0.35)';
        ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e9d5ff';
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      });
    }
    drawCrawler(true);
    drawAscendancyActors(true);
    runtime.floaters.forEach(fl => {
      const s = worldToScreen(fl.x, fl.y, 38);
      ctx.font = fl.big ? 'bold 14px AtlasSigils, Cinzel, serif' : 'bold 11.5px AtlasSigils, Inter, sans-serif';
      ctx.fillStyle = '#000'; ctx.fillText(fl.text, s.x + 1, s.y + 1);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, s.x, s.y);
    });
    drawMist();
    if (runtime.tabMap) renderTabOverlay(); else renderMinimap();
    updateTargetBar();
    updateDummyDpsPopup();
    return;
  }

  const z = runtime.cam.zoom || 1, vw = cw / z, vh = ch / z;
  ctx.fillStyle = '#07090f'; ctx.fillRect(0, 0, cw, ch);
  if (runtime.mode === 'hideout') {
    const sky = sanctuarySky();
    if (sky.naturalWidth) {
      const { width, height } = skyCrop(cw / ch);
      ctx.drawImage(sky, (cw - cw / width) / 2, (ch - ch / height) / 2, cw / width, ch / height);
    }
    // The sea below the summit, with swells that roll towards the viewer.
    const shore = ch * .2, sea = ctx.createLinearGradient(0, shore, 0, ch);
    sea.addColorStop(0, '#2b5f86'); sea.addColorStop(.12, '#0f3a56'); sea.addColorStop(1, '#04121f');
    ctx.fillStyle = sea; ctx.fillRect(0, shore, cw, ch - shore);
    for (let i = 0; i < 16; i++) {
      const k = (i / 16 + t * .012) % 1, y = shore + (ch - shore) * k * k;
      ctx.strokeStyle = `rgba(120,215,220,${.32 * Math.sin(Math.PI * k)})`; ctx.lineWidth = 1 + 3 * k;
      ctx.beginPath();
      for (let x = 0; x <= cw; x += 24) ctx.lineTo(x, y + (3 + 9 * k) * Math.sin(x * .012 / (.4 + k) + i * 2.4 + t * .8));
      ctx.stroke();
    }
  }
  ctx.save(); ctx.scale(z, z); ctx.translate(-runtime.cam.x, -runtime.cam.y);

  // 1) Cached Painterly Biome Chunks
  const cMinX = Math.max(0, Math.floor(runtime.cam.x / CHUNK_PX));
  const cMaxX = Math.min(Math.ceil(runtime.mapW / CHUNK_TILES)-1, Math.floor((runtime.cam.x + vw) / CHUNK_PX));
  const cMinY = Math.max(0, Math.floor(runtime.cam.y / CHUNK_PX));
  const cMaxY = Math.min(Math.ceil(runtime.mapH / CHUNK_TILES)-1, Math.floor((runtime.cam.y + vh) / CHUNK_PX));
  if (runtime.mode === 'hideout') ctx.drawImage(floorPlan(), planArea.x, planArea.y);
  else if (runtime.leagues?.arcana?.arena) {
    const {x,y}=runtime.leagues.arcana.arena;
    ctx.fillStyle='#210d20';ctx.fillRect(runtime.cam.x,runtime.cam.y,vw,vh);
    ctx.save();ctx.beginPath();ctx.arc(x,y,832,0,Math.PI*2);ctx.clip();
    ctx.drawImage(destinyFloor(),x-832,y-832,1664,1664);ctx.restore();
  }
  else for (let cy=cMinY; cy<=cMaxY; cy++) for (let cx=cMinX; cx<=cMaxX; cx++) ctx.drawImage(getOrBakeChunk(cx, cy), cx*CHUNK_PX, cy*CHUNK_PX);

  // 2) Textured Fissured Burning / Chilled Ground Hazards
  runtime.hazards.forEach((hz, idx) => {
    if (hz.x < runtime.cam.x-hz.r || hz.x > runtime.cam.x+vw+hz.r || hz.y < runtime.cam.y-hz.r || hz.y > runtime.cam.y+vh+hz.r) return;
    const isBurn = hz.type === 'burn';
    const isCaustic = hz.type === 'caustic';
    const pulse = 0.85 + Math.sin(t * 3.5 + idx) * 0.15;
    const g = ctx.createRadialGradient(hz.x, hz.y, 6, hz.x, hz.y, hz.r);
    if (isBurn) {
      g.addColorStop(0, `rgba(251,146,60,${0.42*pulse})`);
      g.addColorStop(0.55, `rgba(234,88,12,${0.24*pulse})`);
      g.addColorStop(1, 'rgba(124,45,18,0)');
    } else if (isCaustic) {
      g.addColorStop(0, `rgba(190,242,100,${0.38*pulse})`);
      g.addColorStop(0.55, `rgba(74,222,128,${0.24*pulse})`);
      g.addColorStop(1, 'rgba(20,83,45,0)');
    } else {
      g.addColorStop(0, `rgba(186,230,253,${0.40*pulse})`);
      g.addColorStop(0.55, `rgba(56,189,248,${0.22*pulse})`);
      g.addColorStop(1, 'rgba(12,74,110,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = isBurn ? 'rgba(251,146,60,0.45)' : isCaustic ? 'rgba(134,239,172,0.5)' : 'rgba(125,211,252,0.45)';
    ctx.lineWidth = 1.6;
    for (let s=0; s<4; s++) {
      const a = (s/4)*Math.PI*2 + idx;
      ctx.beginPath();
      ctx.moveTo(hz.x + Math.cos(a)*hz.r*0.2, hz.y + Math.sin(a)*hz.r*0.2);
      ctx.lineTo(hz.x + Math.cos(a+0.25)*hz.r*0.55, hz.y + Math.sin(a+0.25)*hz.r*0.55);
      ctx.lineTo(hz.x + Math.cos(a-0.1)*hz.r*0.85, hz.y + Math.sin(a-0.1)*hz.r*0.85);
      ctx.stroke();
    }
  });

  // 3) Swirling Celestial Portal, League Encounters (Breach / Abyss / Ritual) & Painterly Props
  if (runtime.mode === 'map' && runtime.leagues) {
    // Breaches (expanding purple rifts & Clasped Hands)
    runtime.leagues.breaches.forEach(br => {
      if (br.state === 'open' || br.state === 'closing') {
        const g = ctx.createRadialGradient(br.x, br.y, Math.max(8, br.radius*0.6), br.x, br.y, Math.max(12, br.radius));
        const [inner, middle, edge] = br.emerald ? ['rgba(6,78,59,0.05)', 'rgba(16,185,129,0.12)', 'rgba(110,231,183,0.4)']
          : ['rgba(88,28,135,0.06)', 'rgba(168,85,247,0.22)', 'rgba(232,121,249,0.52)'];
        g.addColorStop(0, inner); g.addColorStop(0.75, middle); g.addColorStop(1, edge);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(br.x, br.y, br.radius, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = br.emerald ? '#6ee7b7' : '#e879f9'; strokeBoundary();
        br.hands.forEach(h => {
          if (h.opened) return;
          drawLeagueProp(ctx, 'breach', h.x, h.y, 48);
        });
      } else if (br.state === 'closed') {
        ctx.drawImage(SpriteBank.getGlow(br.emerald ? '#34d399' : '#c084fc', 0.45, 128), br.x-64, br.y-64);
        if (br.emerald) drawLeagueProp(ctx, 'breach', br.x, br.y, 210 + 10 * Math.sin(t * 2.6));
        else drawLeagueProp(ctx, 'breach', br.x, br.y);
        drawWorldLabel(br.x, br.y - (br.emerald ? 180 : 84), handLabel(br), br.emerald ? '#6ee7b7' : '#e879f9', 'breach');
      }
    });

    // Abysses (glowing green fissure trails, dormant cracks & Troves)
    runtime.leagues.abysses.forEach(ab => {
      if (ab.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const [color, width] of [['#171b19', 2.8], ['#136432', 1.35], ['#9bef55', .55]] as const) {
          ctx.strokeStyle = color;
          fissureSegments(ab.trail, 1, (a,b) => {
            ctx.lineWidth = width*(a.width+b.width)/2;
            ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
          });
        }
        ctx.restore();
      }
      if (ab.state === 'dormant' || ab.state === 'fighting') {
        ctx.drawImage(SpriteBank.getGlow('#4ade80', 0.4, 128), ab.headX-64, ab.headY-64);
        if (ab.state === 'dormant') drawLeagueProp(ctx, 'abyss', ab.headX, ab.headY);
        else {
          const sp = SpriteBank.getProp('abyss_crack');
          ctx.drawImage(sp, ab.headX - sp.width/2, ab.headY - sp.height/2);
        }
        if (ab.state === 'dormant') drawWorldLabel(ab.headX, ab.headY - 84, 'Abyssal Crack (Approach)', '#4ade80', 'abyss');
      }
      if (ab.trove && !ab.trove.opened) {
        const cm = (ab.trove.chestType && ABYSS_CHEST_TYPES[ab.trove.chestType]) || ABYSS_CHEST_TYPES.trove;
        ctx.drawImage(SpriteBank.getGlow(cm.color, 0.55, 128), ab.trove.x-64, ab.trove.y-64);
        drawLeagueProp(ctx, 'abyss', ab.trove.x, ab.trove.y, 68);
        drawWorldLabel(ab.trove.x, ab.trove.y - 38, `${cm.icon} ${cm.name} (Touch/Click)`, cm.color);
      }
      if (ab.depthsPortal && !ab.depthsPortal.entered && !ab.depthsPortal.locked) {
        paintGate(ctx,ab.depthsPortal,'#34d399',t);
        drawWorldLabel(ab.depthsPortal.x, ab.depthsPortal.y - 116, '\uE10A ABYSSAL DEPTHS ([F])', '#34d399');
      }
    });

    // Ritual Altars & Active Crimson Blood Ritual Arena
    runtime.leagues.rituals.forEach(rt => {
      if (rt.state === 'active') {
        const rg = ctx.createRadialGradient(rt.x, rt.y, rt.r*0.5, rt.x, rt.y, rt.r);
        rg.addColorStop(0, 'rgba(127,29,29,0.05)'); rg.addColorStop(1, 'rgba(225,29,72,0.34)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(rt.x, rt.y, rt.r, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fb7185'; strokeBoundary();
      }
      if (rt.state === 'ready') ctx.drawImage(SpriteBank.getGlow('#f43f5e', 0.52, 128), rt.x-64, rt.y-64);
      drawLeagueProp(ctx, 'ritual', rt.x, rt.y);
      if (rt.state === 'guarded') drawWorldLabel(rt.x, rt.y - 84, 'Ritual Altar (Clear Guards)', '#fda4af', 'ritual');
      else if (rt.state === 'ready') drawWorldLabel(rt.x, rt.y - 84, 'Ritual Ready (Click / [F])', '#fb7185', 'ritual');
      else if (rt.state === 'active') drawWorldLabel(rt.x, rt.y - 84, ritualLabel(rt), '#f43f5e', 'ritual');
      else if (rt.state === 'done') drawWorldLabel(rt.x, rt.y - 84, 'Ritual Store (Click / [G])', '#fda4af', 'ritual');
    });

    // Timeless Legion Monoliths, Stasis Arena & Freed War Hoards
    (runtime.leagues.legions || []).forEach(lg => {
      if (lg.state === 'stasis') {
        const lgG = ctx.createRadialGradient(lg.x, lg.y, lg.radius * 0.45, lg.x, lg.y, lg.radius);
        lgG.addColorStop(0, 'rgba(107,33,168,0.06)'); lgG.addColorStop(1, 'rgba(245,158,11,0.28)');
        ctx.fillStyle = lgG; ctx.beginPath(); ctx.arc(lg.x, lg.y, lg.radius, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; strokeBoundary();
      }
      if (lg.state !== 'done') {
        if (lg.state === 'dormant') ctx.drawImage(SpriteBank.getGlow('#c084fc', 0.50, 128), lg.x-64, lg.y-64);
        drawLeagueProp(ctx, 'legion', lg.x, lg.y);
        if (lg.state === 'dormant') drawWorldLabel(lg.x, lg.y - 84, legionLabel(lg), '#fbbf24', 'legion');
        else if (lg.state === 'stasis') drawWorldLabel(lg.x, lg.y - 84, legionLabel(lg), '#fde047', 'legion');
      }
      (lg.hoards || []).forEach(h => {
        if (h.opened) return;
        ctx.drawImage(SpriteBank.getGlow('#fde047', 0.55, 112), h.x-56, h.y-56);
        const hSp = SpriteBank.getProp('legion_hoard');
        ctx.drawImage(hSp, h.x - hSp.width/2, h.y - hSp.height/2);
        const rw = LEGION_REWARDS[h.rewardType] || LEGION_REWARDS.currency;
        drawWorldLabel(h.x, h.y - 36, `${rw.icon} War Hoard (${rw.label})`, rw.color);
      });
    });

    // Kalguuran Expedition Sites (Auto-Chain Preview, Remnants, Runic Skulls & Chests)
    (runtime.leagues.expeditions || []).forEach(ex => {
      if (ex.state !== 'done') {
        ctx.save();
        ctx.strokeStyle = 'rgba(251,191,36,0.75)'; ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(ex.x, ex.y);
        (ex.explosives || []).forEach(ch => ctx.lineTo(ch.x, ch.y));
        ctx.stroke();
        ctx.setLineDash([]);
        (ex.explosives || []).forEach(ch => {
          if (ch.detonated) return;
          ctx.fillStyle = 'rgba(56,189,248,0.08)';
          ctx.strokeStyle = 'rgba(56,189,248,0.58)';
          ctx.beginPath(); ctx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2); ctx.fill(); strokeBoundary();
        });
        ctx.restore();
        if (ex.state === 'dormant') ctx.drawImage(SpriteBank.getGlow('#38bdf8', 0.45, 112), ex.x-56, ex.y-56);
        drawLeagueProp(ctx, 'expedition', ex.x, ex.y);
        if (ex.state === 'dormant') drawWorldLabel(ex.x, ex.y - 84, 'Expedition Detonator (Click / [F])', '#38bdf8', 'expedition');
      }
      (ex.remnants || []).forEach(rm => {
        if (rm.detonated) return;
        const rSp = SpriteBank.getProp('expedition_remnant');
        ctx.drawImage(rSp, rm.x - rSp.width/2, rm.y - rSp.height/2);
        drawWorldLabel(rm.x, rm.y - 44, `\uE130 ${rm.reward.short} | ${rm.danger.short}${runtime.deepEcho ? ' [F]' : ''}`, rm.danger.color);
      });
      (ex.runicMarkers || []).forEach(rk => {
        if (rk.unearthed) return;
        const sSp = SpriteBank.getProp('expedition_skull');
        ctx.drawImage(sSp, rk.x - sSp.width/2, rk.y - sSp.height/2);
      });
      (ex.chests || []).forEach(ch => {
        if (ch.opened) return;
        const cm = EXPEDITION_CHEST_TIERS[ch.tier] || EXPEDITION_CHEST_TIERS.normal;
        const cSp = SpriteBank.getProp('expedition_chest', ch.tier);
        if (ch.unearthed) {
          ctx.drawImage(SpriteBank.getGlow(cm.color, 0.45, 96), ch.x-48, ch.y-48);
          ctx.drawImage(cSp, ch.x - cSp.width/2, ch.y - cSp.height/2);
          drawWorldLabel(ch.x, ch.y - 34, `${cm.icon} ${cm.name}`, cm.color);
        } else {
          ctx.save(); ctx.globalAlpha = 0.65;
          ctx.drawImage(cSp, ch.x - cSp.width/2, ch.y - cSp.height/2, cSp.width*0.75, cSp.height*0.75);
          ctx.restore();
        }
      });
    });

    // Afterlight Processions (Guiding Lantern, Waypoint Trail, Escort Aura, Noble Coffin & Reliquary)
    (runtime.leagues.afterlights || []).forEach(al => {
      const cm = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
      if (al.pts && al.pts.length > 1 && al.state !== 'done') {
        ctx.save();
        ctx.strokeStyle = al.cargo ? 'rgba(251,191,36,0.6)' : 'rgba(45,212,191,0.52)'; ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(al.pts[0].x, al.pts[0].y);
        for (let k = 1; k < al.pts.length; k++) ctx.lineTo(al.pts[k].x, al.pts[k].y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (al.state === 'dormant') {
        ctx.drawImage(SpriteBank.getGlow('#2dd4bf', 0.48, 112), al.x-56, al.y-56);
        drawLeagueProp(ctx, 'afterlight', al.x, al.y + Math.sin(t*3)*3);
        drawWorldLabel(al.x, al.y - 84, al.cargo ? 'Cargo Train · Pull the Lever [F]' : `Afterlight Vigil (${cm.name}) [F]`, al.cargo ? '#fde68a' : '#5eead4', 'afterlight');
      } else if (al.state === 'escort' || al.state === 'finale') {
        ctx.save();
        ctx.fillStyle = al.inAura ? 'rgba(45,212,191,0.05)' : 'rgba(148,163,184,0.025)';
        ctx.strokeStyle = !al.inAura ? 'rgba(148,163,184,0.40)' : al.cargo ? 'rgba(251,191,36,0.8)' : 'rgba(45,212,191,0.68)';
        ctx.beginPath(); ctx.arc(al.curX, al.curY, al.auraR || 700, 0, Math.PI*2); ctx.fill(); strokeBoundary();
        ctx.restore();
        ctx.drawImage(SpriteBank.getGlow(cm.color, 0.42, 96), al.curX-48, al.curY-48);
        drawLeagueProp(ctx, 'afterlight', al.curX, al.curY + Math.sin(t*3)*3);
        drawWorldLabel(al.curX, al.curY - 84, `${al.cargo ? 'Cargo Train' : cm.name} (${Math.round((al.progress||0)*100)}%)`, al.cargo ? '#fde68a' : cm.color, 'afterlight');
      }
      if (al.reliquary && !al.reliquary.opened) {
        const rx = al.reliquary.x, ry = al.reliquary.y;
        ctx.drawImage(SpriteBank.getGlow(cm.color, 0.50, 104), rx-52, ry-52);
        const rSp = SpriteBank.getProp('afterlight_reliquary', cm.color);
        ctx.drawImage(rSp, rx - rSp.width/2, ry - rSp.height/2 - 38);
        drawWorldLabel(rx, ry - 84, `${cm.icon} Afterlight Reliquary [F]`, cm.color);
      }
    });
    // Outlaw Convoys & Bounty Chests
    (runtime.leagues.outlaws || []).forEach(cv => {
      if (cv.state === 'dormant') {
        const isBounty = !!cv.isBounty;
        ctx.drawImage(SpriteBank.getGlow(isBounty ? '#fde047' : '#fbbf24', isBounty ? 0.65 : 0.50, isBounty ? 136 : 118), cv.x - (isBounty ? 68 : 59), cv.y - (isBounty ? 68 : 59));
        drawLeagueProp(ctx, 'outlaw', cv.x, cv.y);
        drawWorldLabel(cv.x, cv.y - 84, cv.echoCar ? 'Armored Car' : isBounty ? '\uE108 Rare Bounty Convoy [F]' : 'Outlaw Convoy [F]', isBounty ? '#fde047' : '#fbbf24', 'outlaw');
      } else if (cv.state === 'escort' || cv.state === 'finale') {
        const inZ = cv.state === 'finale' || cv.inZone !== false;
        const surging = cv.state === 'escort' && inZ && !!cv.overdriveMode;
        ctx.save();
        ctx.fillStyle = !inZ ? 'rgba(148,163,184,0.02)' : (surging ? 'rgba(251,146,60,0.06)' : (cv.isBounty ? 'rgba(253,224,71,0.05)' : 'rgba(251,191,36,0.04)'));
        ctx.strokeStyle = !inZ ? 'rgba(148,163,184,0.38)' : (surging ? 'rgba(251,146,60,0.78)' : (cv.isBounty ? 'rgba(253,224,71,0.70)' : 'rgba(251,191,36,0.60)'));
        ctx.beginPath(); ctx.arc(cv.x, cv.y, cv.auraR || 720, 0, Math.PI*2); ctx.fill(); strokeBoundary();
        ctx.restore();
        ctx.drawImage(SpriteBank.getGlow('#f59e0b', 0.42, 96), cv.x-48, cv.y-48);
        drawLeagueProp(ctx, 'outlaw', cv.x, cv.y);
        const statusTag = (cv.state === 'escort' && !inZ)
          ? ' • HOLD'
          : (cv.state === 'escort' && cv.overdriveMode === 'throttle')
            ? ' • \uE107 FULL THROTTLE'
            : (cv.state === 'escort' && cv.overdriveMode === 'overdrive')
              ? ' • \uE102 OVERDRIVE'
              : '';
        const label = cv.isBounty ? 'Outlaw Bounty' : 'Outlaw Ambush';
        drawWorldLabel(cv.x, cv.y - 84, cv.label || `${label} (${Math.round((cv.progress||0)*100)}%${statusTag})`, cv.isBounty ? '#fde047' : '#fbbf24', 'outlaw');
      }
      (cv.chests || []).forEach(ch => {
        if (ch.opened) return;
        const cm = OUTLAW_CHEST_TYPES[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
        ctx.drawImage(SpriteBank.getGlow(cm.color, 0.48, 96), ch.x-48, ch.y-48);
        const cSp = SpriteBank.getProp('outlaw_chest', cm.color);
        ctx.drawImage(cSp, ch.x - cSp.width/2, ch.y - cSp.height/2);
        drawWorldLabel(ch.x, ch.y - 34, `${cm.icon} ${cm.name} [F]`, cm.color);
      });
    });
  }

  drawArcana(false);
  drawMirageMarker();
  for (const { x, y, kind } of runtime.leagues.overrealm || []) {
    const { color, label } = OVERREALM_MARKERS[kind];
    ctx.drawImage(SpriteBank.getGlow(color, 0.6, 140), x-70, y-70);
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#1e1b4b';
    if (kind === 'clock') {
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.rotate(t * 2);
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 0); ctx.lineTo(10, 0); ctx.stroke();
    } else {
      drawLeagueProp(ctx, 'overrealm', 0, 0);
    }
    ctx.restore();
    drawWorldLabel(x, y - (kind === 'clock' ? 48 : 84), label, color, kind === 'clock' ? undefined : 'overrealm');
  }

  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
      paintGate(ctx,pt,'#fbbf24',t);
      drawWorldLabel(pt.x, pt.y - 116, '\uE110 Exit Central Vault ([F] / [T])', '#fbbf24');
    });
  }

  if (runtime.inAbyssDepths && runtime.depthsState) {
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      paintGate(ctx,pt,'#38bdf8',t);
      drawWorldLabel(pt.x, pt.y - 116, '\uE10A Return to Map ([F] / [T])', '#7dd3fc');
    });
  } else if (runtime.bossRealm) {
    const rCol = runtime.bossRealm.color || '#c084fc';
    const ar = runtime.bossRealm.bossArena;
    if (ar) {
      ctx.save();
      ctx.fillStyle = runtime.bossRealm.id === 'breach' ? 'rgba(192,132,252,0.08)' : 'rgba(245,158,11,0.08)';
      ctx.beginPath(); ctx.arc(ar.x, ar.y, ar.radiusPx - 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rCol;
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.arc(ar.x, ar.y, ar.radiusPx - 24, 0, Math.PI * 2); strokeBoundary();
      ctx.globalAlpha = 0.36;
      ctx.beginPath(); ctx.arc(ar.x, ar.y, ar.radiusPx - 58, 0, Math.PI * 2); strokeBoundary();
      ctx.globalAlpha = 0.42;
      ctx.beginPath(); ctx.arc(ar.x, ar.y, 220, 0, Math.PI * 2); strokeBoundary();
      ctx.restore();
    }
    [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
      paintGate(ctx,pt,rCol,t);
      drawWorldLabel(pt.x, pt.y - 116, '\uE10A Return to Hideout ([F] / [T])', rCol);
    });
  }

  if (runtime.portalPos && !runtime.inOutlawVault) {
    paintGate(ctx,runtime.portalPos,'#269dff',t);
    drawExitLabels(false);
  }

  runtime.props.forEach(pr => {
    if (pr.x < runtime.cam.x-150 || pr.x > runtime.cam.x+vw+150 || pr.y < runtime.cam.y-150 || pr.y > runtime.cam.y+vh+150) return;
    if (pr.type === 'map_device') {
      ctx.drawImage(SpriteBank.getGlow('#38bdf8', 0.35, 160), pr.x-80, pr.y-80);
      const sp = SpriteBank.getProp('map_device');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      ctx.save(); ctx.translate(pr.x, pr.y);
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI*1.4); ctx.stroke();
      ctx.rotate(-t * 2.1);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI*1.2); ctx.stroke();
      ctx.restore();
      drawWorldLabel(pr.x, pr.y-60, pr.label, '#fbbf24');
    } else if (pr.type === 'navali') {
      ctx.drawImage(SpriteBank.getProp('navali'), pr.x-48, pr.y-70, 96, 96);
      drawWorldLabel(pr.x, pr.y-68, pr.label, '#e4aaff');
    } else if (pr.type === 'vendor') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(pr.x, pr.y+24, 44, 14, 0, 0, Math.PI*2); ctx.fill();
      const sp = SpriteBank.getProp('vendor');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      drawWorldLabel(pr.x, pr.y-48, pr.label, '#facc15');
    } else if (pr.type === 'well_of_souls') {
      ctx.drawImage(SpriteBank.getGlow('#4ade80', 0.42, 160), pr.x-80, pr.y-80);
      const sp = SpriteBank.getProp('well_of_souls');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      ctx.save(); ctx.translate(pr.x, pr.y - 6); ctx.rotate(t * 1.4);
      ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI*1.3); ctx.stroke();
      ctx.restore();
      drawWorldLabel(pr.x, pr.y-52, pr.label, '#4ade80');
    } else if (pr.type === 'expedition_camp') {
      ctx.drawImage(SpriteBank.getGlow('#38bdf8', 0.36, 144), pr.x-72, pr.y-72);
      const sp = SpriteBank.getProp('expedition_camp');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      drawWorldLabel(pr.x, pr.y-48, pr.label, '#38bdf8');
    } else if (pr.type === 'realm_altar') {
      ctx.drawImage(SpriteBank.getGlow('#c084fc', 0.40, 144), pr.x-72, pr.y-72);
      const sp = SpriteBank.getProp('realm_altar');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      ctx.save(); ctx.translate(pr.x, pr.y - 8); ctx.rotate(t * 1.3);
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 1.3); ctx.stroke();
      ctx.restore();
      drawWorldLabel(pr.x, pr.y-52, pr.label, '#e879f9');
    } else if (pr.type === 'realm_chest') {
      const isBreach = pr.realmId === 'breach';
      const col = isBreach ? '#c084fc' : '#f59e0b';
      if (!pr.opened) ctx.drawImage(SpriteBank.getGlow(col, 0.45, 110), pr.x-55, pr.y-55);
      if (isBreach) {
        if (!pr.opened) drawLeagueProp(ctx, 'breach', pr.x, pr.y, 48);
      } else {
        const sp = SpriteBank.getProp(pr.opened ? 'chest_open' : 'realm_chest', pr.realmId);
        ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      }
      if (!pr.opened) drawWorldLabel(pr.x, pr.y-(isBreach ? 52 : 36), isBreach ? '\uE13B Clasped Hand Hoard' : '\uE101 Eternal War Hoard', col);
    } else if (pr.type === 'outlaw_fixer') {
      ctx.drawImage(SpriteBank.getGlow('#fbbf24', 0.40, 144), pr.x-72, pr.y-72);
      const sp = SpriteBank.getProp('outlaw_fixer');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      drawWorldLabel(pr.x, pr.y-48, pr.label, '#fbbf24');
    } else if (pr.type === 'vault_chest') {
      const cm = OUTLAW_CHEST_TYPES[pr.chestType] || OUTLAW_CHEST_TYPES.bounty_gold;
      if (!pr.opened) ctx.drawImage(SpriteBank.getGlow(cm.color, 0.48, 110), pr.x-55, pr.y-55);
      const sp = SpriteBank.getProp(pr.opened ? 'chest_open' : 'outlaw_chest', cm.color);
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      if (!pr.opened) drawWorldLabel(pr.x, pr.y-36, `${cm.icon} ${cm.name}`, cm.color);
    } else if (pr.type === 'abyss_chest') {
      const cm = (pr.chestType && ABYSS_CHEST_TYPES[pr.chestType]) || ABYSS_CHEST_TYPES.trove;
      if (!pr.opened) ctx.drawImage(SpriteBank.getGlow(cm.color, 0.45, 110), pr.x-55, pr.y-55);
      const sp = SpriteBank.getProp(pr.opened ? 'chest_open' : 'abyss_trove');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      if (!pr.opened) drawWorldLabel(pr.x, pr.y-36, `${cm.icon} ${cm.name}`, cm.color);
    } else if (pr.type === 'dummy') {
      const shakeX = pr.hitShake > 0 ? Math.sin(t*65)*4 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(pr.x, pr.y+30, 24, 9, 0, 0, Math.PI*2); ctx.fill();
      const sp = SpriteBank.getProp('dummy');
      ctx.drawImage(sp, pr.x-sp.width/2 + shakeX, pr.y-sp.height/2);
      drawWorldLabel(pr.x, pr.y-46, 'Target Dummy', '#f3d299');
    } else if (pr.type === 'stash') {
      const sp = SpriteBank.getProp('stash');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      drawWorldLabel(pr.x, pr.y-40, pr.label, '#c4d3ea');
    } else if (pr.type === 'chest' || pr.type === 'reward_chest') {
      const sp = SpriteBank.getProp(pr.opened ? 'chest_open' : 'chest_closed');
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
    } else if (pr.type === 'shrine') {
      if (!pr.used) ctx.drawImage(SpriteBank.getGlow('#38bdf8', 0.45, 128), pr.x-64, pr.y-64);
      drawEventProp(ctx,'shrine_accel',pr.x,pr.y,pr.used);
    } else if (pr.type === 'lamp') {
      ctx.drawImage(SpriteBank.getGlow(pr.color, 0.5, 192), pr.x-96, pr.y-96);
      ctx.fillStyle = '#b98a3e'; ctx.fillRect(pr.x-1.5, pr.y-14, 3, 18); ctx.fillRect(pr.x-6, pr.y+3, 12, 3);
      ctx.fillStyle = '#fff0cf'; ctx.beginPath(); ctx.arc(pr.x, pr.y-18, 6, 0, Math.PI*2); ctx.fill();
    } else if (pr.type === 'brazier') {
      const col = pr.color || '#f59e0b';
      const flicker = 0.88 + Math.sin(t*11 + pr.seed)*0.12;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * flicker;
      const gl = SpriteBank.getGlow(col, 0.55, 192);
      ctx.drawImage(gl, pr.x-96, pr.y-96);
      ctx.restore();
      const sp = SpriteBank.getProp('brazier', col);
      ctx.drawImage(sp, pr.x-sp.width/2, pr.y-sp.height/2);
      // Animated flickering flame tongue
      ctx.save(); ctx.translate(pr.x, pr.y - 7);
      const fh = 15 * flicker;
      const fg = ctx.createRadialGradient(0, -fh*0.4, 1, 0, -fh*0.3, 12);
      fg.addColorStop(0, '#fef08a'); fg.addColorStop(0.55, col); fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-4, -fh*0.7, Math.sin(t*14+pr.seed)*3, -fh);
      ctx.quadraticCurveTo(4, -fh*0.7, 7, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  });

  // Map shrines and strongboxes
  if (runtime.mode === 'map') {
    (runtime.shrines || []).forEach(sh => {
      if (Math.hypot(sh.x - runtime.player.x, sh.y - runtime.player.y) > 950) return;
      const sDef = SHRINES[sh.shrineId];
      const col = eventColor(sh.shrineId);
      if (!sh.claimed) {
        ctx.save();
        ctx.fillStyle = col + '14';
        ctx.strokeStyle = col + 'ce';
        ctx.beginPath(); ctx.arc(sh.x, sh.y, SHRINE_AURA_RADIUS, 0, Math.PI * 2); ctx.fill(); strokeBoundary();
        ctx.restore();
        ctx.drawImage(SpriteBank.getGlow(col, 0.50, 128), sh.x - 64, sh.y - 64);
      }
      drawEventProp(ctx,sh.shrineId,sh.x,sh.y,sh.claimed);
      if (!sh.claimed) drawWorldLabel(sh.x, sh.y - 90, `${sDef?.name || 'Shrine'}`, col, sh.shrineId);
    });
    (runtime.strongboxes || []).forEach(box => {
      if (Math.hypot(box.x - runtime.player.x, box.y - runtime.player.y) > 950) return;
      const tDef = STRONGBOX_TYPES[box.boxType];
      const rMeta = STRONGBOX_RARITY_META[box.rarity];
      const rCol = rMeta?.border || '#e2e8f0';
      if (box.state !== 'opened') {
        const light = eventColor(box.boxType);
        ctx.drawImage(SpriteBank.getGlow(light, .38, 96), box.x - 48, box.y - 48);
        ctx.save();
        ctx.strokeStyle = box.state === 'ambush' ? '#ef4444' : rCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(box.x,box.y,37,28,0,0,2*Math.PI); ctx.stroke();
        ctx.restore();
      }
      drawEventProp(ctx,box.boxType,box.x,box.y,box.state === 'opened');
      if (box.state === 'ambush') drawWorldLabel(box.x, box.y - 64, `\uE103 Guards Remaining: ${box.guardsRemaining ?? 0}`, '#ef4444');
      else if (box.state === 'closed') drawWorldLabel(box.x, box.y - 64, `${tDef?.name || 'Strongbox'}${box.corrupted ? ' [Corrupted]' : ''}`, rCol, box.boxType);
    });
  }

  if (runtime.pinnacleBoss) drawPinnacleArena(ctx, runtime.pinnacleBoss, t);
  if (runtime.mode === 'map' && runtime.campaign) drawCampaign(ctx, runtime.campaign, runtime.player, t);

  // 4) Ground Loot & Skybeams
  runtime.groundLoot.forEach(l => {
    if (l.x < runtime.cam.x-80 || l.x > runtime.cam.x+vw+80 || l.y < runtime.cam.y-80 || l.y > runtime.cam.y+vh+80) return;
    if (!passesLootFilter(l)) return;
    const isItem = l.kind === 'item';
    const ut = isItem && l.item.rarity === 'unique' ? uniqueDropStyle(l.item) : null;
    const lt = dropTier(l.item);
    const tier = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.tier : l.kind === 'medium' ? 6 : !isItem ? CURRENCIES[l.curId].tier : (ut ? (ut.id===0?6 : ut.id===1?5 : ut.id===2?4 : 3) : lt===5?5 : lt===4?4 : l.item.rarity==='rare'?3 : l.item.rarity==='magic'?1 : 0);
    const col = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.color : l.kind === 'medium' ? '#67e8f9' : !isItem ? CURRENCIES[l.curId].beam : (ut ? ut.beam : (lt>=3 ? LOOT_TIERS[lt].color : l.item.rarity==='rare'?'#facc15' : l.item.rarity==='magic'?'#60a5fa' : '#9ca3af'));
    if (tier >= 2) {
      const h = ut ? ut.beamH : (tier>=5 ? 270 : tier===4 ? 175 : tier===3 ? 110 : 60);
      const g = ctx.createLinearGradient(l.x, l.y, l.x, l.y-h);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(l.x-(tier>=5?6:3), l.y-h, tier>=5?12:6, h);
    }
  });
  ctx.save();
  ctx.resetTransform();
  runtime.groundLoot.forEach(l => {
    if (passesLootFilter(l)) drawLootTag(l, 0);
  });
  drawPickupBrackets();
  ctx.restore();

  // 5) Effects (Flame Wall curtains, pulsing telegraphs, radial bursts)
  const left = runtime.cam.x, top = runtime.cam.y;
  const right = left + vw, bottom = top + vh;
  const fuses = fuseStacks();
  runtime.effects.forEach(ef => {
    if (ef.type === 'nova') {
      const pad = ef.r * 1.15 + 5;
      if (ef.x < left-pad || ef.x > right+pad || ef.y < top-pad || ef.y > bottom+pad) return;
    } else if (ef.type === 'beam') {
      if (Math.max(ef.x1,ef.x2) < left-4 || Math.min(ef.x1,ef.x2) > right+4 ||
          Math.max(ef.y1,ef.y2) < top-4 || Math.min(ef.y1,ef.y2) > bottom+4) return;
    }
    // The player's own attacks fade with their setting. Everything else stays solid.
    const own = ef.mine ? graphics.attacks : 1;
    if (!own) return;
    ctx.globalAlpha = own;
    const a = Math.max(0, ef.life / ef.maxLife);
    if (ef.type==='hive_pulse') {
      const r = ef.r*(1-.7*a*a);
      ctx.save();
      ctx.globalAlpha = own*a;
      ctx.fillStyle = '#7c3aed33';
      ctx.strokeStyle = ef.color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ef.x,ef.y,r,0,2*Math.PI); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#67e8f9';
      for (let j=0;j<5;j++) {
        const q = j*Math.PI*.4+ef.x;
        ctx.beginPath();
        ctx.moveTo(ef.x+r*.25*Math.cos(q),ef.y+r*.25*Math.sin(q));
        ctx.lineTo(ef.x+r*.6*Math.cos(q+.18),ef.y+r*.6*Math.sin(q+.18));
        ctx.lineTo(ef.x+r*Math.cos(q-.08),ef.y+r*Math.sin(q-.08));
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type==='gem_ground' || ef.type==='gem_arc' || ef.fissure) {
      ctx.save();
      ctx.translate(ef.x,ef.y);
      const arc=ef.type==='gem_arc', width=arc?ef.width:2*Math.PI;
      ctx.rotate(arc?ef.ang:ef.life*1.6);
      ctx.globalAlpha = own * (arc?a:Math.min(1,a*4));
      const wash=ctx.createRadialGradient(0,0,0,0,0,ef.r);
      wash.addColorStop(0,ef.color+'0a');
      wash.addColorStop(.8,ef.color+'46');
      wash.addColorStop(1,ef.color+'15');
      ctx.fillStyle=wash;
      ctx.strokeStyle=ef.color;
      ctx.lineWidth=arc?3:1.2;
      ctx.beginPath();
      if (arc) ctx.moveTo(0,0);
      ctx.arc(0,0,ef.r,-width/2,width/2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!arc) for (let j=0;j<6;j++) {
        ctx.rotate(Math.PI/3);
        ctx.beginPath();
        if (ef.fissure) {
          ctx.moveTo(0,0); ctx.lineTo(ef.r*.4,9); ctx.lineTo(ef.r*.55,-8); ctx.lineTo(ef.r,0);
        } else ctx.arc(0,0,ef.r*(.45+.32*(j%2)),0,.77);
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.fuse || ef.pod || ef.type==='lingering_blade' || ef.type==='remnant') {
      const at=ef.target||ef, stack=ef.fuse && fuses.get(at);
      if (stack && stack.last!==ef) return;
      ctx.save();
      ctx.translate(at.x,at.y-(ef.fuse?32:0));
      ctx.globalAlpha = own * (Math.min(1,4*a));
      ctx.fillStyle=ef.color||'#c47653';
      ctx.beginPath();
      if (ef.type==='lingering_blade') {
        ctx.moveTo(0,3); ctx.lineTo(-2,-14); ctx.lineTo(6,-24); ctx.lineTo(5,-12);
      } else ctx.arc(0,0,ef.fuse?9:5,0,2*Math.PI);
      ctx.fill();
      if (stack) {
        ctx.fillStyle='#161122'; ctx.font='bold 11px Inter'; ctx.textAlign='center';
        ctx.fillText(String(stack.count),0,4);
      }
      ctx.restore();
    } else if (ef.type === 'wall') {
      ctx.save(); ctx.translate(ef.x, ef.y); ctx.rotate(ef.ang);
      const wg = ctx.createLinearGradient(0, -18, 0, 18);
      wg.addColorStop(0, 'rgba(249,115,22,0)');
      wg.addColorStop(0.5, 'rgba(251,146,60,0.72)');
      wg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = wg; ctx.fillRect(-ef.len/2, -18, ef.len, 36);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      const segs = 10;
      for (let k=0; k<=segs; k++) {
        const fx = -ef.len/2 + (k/segs)*ef.len;
        const fy = Math.sin(t*14 + k*1.7) * 6;
        if (k===0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
      }
      ctx.stroke();
      ctx.restore();
    } else if (ef.type==='burstingToad') {
      ctx.save();
      ctx.translate(ef.x+(ef.ox-ef.x)*a,ef.y+(ef.oy-ef.y)*a-65*Math.sin(Math.PI*a));
      ctx.rotate(Math.atan2(ef.y-ef.oy,ef.x-ef.ox));
      const oval = (x,y,w,h,color)=>{
        ctx.fillStyle=color;
        ctx.beginPath(); ctx.ellipse(x,y,w,h,0,0,Math.PI*2); ctx.fill();
      };
      oval(0,0,13,10,ef.color);
      for (const side of [-1,1]) {
        oval(-9,side*9,10,4,'#9333ea');
        oval(7,side*6,4,4,'#f5d0fe');
        oval(9,side*6,2,2,'#3b0764');
      }
      ctx.restore();
    } else if (ef.type==='curseZone' || ef.type==='hexRune' || ef.type==='sigil' || ef.type==='markGround') {
      const ground = ef.type==='markGround' || ef.type==='curseZone';
      const radius = ef.r*(ground ? 1 : 1-a*0.55);
      ctx.save();
      ctx.translate(ef.x,ef.y);
      ctx.fillStyle = ctx.strokeStyle = ef.color;
      ctx.globalAlpha = own * (ground ? 0.24 : a*0.15);
      ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.fill();
      ctx.globalAlpha = own * (ground ? 0.55 : a);
      ctx.lineWidth = 2;
      ctx.stroke();
      if (!ground) {
        ctx.rotate(a);
        ctx.beginPath(); ctx.arc(0,0,radius*0.76,0,Math.PI*2); ctx.stroke();
        for (let i=0;i<8;i++) {
          ctx.rotate(Math.PI/4);
          ctx.beginPath(); ctx.moveTo(radius*0.64,0); ctx.lineTo(radius,0); ctx.stroke();
        }
      }
      ctx.restore();
    } else if (ef.type === 'telegraph') {
      const col = ef.color || '#dc2626';
      ctx.save();
      ctx.globalAlpha = own * 0.24;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = own * 0.85;
      ctx.strokeStyle = col; strokeBoundary();
      ctx.globalAlpha = own * 0.92;
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(ef.x, ef.y, Math.max(2, ef.r*(1-a)), 0, Math.PI*2); strokeBoundary();
      ctx.restore();
    } else if (ef.type === 'lunge_line') {
      const col = ef.color || '#b45309';
      const x2 = ef.x2 ?? ef.x, y2 = ef.y2 ?? ef.y;
      const ang = Math.atan2(y2 - ef.y, x2 - ef.x);
      const len = Math.max(12, Math.hypot(x2 - ef.x, y2 - ef.y));
      const halfW = Math.max(10, (ef.r || 18) * 0.65);
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ang);
      ctx.globalAlpha = own * (0.22 + (1 - a) * 0.22);
      ctx.fillStyle = col;
      ctx.fillRect(0, -halfW, len, halfW * 2);
      ctx.globalAlpha = own * 0.72;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -halfW); ctx.lineTo(len, -halfW);
      ctx.moveTo(0, halfW); ctx.lineTo(len, halfW);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = own * 0.75;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(x2, y2, Math.max(10, ef.r || 18), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (ef.type === 'beam') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = ef.color; ctx.lineWidth = 4.5*a;
      ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6*a; ctx.stroke();
      ctx.restore();
    } else if (ef.type === 'toxic_pod') {
      ctx.save(); ctx.globalAlpha = own * (Math.min(1, a * 1.2));
      const pg = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, ef.r);
      pg.addColorStop(0, 'rgba(168,85,247,0.34)'); pg.addColorStop(0.65, 'rgba(34,197,94,0.28)'); pg.addColorStop(1, 'rgba(34,197,94,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#4ade80'; strokeBoundary();
      ctx.restore();
    } else if (ef.type === 'god_hammer') {
      ctx.save();
      const hg = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, ef.r);
      hg.addColorStop(0, 'rgba(251,191,36,0.08)'); hg.addColorStop(1, 'rgba(245,158,11,0.36)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; strokeBoundary();
      ctx.strokeStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(ef.x, ef.y, Math.max(6, ef.r * a), 0, Math.PI*2); strokeBoundary();
      ctx.restore();
    } else if (ef.type === 'consecrated') {
      ctx.save(); ctx.globalAlpha = own * (Math.min(1, a * 1.4));
      const cg = ctx.createRadialGradient(ef.x, ef.y, 8, ef.x, ef.y, ef.r);
      cg.addColorStop(0, 'rgba(254,240,138,0.28)'); cg.addColorStop(0.75, 'rgba(245,158,11,0.20)'); cg.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#fcd34d'; strokeBoundary();
      ctx.restore();
    } else if (ef.type === 'tornado_vortex') {
      ctx.save(); ctx.globalAlpha = own * a; ctx.translate(ef.x, ef.y); ctx.rotate(t * 14);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath(); ctx.arc(8, 0, Math.max(6, ef.r * 0.45 * (1.2 - a * 0.4)), 0, Math.PI * 1.15); ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type === 'siphon') {
      const rad = Math.max(12, ef.r * (1.05 - a * 0.72));
      ctx.save(); ctx.globalAlpha = own * a;
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(ef.x, ef.y, rad, 0, Math.PI*2); strokeBoundary();
      ctx.strokeStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(ef.x, ef.y, rad * 0.72, 0, Math.PI*2); strokeBoundary();
      ctx.restore();
    } else {
      const rad = Math.max(2, ef.r*(1.15-a*0.35));
      if (ef.type==='slam') {
        ctx.save(); ctx.translate(ef.x,ef.y); ctx.rotate(ef.ang || 0);
        ctx.strokeStyle=ef.color; ctx.globalAlpha = own * a; ctx.lineWidth=2;
        ctx.beginPath();
        for (const [x,y,u,v] of fractures) {
          ctx.moveTo(x*rad,y*rad); ctx.lineTo(u*rad,v*rad);
        }
        ctx.stroke();        ctx.restore();
      }
      if (ef.skillId==='rain_of_arrows') {
        for (let i=0;i<14;i++) {
          const r = ef.r*Math.sqrt((i+.5)/14)*.9;
          ctx.save();
          ctx.translate(ef.x+r*Math.cos(i*2.4),ef.y+r*Math.sin(i*2.4)-Math.max(0,160*a-36-i%4*11));
          ctx.rotate(Math.PI/2); ctx.globalAlpha = own * (Math.min(1,a*4));
          paintArrow(ctx,ef.color);
          ctx.restore();
        }
      }
      ctx.save(); ctx.globalAlpha = own * a;
      const rg = ctx.createRadialGradient(ef.x, ef.y, rad*0.25, ef.x, ef.y, rad);
      rg.addColorStop(0, 'rgba(255,255,255,0)');
      rg.addColorStop(0.7, ef.color + '44');
      rg.addColorStop(1, ef.color + 'bb');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(ef.x, ef.y, rad, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = ef.color; strokeBoundary();
      ctx.restore();
    }
  });

  ctx.globalAlpha = 1;

  const own = graphics.attacks;
  if (Array.isArray(runtime.consecratedZones)) {
    runtime.consecratedZones.forEach(cz => {
      const a = Math.max(0.15, Math.min(1, cz.t / Math.max(0.1, cz.maxT || 4.0)));
      ctx.save(); ctx.globalAlpha = own * (Math.min(1, a * 1.2));
      const cg = ctx.createRadialGradient(cz.x, cz.y, 6, cz.x, cz.y, cz.r);
      cg.addColorStop(0, 'rgba(254,240,138,0.34)'); cg.addColorStop(0.75, 'rgba(250,204,21,0.20)'); cg.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cz.x, cz.y, cz.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15'; strokeBoundary();
      ctx.restore();
    });
  }

  const stHero = renderStats();
  if (stHero.prideRadius) {
    const prRad = stHero.prideRadius;
    ctx.save();
    ctx.strokeStyle = 'rgba(220,38,38,0.80)';
    ctx.setLineDash([16, 7]); ctx.lineDashOffset = t * 35;
    ctx.beginPath(); ctx.arc(runtime.player.x, runtime.player.y, prRad, 0, Math.PI * 2); strokeBoundary();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(250,204,21,0.45)';
    ctx.beginPath(); ctx.arc(runtime.player.x, runtime.player.y, prRad * 0.92, 0, Math.PI * 2); strokeBoundary();
    ctx.restore();
  }

  if (runtime.player.rfActive) {
    const rfRad = runtime.player.rfRadius;
    ctx.save();
    ctx.globalAlpha = own;
    ctx.strokeStyle = 'rgba(251,146,60,0.88)';
    ctx.setLineDash([14, 6]); ctx.lineDashOffset = -t * 50;
    ctx.beginPath(); ctx.arc(runtime.player.x, runtime.player.y, rfRad, 0, Math.PI*2); strokeBoundary();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(253,224,71,0.45)';
    ctx.beginPath(); ctx.arc(runtime.player.x, runtime.player.y, rfRad * 0.85, 0, Math.PI*2); strokeBoundary();
    ctx.restore();
  }

  // 6) Painterly 2D Enemies & Towering Biome Map Bosses
  const p = runtime.player;
  for (let i=0; i<runtime.enemies.length; i++) {
    const e = runtime.enemies[i];
    if (e.x < runtime.cam.x-130 || e.x > runtime.cam.x+vw+130 || e.y < runtime.cam.y-130 || e.y > runtime.cam.y+vh+130) continue;
    considerTarget(e);
    if (hiddenTarot(e)) continue;
    if (e.echoPillar) { drawLeagueProp(ctx, 'legion', e.x, e.y); continue; }

    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r*0.72, e.r*0.95, e.r*0.36, 0, 0, Math.PI*2); ctx.fill();

    // Mana Siphoner, Echoist, Consecrator & Magma Barrier animated rings
    if (e.mods?.some(m=>m.id==='siphoner')) {
      ctx.strokeStyle = 'rgba(96,165,250,0.65)'; ctx.lineWidth = 2.6;
      ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 45;
      ctx.beginPath(); ctx.arc(e.x, e.y, 130, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (e.mods?.some(m=>m.id==='echoist')) {
      ctx.strokeStyle = 'rgba(167,139,250,0.72)'; ctx.lineWidth = 2.0;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 14, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (e.mods?.some(m=>m.id==='consecrator')) {
      ctx.fillStyle = 'rgba(254,240,138,0.07)';
      ctx.beginPath(); ctx.arc(e.x, e.y, 105, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(254,240,138,0.60)'; ctx.lineWidth = 2.0; ctx.stroke();
    }
    if (e.magmaBarrierActive) {
      ctx.strokeStyle = 'rgba(234,88,12,0.85)'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8, 0, Math.PI*2); ctx.stroke();
    }
    // Golden Wraith / Afterlight spectral aura in 2D
    if (e.isGoldenWraith) {
      ctx.strokeStyle = 'rgba(253,224,71,0.92)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, 0, Math.PI*2); ctx.stroke();
    } else if (e.isAfterlight) {
      ctx.strokeStyle = 'rgba(45,212,191,0.72)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI*2); ctx.stroke();
    }
    if (e.rogueExile) {
      ctx.save();
      ctx.strokeStyle = ctx.shadowColor = e.rogueExile.isPossessed ? '#34ff99' : '#ff1744';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(e.x,e.y+e.r,e.r+9,e.r*0.52,0,0,Math.PI*2); ctx.stroke();
      ctx.restore();
    }
    // Ornate Magic / Rare / Boss floor rune ring
    if (e.rarity === 'rare' || e.rarity === 'magic' || e.isBoss) {
      const rCol = e.isBoss ? '#f97316' : e.rarity==='rare' ? '#facc15' : '#3b82f6';
      ctx.save(); ctx.translate(e.x, e.y + e.r*0.42);
      if (e.isBoss || e.rarity==='rare') ctx.rotate(t * (e.isBoss ? 0.9 : 1.4));
      ctx.strokeStyle = rCol; ctx.lineWidth = e.isBoss ? 2.8 : 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, e.r+10, (e.r+10)*0.48, 0, 0, Math.PI*2); ctx.stroke();
      ctx.restore();
    }

    const facing = (p.x >= e.x) ? 1 : -1;
    const look = monsterLook(e);
    const phase = variation(e.id)%628*.01;
    const bob = look.floating ? Math.sin(t*5.5+phase)*2-3 : Math.sin(t*4+phase)*.6;
    const attacking = (e.aiState==='attack' && e.atkCd<.18) || e.aiState==='lunge_dash';
    const moving = e.aiState==='chase' || e.aiState==='strafe' || look.floating;
    const frame = e.inStasis ? 0 : attacking ? (e.aiState==='lunge_dash' ? 4+(Math.floor(t*11+phase)%2) : 3) : moving ? 1+(Math.floor(t*7+phase)%2) : 0;
    const sprite = e.isLegionHoard ? SpriteBank.getProp('legion_hoard') : SpriteBank.enemySprite(look,frame);
    const drawSize = e.isLegionHoard ? 64 : 76 * monsterScale(e) * (1 + .3*(e.rogueExile?.giantStage || 0));
    const shrineScaleMob = e.shrineBuffId === 'shrine_massive' ? 1.2 : 1.0;
    const barY = e.y - drawSize*shrineScaleMob*.64;

    ctx.save();
    ctx.translate(e.x, e.y - (e.lift || 0) - (e.isLegionHoard ? 4 : drawSize*.2*shrineScaleMob) + (e.inStasis ? 0 : bob));
    ctx.scale(facing * shrineScaleMob, shrineScaleMob);
    if (e.inStasis && !e.brokenOut) ctx.globalAlpha = 0.72;
    if (e.isDelirium) {
      ctx.globalAlpha=e.deliriumBoss?0.94:0.72;
      ctx.filter='grayscale(0.92) brightness(1.5)';
      ctx.shadowColor=e.deliriumBoss?'#c084fc':'#e2e8f0';
      ctx.shadowBlur=14;
    }
    ctx.drawImage(sprite, -drawSize/2, -drawSize/2, drawSize, drawSize);
    ctx.globalAlpha = 1;
    if (e.hitFlash > 0) {
      const flashSp = e.isLegionHoard ? sprite : SpriteBank.enemySprite(look,frame,true);
      ctx.globalAlpha = Math.min(0.85, e.hitFlash * 8);
      ctx.drawImage(flashSp, -drawSize/2, -drawSize/2, drawSize, drawSize);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (e.shrineBuffId && SHRINES[e.shrineBuffId]) {
      ctx.save();
      ctx.strokeStyle = SHRINES[e.shrineBuffId].color + 'aa';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (e.inStasis) {
      ctx.save();
      ctx.strokeStyle = e.brokenOut ? '#fbbf24' : '#a855f7';
      ctx.lineWidth = e.brokenOut ? 3 : 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      if (e.stasis) {
        const y = e.y - e.r - 34;
        ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(e.x - 18, y - 1, 36, 6);
        ctx.fillStyle = '#a855f7'; ctx.fillRect(e.x - 17, y, 34 * Math.max(0, e.stasisHp / e.maxStasisHp), 4);
        breakoutBar(e, e.x, y - 9);
      }
    }
    if (e.rewardType && (e.isLegionSergeant || e.isLegionGeneral || e.isLegionHoard)) {
      const rw = LEGION_REWARDS[e.rewardType] || LEGION_REWARDS.currency;
      ctx.font = 'bold 14px AtlasSigils, Inter'; ctx.textAlign = 'center';
      ctx.fillStyle = rw.color;
      ctx.fillText(rw.icon, e.x, e.y - e.r - 30);
    }

    drawAilments(e,e.x,e.y-e.r-(e.rogueExile ? 58 : 40));
    if (e.ailments?.isIgnited || e.ashBurn > 0 || e.ailments?.chillEffect > 0 || e.ailments?.shockEffect > 0 || e.ailments?.poisonStacks > 0 || (e.maimT || 0) > 0 || (e.stunT || 0) > 0) {
      ctx.save();
      if (e.ailments?.isIgnited) { ctx.strokeStyle = 'rgba(249,115,22,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(e.x, e.y, e.r+3, 0, Math.PI*2); ctx.stroke(); }
      if (e.ashBurn > 0) { ctx.strokeStyle = 'rgba(234,88,12,0.92)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(e.x, e.y, e.r+6, 0, Math.PI*2); ctx.stroke(); }
      if (e.ailments?.chillEffect > 0) { ctx.strokeStyle = 'rgba(125,211,252,0.8)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(e.x, e.y, e.r+5, 0, Math.PI*2); ctx.stroke(); }
      if (e.ailments?.shockEffect > 0) { ctx.strokeStyle = 'rgba(253,224,71,0.85)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(e.x, e.y, e.r+7, 0, Math.PI*2); ctx.stroke(); }
      if (e.ailments?.poisonStacks > 0) { ctx.strokeStyle = 'rgba(74,222,128,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(e.x, e.y, e.r+2, 0, Math.PI*2); ctx.stroke(); }
      if ((e.maimT || 0) > 0) { ctx.strokeStyle = 'rgba(220,38,38,0.85)'; ctx.lineWidth = 2.0; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(e.x, e.y, e.r+8, 0, Math.PI*2); ctx.stroke(); ctx.setLineDash([]); }
      if ((e.stunT || 0) > 0) { ctx.strokeStyle = 'rgba(251,191,36,0.95)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(e.x, e.y - e.r - 8, 5, 0, Math.PI*2); ctx.stroke(); }
      ctx.restore();
    }
    if ((e.prideTime || 0) > 0) {
      ctx.font = 'bold 11px AtlasSigils, Inter'; ctx.textAlign = 'center';
      ctx.fillStyle = '#dc2626';
      ctx.fillText(e.prideTime >= 3.8 ? '\uE104▾' : '▾', e.x, barY - 10);
    }

    // HP/ES Mini-bar + Compact Rare Mod Indicator
    if (e.campaignTarget) drawWorldLabel(e.x,barY-19,`◆ ${e.name}`,'#fde047');
    if (runtime.mirage?.guards.has(e)) drawWorldLabel(e.x,barY-19,'◆','#67e8f9');
    if (e.overrealmRole === 'hunter' || e.overrealmRole === 'keeper') {
      drawWorldLabel(e.x, barY - 19, `◆ ${e.name}`, '#f472b6');
    }
    if (e.rogueExile) exileLabel(e,e.x,barY-5);
    if (e.rogueExile || e.hp < e.maxHp || e.rarity === 'rare' || e.isBoss) {
      const bw = e.isBoss ? 78 : e.rarity==='rare' ? 48 : 30;
      const by = barY;
      ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(e.x-bw/2-1, by-1, bw+2, 6);
      ctx.fillStyle = e.rarity==='rare' ? '#facc15' : e.isBoss ? '#f97316' : '#ef4444';
      ctx.fillRect(e.x-bw/2, by, bw*Math.max(0, e.hp/e.maxHp), 4);
      if (e.maxEs > 0 && e.es > 0) {
        ctx.fillStyle = '#22d3ee'; ctx.fillRect(e.x-bw/2, by-3, bw*(e.es/e.maxEs), 2);
      }
    }
    if (e.rarity === 'rare' && e.mods && e.mods.length) {
      ctx.font = 'bold 9.5px AtlasSigils, Inter'; ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(e.mods.map(m=>m.name).slice(0,2).join(' • '), e.x+1, barY - 6);
      ctx.fillStyle = '#facc15'; ctx.fillText(e.mods.map(m=>m.name).slice(0,2).join(' • '), e.x, barY - 7);
    }
  }

  // 7) The Canvas pose includes weapons and offhands at their actual grips.
  const cls = CLASSES[state.classId];
  const direction = (Math.round((Math.PI/2 - p.aimAng)/(Math.PI/4))+8)%8;
  const step = lastHeroWalk===p.walkT ? 0 : Math.sin(p.walkT);
  lastHeroWalk = p.walkT;
  swings.advance(Math.max(0, Math.min(.1, t - lastHeroT)));
  lastHeroT = t;
  const hand = dualWields(state.classId) && swings.second ? 3 : 0;
  const foot = Math.abs(step)<.4 ? 0 : step>0 ? 1 : 2;
  const frame = swings.weight > .3 ? hand + 9*foot + (swings.phase < .42 ? 4 : swings.phase < .72 ? 3 : 5) : foot;
  const heroSp = SpriteBank.getHero(state.classId,direction,frame);

  ctx.save(); ctx.translate(p.x, p.y);
  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.ellipse(0, 19, 20, 8, 0, 0, Math.PI*2); ctx.fill();
  // Active buff halos + Passive Aura ring
  const activeAuraArr = Array.from(stHero.activeAuras || []) as string[];
  if (activeAuraArr.length > 0) {
    const firstAu = AURAS[activeAuraArr[0]];
    if (firstAu) {
      ctx.strokeStyle = firstAu.color + '99';
      ctx.beginPath(); ctx.ellipse(0, 14, 26 + Math.sin(t*3)*2, 10.5, 0, 0, Math.PI*2); strokeBoundary();
    }
  }
  if (p.buffShrine > 0) ctx.drawImage(SpriteBank.getGlow('#38bdf8', 0.45, 96), -48, -48);
  if (stHero.shrineInvuln) {
    ctx.strokeStyle = 'rgba(253,224,71,0.85)';
    ctx.beginPath(); ctx.arc(0, -4, 30 + Math.sin(t * 8) * 2, 0, Math.PI * 2); strokeBoundary();
  }
  if ((p.freezeT || 0) > 0) {
    ctx.strokeStyle = 'rgba(125,211,252,0.92)';
    ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI * 2); strokeBoundary();
  }
  if (p.hhBuffs.length > 0) ctx.drawImage(SpriteBank.getGlow('#fb923c', 0.35, 96), -48, -48);
  const etBuffs = p.eternityBuffs || {};
  const etReign = etBuffs.reign || 0;
  const etAny = (etBuffs.morale || 0) + (etBuffs.nightmare || 0) + (etBuffs.shadow || 0) + (etBuffs.guard || 0) + etReign > 0;
  const heroScale = (1 + etReign * 0.05) * (stHero.shrineMassiveScale || 1);
  if (etAny) ctx.drawImage(SpriteBank.getGlow('#e879f9', 0.35, 104), -52, -52);
  ctx.save();
  ctx.translate(0, 18);
  ctx.scale(heroScale,heroScale);
  ctx.drawImage(heroSp,-48,-69,96,96);
  ctx.restore();
  if (p.maxEs > 0 && p.es > 0) {
    ctx.save();
    ctx.translate(0,-8); ctx.scale(heroScale,heroScale);
    ctx.globalAlpha = .45+.55*p.es/p.maxEs;
    const shield = ctx.createRadialGradient(0,0,20,0,0,33);
    shield.addColorStop(0,'#228aff06'); shield.addColorStop(.8,'#39caff45');
    shield.addColorStop(.92,'#c7ffffcc'); shield.addColorStop(1,'#58d8ff00');
    ctx.fillStyle = shield; ctx.fillRect(-33,-33,66,66);
    ctx.strokeStyle = '#d6ffffbb'; ctx.lineWidth = 1;
    for (let i=0;i<3;i++) {
      const start = t*.55+i*Math.PI*2/3;
      ctx.beginPath(); ctx.arc(0,0,27,start,start+.38); ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(p.aimAng);
  ctx.scale(heroScale,heroScale);
  if (p.swingT > 0) {
    ctx.strokeStyle = cls.color; ctx.globalAlpha = own * Math.min(1, p.swingT * 4.5); ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(14, 0, 30, -0.75, 0.75); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  if (p.bvBlades.length) drawBladeVortex(ctx, p);

  // Equipped Pactspirit Drop Pet Companions & PoE Charges orbiting Hero
  if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) {
    const woSc = 8 + (runtime.winterOrbStages || 1) * 0.9;
    const woX = p.x + Math.cos(t * 2.2) * 14;
    const woY = p.y - 34 + Math.sin(t * 4.2) * 4;
    const wg = ctx.createRadialGradient(woX, woY, 2, woX, woY, woSc * 1.9);
    wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.5, '#38bdf8'); wg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(woX, woY, woSc * 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(woX, woY - woSc); ctx.lineTo(woX + woSc * 0.85, woY);
    ctx.lineTo(woX, woY + woSc); ctx.lineTo(woX - woSc * 0.85, woY);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const orbList = [];
  for (let i = 0; i < (stHero.effEnd || 0); i++) orbList.push('#ef4444');
  for (let i = 0; i < (stHero.effFrenzy || 0); i++) orbList.push('#22c55e');
  for (let i = 0; i < (stHero.effPower || 0); i++) orbList.push('#38bdf8');
  orbList.forEach((c, idx) => {
    const a = t * 2.6 + (idx / Math.max(1, orbList.length)) * Math.PI * 2;
    paintMote(ctx,p.x+Math.cos(a)*34,p.y-8+Math.sin(a)*19,3.5,c);
  });
  const activePets = [...(state.equippedLeaguePets || []), ...(state.equippedStandardPets || [])].filter(Boolean);
  activePets.forEach((pid, idx) => {
    const orbAng = t * 1.35 + (idx / Math.max(1, activePets.length)) * Math.PI * 2;
    const ox = p.x + Math.cos(orbAng) * 44, oy = p.y - 16 + Math.sin(orbAng) * 24 + Math.sin(t * 4 + idx) * 3.5;
    const sp = SpriteBank.getPetCompanion(pid);
    if (sp) ctx.drawImage(sp, ox - 17, oy - 17, 34, 34);
  });
  if (Array.isArray(runtime.phantasms) && runtime.phantasms.length) {
    runtime.phantasms.forEach(ph => {
      const a = Math.max(0.25, Math.min(1, ph.life / Math.max(1, ph.maxLife || 15)));
      ctx.save(); ctx.globalAlpha = a;
      const pg = ctx.createRadialGradient(ph.x, ph.y - 10, 1, ph.x, ph.y - 10, 15);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.5, '#c084fc'); pg.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(ph.x, ph.y - 10, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3e8ff'; ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ph.x, ph.y - 10, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
  }

  drawSacredWisps(own);
  drawBrandsTotems(ctx,null,stHero);
  // 8) Directional Illustrated Projectiles, Particles & Floaters
  runtime.projectiles.forEach(pr => {
    const ang = Math.atan2(pr.vy, pr.vx);
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(ang);
    ctx.globalAlpha = own;
    if (pr.flight) {
      ctx.rotate(-ang);
      const height=pr.skillId==='volatile_dead'?18:48*Math.sin(Math.PI*pr.life/pr.flight);
      ctx.fillStyle='rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(0,0,7,3,0,0,2*Math.PI); ctx.fill();
      ctx.translate(0,-height);
      const glow=ctx.createRadialGradient(0,0,1,0,0,15);
      glow.addColorStop(0,'#fffbe6'); glow.addColorStop(.44,pr.color); glow.addColorStop(1,pr.color+'00');
      ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,0,15,0,2*Math.PI); ctx.fill();
    } else if (bowShot(pr)) {
      paintArrow(ctx,pr.ignited ? '#ffb327' : pr.color || '#cbeaff');
    } else if (pr.isOrb) {
      const og = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      og.addColorStop(0, '#ffffff'); og.addColorStop(0.5, '#7dd3fc'); og.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI*2); ctx.stroke();
    } else if (pr.isBallLightning) {
      const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.45, '#60a5fa'); bg.addColorStop(1, 'rgba(96,165,250,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 11 + Math.sin(t * 24) * 2, 0, Math.PI * 2); ctx.stroke();
    } else if (pr.isEchoTwister) {
      ctx.rotate(-ang);
      const echo = twisterEchoes(pr), r = pr.pulseRadius, spin = (echo ? -12 : 9)*t;
      ctx.strokeStyle = twisterColor(pr);
      for (let k = 0; k < 4; k++) {
        const w = r*(.4+.2*k), a = spin+k*1.3;
        ctx.lineWidth = echo ? 5 : 3.5;
        ctx.beginPath(); ctx.ellipse(3*Math.sin(t*5+k), -k*14, w, w*.42, 0, a, a+Math.PI*1.5); ctx.stroke();
        paintMote(ctx, w*Math.cos(a), -k*14+w*.42*Math.sin(a), 2.2, '#ffd76a');
      }
    } else if (pr.isFreezingPulse) {
      const ratio = Math.max(0, Math.min(1, (pr.distTraveled || 0) / Math.max(1, pr.maxDist || 480)));
      ctx.globalAlpha = own * Math.max(0.45, 1 - ratio * 0.45);
      const halfSpan = 28 * (1 - ratio * 0.35);
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.arc(-4, 0, halfSpan, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-2, 0, halfSpan * 0.85, -Math.PI * 0.35, Math.PI * 0.35); ctx.stroke();
    } else if (pr.isFrostbolt) {
      const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
      fg.addColorStop(0, '#e0f2fe'); fg.addColorStop(0.5, '#0ea5e9'); fg.addColorStop(1, 'rgba(14,165,233,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI*2); ctx.stroke();
    } else if (pr.isEtherealKnife) {
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -3.5); ctx.lineTo(-10, 0); ctx.lineTo(-4, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (pr.isWinterOrbProj) {
      const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
      wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.55, '#38bdf8'); wg.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI*2); ctx.fill();
    } else if (pr.isPhantasmProj) {
      const pg = ctx.createRadialGradient(0, 0, 1, 0, 0, 10);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.55, '#c084fc'); pg.addColorStop(1, 'rgba(192,132,252,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#f3e8ff';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -3); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill();
    } else if (pr.elem === 'fire' || pr.ignited) {
      const fg = ctx.createRadialGradient(0, 0, 1, 0, 0, pr.ignited?13:10);
      fg.addColorStop(0, '#fff'); fg.addColorStop(0.45, '#fb923c'); fg.addColorStop(1, 'rgba(234,88,12,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, pr.ignited?13:10, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-10, -4); ctx.lineTo(-6, 0); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    } else if (pr.elem === 'cold') {
      ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(0, -4.5); ctx.lineTo(-10, 0); ctx.lineTo(0, 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (pr.elem === 'light') {
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-3, -4); ctx.lineTo(4, 3); ctx.lineTo(12, 0); ctx.stroke();
    } else if (pr.elem === 'chaos') {
      const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 10);
      cg.addColorStop(0, '#f5d0fe'); cg.addColorStop(0.5, '#a855f7'); cg.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI*2); ctx.fill();
    } else {
      // Physical / Arrow / Shockwave fissure
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = pr.color || '#f8fafc';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(4, -3.5); ctx.lineTo(4, 3.5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });

  runtime.enemyProjs.forEach(ep => {
    if (ep.x<left-26 || ep.x>right+26 || ep.y<top-26 || ep.y>bottom+26) return;
    if (ep.arrow) {
      ctx.save(); ctx.translate(ep.x,ep.y); ctx.rotate(Math.atan2(ep.vy,ep.vx));
      paintArrow(ctx,ep.color || '#ef4444');
      ctx.restore();
    } else paintMote(ctx,ep.x,ep.y,ep.r || 8,ep.color || '#ef4444');
  });
  runtime.particles.forEach(pt => {
    if (pt.x < left-pt.sz || pt.x > right+pt.sz || pt.y < top-pt.sz || pt.y > bottom+pt.sz) return;
    ctx.globalAlpha = pt.mine ? own : 1;
    ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.sz*0.65, 0, Math.PI*2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  drawCrawler(false);
  drawAscendancyActors(false);
  runtime.floaters.forEach(fl => {
    ctx.font = fl.big ? 'bold 14px AtlasSigils, Cinzel, serif' : 'bold 11.5px AtlasSigils, Inter, sans-serif';
    ctx.fillStyle = '#000'; ctx.fillText(fl.text, fl.x+1, fl.y+1);
    ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
  });

  ctx.restore();
  drawMist();
  if (runtime.tabMap) renderTabOverlay(); else renderMinimap();
  updateTargetBar();
  updateDummyDpsPopup();
}

export function drawWorldLabel(x, y, text, color, badge?: string) {
  // Positions are in screen pixels here, and most encounters are elsewhere on the map.
  if (Engine3D.active && (x < -400 || x > canvas.width+400 || y < -20 || y > canvas.height+20)) return;
  text = keyHints(text);
  ctx.font = 'bold 11px AtlasSigils, Inter'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 12 + (badge ? 18 : 0);
  ctx.fillStyle = 'rgba(9,11,18,0.88)'; ctx.fillRect(x-w/2, y-12, w, 16);
  ctx.strokeStyle = 'rgba(198,158,92,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(x-w/2, y-12, w, 16);
  if (badge) {
    if (badge.startsWith('box_') || badge.startsWith('shrine_')) drawEventBadge(ctx,badge,x-w/2+11,y-4,16);
    else drawLeagueBadge(ctx,badge,x-w/2+11,y-4,16);
  }
  ctx.fillStyle = color; ctx.fillText(text, x + (badge ? 9 : 0), y);
}

// Shared screen-space pass keeps the spiral aligned with both loot beam renderers.
function drawFrozenCurrent(x:number, y:number, age:number) {
  const t = age;
  ctx.save();
  ctx.translate(x,y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 7;
  if (t < 1.6) {
    const pulse = Math.max(0, 1 - t*4, 1 - Math.abs(t-0.9)*4);
    if (pulse) {
      const glow = ctx.createRadialGradient(0,0,0,0,0,90);
      glow.addColorStop(0,'#e0ffff'); glow.addColorStop(1,'#0891b200');
      ctx.globalAlpha = pulse;
      ctx.fillStyle = glow;
      ctx.fillRect(-90,-90,180,180);
    }
    const rise = Math.min(1,Math.max(0,(t-0.15)/0.45));
    ctx.globalAlpha = Math.max(0,Math.min(1,(1.2-t)*3));
    for (const sign of [-1,1]) {
      ctx.strokeStyle = sign > 0 ? '#67e8f9' : '#c7d2fe';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let j=0; j<=60*rise; j++) {
        const u = j/60;
        ctx.lineTo(sign*Math.sin(u*11-rise*4)*(14+10*u),-104*u);
      }
      ctx.stroke();
    }
    if (t >= 0.6) {
      const fall = Math.max(0,t-1.2);
      ctx.globalAlpha = Math.min(1,(1.6-t)*2.5);
      for (let i=-3; i<=3; i++) {
        ctx.save();
        ctx.translate(i*(9+fall*30),-100+i*i+310*fall*fall-100*fall*Math.cos(i*4));
        ctx.rotate(i*(0.14+fall*2));
        const h = 18 + (i===0 ? 20 : Math.abs(i%2)*9);
        ctx.beginPath();
        ctx.moveTo(-6,0); ctx.lineTo(0,-h); ctx.lineTo(6,0); ctx.closePath();
        ctx.fillStyle = '#2563eb'; ctx.fill();
        ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-h); ctx.lineTo(5,0);
        ctx.fillStyle = '#a5f3fc'; ctx.fill();
        ctx.restore();
      }
    }
  }
  if (t >= 1.5 && t < 2.3) {
    const r = (t-1.5)/0.8;
    ctx.globalAlpha = 1-r;
    ctx.beginPath(); ctx.ellipse(0,0,98*r,37*r,0,0,2*Math.PI);
    ctx.strokeStyle = '#a5f3fc'; ctx.stroke();
  }
  ctx.fillStyle = '#67e8f9';
  for (let i=0; i<16; i++) {
    const u = (t*0.42+i*0.618)%1;
    ctx.globalAlpha = Math.sin(u*Math.PI);
    ctx.fillRect(Math.sin(i*37+u*5)*17,-u*140,2,4);
  }
  ctx.restore();
}

// Drawn after every label so neighbouring tags never cover the brackets.
function drawPickupBrackets() {
  const drop = nearestPickup();
  const box = drop && lootLabels.find(drop);
  if (!box) return;
  const right = box.width / 2 + 4, bottom = LABEL_HEIGHT / 2 + 4, arm = 6;
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * (right - arm), -bottom);
    ctx.lineTo(side * right, -bottom);
    ctx.lineTo(side * right, bottom);
    ctx.lineTo(side * (right - arm), bottom);
  }
  ctx.strokeStyle = '#040714'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawLootTag(l, height: number) {
  const pos = worldToScreen(l.x, l.y, height);
  if (pos.x < 0 || pos.x > canvas.width || pos.y < 0 || pos.y > canvas.height) return;
  const isItem = l.kind === 'item';
  const ut = isItem && l.item.rarity === 'unique' ? uniqueDropStyle(l.item) : null;
  const lt = dropTier(l.item);
  const tier = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.tier : l.kind === 'medium' ? 6 : !isItem ? CURRENCIES[l.curId].tier : (ut ? (ut.id===0?6:ut.id===1?5:ut.id===2?4:3) : lt===5?5 : lt===4?4 : l.item.rarity==='rare'?3:1);
  const color = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.color : l.kind === 'medium' ? '#67e8f9' : !isItem ? CURRENCIES[l.curId].beam : (ut ? ut.beam : (lt>=3 ? LOOT_TIERS[lt].color : l.item.rarity==='rare'?'#facc15' : l.item.rarity==='magic'?'#60a5fa' : '#9ca3af'));
  if (isItem && l.item.fx === 'solid_river' && !l.riverCopy)
    drawFrozenCurrent(pos.x,pos.y,l.riverAge ?? 0);
  const highlighted = isItem && gearAction(l, state.lootGearRules?.[state.lootFilter]) === 'highlight';
  const uTag = ut && l.item.utier <= 1 ? `[T${l.item.utier}] ` : lootTierTag(l.item);
  const text = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? (l.amt > 1 ? l.amt + ' × ' : '') + l.label : l.kind === 'medium' ? l.label : !isItem ? `${CURRENCIES[l.curId].icon} ${l.amt>1?l.amt+' ':''}${CURRENCIES[l.curId].name}` : `${highlighted ? '★ ' : ''}${uTag}${l.item.name}`;
  const isDivine = highlighted || tier >= 5, medium = l.kind === 'medium';
  ctx.font = isDivine ? 'bold 12.5px AtlasSigils, Cinzel, serif' : '600 10.5px AtlasSigils, Inter'; ctx.textAlign = 'center';
  const w = Math.min(canvas.width - 8, Math.ceil(ctx.measureText(text).width) + 12);
  const box = lootLabels.place(l, pos.x, pos.y - 3, w);
  if (!box) return;
  const { x, y } = box;
  ctx.fillStyle = medium ? '#040714' : isDivine ? 'rgba(255,248,220,0.96)' : 'rgba(9,11,18,0.90)';
  ctx.fillRect(x-w/2, y-LABEL_HEIGHT/2, w, LABEL_HEIGHT);
  ctx.strokeStyle = highlighted ? '#fbbf24' : color; ctx.lineWidth = isDivine || lt >= 4 ? 2 : 1; ctx.strokeRect(x-w/2, y-LABEL_HEIGHT/2, w, LABEL_HEIGHT);
  ctx.fillStyle = medium ? '#fde047' : isDivine ? '#7c2d12' : color; ctx.fillText(text, x, y+4, w-12);
}

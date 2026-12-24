import { bakeNavali } from './navali';
import { bakeHero } from './heroRig';
import { bakeMonster } from './monsterSprite';
import type { MonsterLook } from '../data/monsterLooks';

import { PACTSPIRITS } from '../data/pactspirits';



export const SpriteBank = (() => {
  const heroes = new Map();
  const enemies = new Map();
  const enemyFlashes = new Map();
  const props = new Map();
  const glows = new Map();

  function seededRand(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) g.imageSmoothingEnabled = true;
    return { canvas: c, ctx: g };
  }

  function bakeWhiteMask(srcCanvas) {
    const { canvas: c, ctx: g } = makeOffscreen(srcCanvas.width, srcCanvas.height);
    g.drawImage(srcCanvas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  function drawCracks(g, x, y, len, branches, seed, color, width = 1.2) {
    const rnd = seededRand(seed);
    g.save();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const trace = (sx, sy, ang, l, depth) => {
      if (depth <= 0 || l < 3) return;
      g.beginPath();
      g.moveTo(sx, sy);
      let cx = sx, cy = sy;
      const segs = 3 + Math.floor(rnd() * 3);
      for (let i = 0; i < segs; i++) {
        ang += (rnd() - 0.5) * 0.75;
        cx += Math.cos(ang) * (l / segs);
        cy += Math.sin(ang) * (l / segs);
        g.lineTo(cx, cy);
        if (depth > 1 && rnd() < 0.55) {
          trace(cx, cy, ang + (rnd() < 0.5 ? 0.65 : -0.65), l * 0.55, depth - 1);
        }
      }
      g.stroke();
    };
    for (let b = 0; b < branches; b++) {
      trace(x, y, rnd() * Math.PI * 2, len * (0.65 + rnd() * 0.55), 2);
    }
    g.restore();
  }

  function bakeRadialGlow(color, innerAlpha = 0.55, size = 128) {
    const key = `${color}|${innerAlpha}|${size}`;
    if (glows.has(key)) return glows.get(key);
    const { canvas: c, ctx: g } = makeOffscreen(size, size);
    const half = size / 2;
    const hex = color.startsWith('#') && color.length === 7 ? color : '#fbbf24';
    const r = parseInt(hex.slice(1, 3), 16), gr = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    const grad = g.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0, `rgba(${r},${gr},${b},${innerAlpha})`);
    grad.addColorStop(0.35, `rgba(${r},${gr},${b},${(innerAlpha * 0.45).toFixed(3)})`);
    grad.addColorStop(0.72, `rgba(${r},${gr},${b},${(innerAlpha * 0.12).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    glows.set(key, c);
    return c;
  }

  function paintShadedPoly(g, pts, fillStyle, strokeStyle = '#090b10', lw = 1.6) {
    if (!pts.length) return;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (fillStyle) { g.fillStyle = fillStyle; g.fill(); }
    if (strokeStyle && lw > 0) { g.strokeStyle = strokeStyle; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
  }

  function paintHero(classId:string, direction:number, frame:number) {
    const key = classId + '/' + direction + '/' + frame;
    if (!heroes.has(key)) {
      const {canvas,ctx} = makeOffscreen(192,192);
      bakeHero(ctx,classId,direction*Math.PI/4,frame);
      heroes.set(key,canvas);
    }
    return heroes.get(key);
  }

  function enemySprite(look:MonsterLook, frame:number, flash=false) {
    const key = look.key + '/' + frame;
    if (!enemies.has(key)) {
      const { canvas, ctx } = makeOffscreen(160,160);
      bakeMonster(ctx,look,frame);
      enemies.set(key,canvas);
    }
    if (!flash) return enemies.get(key);
    if (!enemyFlashes.has(key)) enemyFlashes.set(key,bakeWhiteMask(enemies.get(key)));
    return enemyFlashes.get(key);
  }

  function paintProp(type, variant = 'default') {
    if (type === 'stash') type = 'chest_closed';
    const key = `${type}|${variant}`;
    if (props.has(key)) return props.get(key);
    if (type === 'navali') {
      const { canvas, ctx } = makeOffscreen(192,192);
      bakeNavali(ctx);
      props.set(key, canvas);
      return canvas;
    }
    const S = type === 'map_device' ? 140 : type === 'vendor' ? 128 : 96;
    const { canvas: c, ctx: g } = makeOffscreen(S, S);
    const cx = S / 2, cy = S / 2;
    g.translate(cx, cy);

    if (type === 'map_device') {
      // Carved circular stone altar pedestal with 6 brass rune-pillars
      const stG = g.createRadialGradient(0, 0, 8, 0, 0, 56);
      stG.addColorStop(0, '#1e293b'); stG.addColorStop(0.7, '#334155'); stG.addColorStop(1, '#0f172a');
      g.fillStyle = stG; g.beginPath(); g.arc(0, 0, 54, 0, Math.PI*2); g.fill();
      g.strokeStyle = '#d4b87a'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = '#38bdf8'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, 38, 0, Math.PI*2); g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 46, py = Math.sin(a) * 46;
        paintShadedPoly(g, [[px-6,py-8],[px+6,py-8],[px+7,py+6],[px-7,py+6]], '#293754', '#e2c58a', 1.4);
        g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(px, py-2, 2.5, 0, Math.PI*2); g.fill();
      }
    } else if (type === 'vendor') {
      // Indigo-and-gold velvet merchant canopy + counter with flasks & relics
      paintShadedPoly(g, [[-44,6],[44,6],[48,26],[-48,26]], '#101d39', '#d4b87a', 1.8);
      // Canopy awning
      const awG = g.createLinearGradient(0, -40, 0, 4);
      awG.addColorStop(0, '#4454a4'); awG.addColorStop(1, '#450a0a');
      paintShadedPoly(g, [[-46,-10],[-34,-38],[34,-38],[46,-10],[38,0],[24,-6],[12,0],[0,-6],[-12,0],[-24,-6],[-38,0]], awG, '#e2c58a', 1.7);
      // Hooded merchant silhouette behind counter
      paintShadedPoly(g, [[-12,-2],[0,-22],[12,-2],[10,8],[-10,8]], '#1e293b', '#090b10', 1.4);
      g.fillStyle = '#ffefc0';
      for (const x of [-5, 3]) g.fillRect(x,-5,2,3);
      // Gleaming flasks/relics on counter
      g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(-22, 12, 4, 0, Math.PI*2); g.fill();
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(-11, 13, 3.8, 0, Math.PI*2); g.fill();
      g.fillStyle = '#facc15'; g.fillRect(10, 9, 14, 8);
    } else if (type === 'dummy') {
      // Iron-bound wooden post, straw-stuffed armored torso, steel pauldrons, bullseye crest
      paintShadedPoly(g, [[-5,10],[5,10],[6,36],[-6,36]], '#293754', '#090b10', 1.5);
      paintShadedPoly(g, [[-26,-6],[26,-6],[26,0],[-26,0]], '#bd9054', '#090b10', 1.4);
      paintShadedPoly(g, [[-14,-18],[14,-18],[12,16],[-12,16]], '#334875', '#090b10', 1.6);
      // Steel pauldrons & head
      paintShadedPoly(g, [[-22,-18],[-10,-18],[-12,-4],[-24,-6]], '#64748b', '#090b10', 1.3);
      paintShadedPoly(g, [[10,-18],[22,-18],[24,-6],[12,-4]], '#64748b', '#090b10', 1.3);
      g.fillStyle = '#d4b87a'; g.beginPath(); g.arc(0, -28, 9, 0, Math.PI*2); g.fill();
      g.strokeStyle = '#090b10'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#090b10'; g.fillRect(-8,-30,16,4);
      g.fillStyle = '#ffefc0'; g.beginPath(); g.arc(0,0,10,0,Math.PI*2); g.fill();
      // Bullseye
      g.fillStyle = '#dc2626'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI*2); g.fill();
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(0, 0, 2.8, 0, Math.PI*2); g.fill();
    } else if (type === 'chest_closed' || type === 'chest_open') {
      const open = type === 'chest_open';
      const wG = g.createLinearGradient(-20, -14, 20, 16);
      wG.addColorStop(0, '#92400e'); wG.addColorStop(1, '#451a03');
      paintShadedPoly(g, [[-22,-4],[22,-4],[20,18],[-20,18]], wG, '#fbbf24', 1.6);
      if (open) {
        paintShadedPoly(g, [[-20,-4],[20,-4],[18,-18],[-18,-18]], '#78350f', '#fbbf24', 1.4);
        g.fillStyle = 'rgba(250,204,21,0.55)'; g.fillRect(-16, -6, 32, 6);
      } else {
        paintShadedPoly(g, [[-22,-4],[-18,-18],[18,-18],[22,-4]], '#b45309', '#facc15', 1.6);
        paintShadedPoly(g, [[-4,-8],[4,-8],[4,4],[-4,4]], '#fde047', '#090b10', 1.2);
      }
    } else if (type === 'brazier') {
      const col = variant && variant.startsWith('#') ? variant : '#f59e0b';
      paintShadedPoly(g, [[-14,2],[14,2],[10,16],[-10,16]], '#27272a', '#090b10', 1.6);
      paintShadedPoly(g, [[-18,-6],[18,-6],[14,4],[-14,4]], '#3f3f46', col, 1.4);
      g.fillStyle = col;
      g.beginPath(); g.ellipse(0, -5, 11, 4, 0, 0, Math.PI*2); g.fill();
    } else if (type === 'abyss_crack') {
      // Jagged glowing emerald-black chasm
      paintShadedPoly(g, [[-26,-6],[-8,-18],[12,-14],[28,2],[14,18],[-12,20],[-24,8]], '#052e16', '#4ade80', 1.6);
      drawCracks(g, 0, 0, 22, 5, 991, '#86efac', 2.0);
    } else if (type === 'abyss_trove') {
      // Glowing bone-and-emerald Stygian chest
      paintShadedPoly(g, [[-22,-4],[22,-4],[20,18],[-20,18]], '#14532d', '#86efac', 1.7);
      paintShadedPoly(g, [[-22,-4],[-16,-18],[16,-18],[22,-4]], '#1e293b', '#4ade80', 1.6);
      g.fillStyle = '#a3e635'; g.beginPath(); g.arc(0, -4, 5, 0, Math.PI*2); g.fill();
    } else if (type === 'well_of_souls') {
      // PoE2 Obsidian Basin Filled with Emerald Necromantic Well-Light
      paintShadedPoly(g, [[-28,12],[28,12],[34,26],[-34,26]], '#1e293b', '#4ade80', 1.7);
      paintShadedPoly(g, [[-22,-8],[22,-8],[26,14],[-26,14]], '#0f172a', '#22c55e', 1.6);
      const wg = g.createRadialGradient(0, -6, 2, 0, -6, 18);
      wg.addColorStop(0, '#ecfccb'); wg.addColorStop(0.55, '#4ade80'); wg.addColorStop(1, '#052e16');
      g.fillStyle = wg; g.beginPath(); g.ellipse(0, -6, 18, 8, 0, 0, Math.PI*2); g.fill();
      paintShadedPoly(g, [[-8,-34],[0,-42],[8,-34],[6,-18],[-6,-18]], '#a3e635', '#090b10', 1.4);
    } else if (type === 'legion_hoard') {
      // Gilded Legion War Hoard chest
      paintShadedPoly(g, [[-22,-4],[22,-4],[20,18],[-20,18]], '#78350f', '#fde047', 1.7);
      paintShadedPoly(g, [[-22,-4],[-16,-18],[16,-18],[22,-4]], '#92400e', '#fbbf24', 1.6);
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(0, -4, 4.5, 0, Math.PI*2); g.fill();
    } else if (type === 'expedition_remnant') {
      // Tall carved Kalguuran rune-pillar glowing cyan
      paintShadedPoly(g, [[-16,14],[16,14],[22,26],[-22,26]], '#1e293b', '#38bdf8', 1.5);
      paintShadedPoly(g, [[-11,-30],[0,-40],[11,-30],[13,14],[-13,14]], '#0f172a', '#67e8f9', 1.6);
      g.strokeStyle = '#38bdf8'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 4); g.moveTo(-6, -14); g.lineTo(6, -14); g.stroke();
    } else if (type === 'expedition_skull') {
      // Runic skull-on-pike excavation marker
      paintShadedPoly(g, [[-2.5,-14],[2.5,-14],[3,22],[-3,22]], '#78350f', '#090b10', 1.2);
      paintShadedPoly(g, [[-10,-28],[0,-35],[10,-28],[8,-12],[-8,-12]], '#cbd5e1', '#090b10', 1.5);
      g.fillStyle = '#38bdf8'; g.fillRect(-5, -24, 3, 3.5); g.fillRect(2, -24, 3, 3.5);
    } else if (type === 'expedition_chest') {
      const col = variant === 'relic' ? '#fb7185' : variant === 'rare' ? '#facc15' : '#94a3b8';
      paintShadedPoly(g, [[-18,-2],[18,-2],[16,16],[-16,16]], '#1e293b', col, 1.6);
      paintShadedPoly(g, [[-18,-2],[-13,-14],[13,-14],[18,-2]], '#334155', col, 1.5);
      g.fillStyle = col; g.beginPath(); g.arc(0, -2, 4, 0, Math.PI*2); g.fill();
    } else if (type === 'expedition_camp') {
      // Kalguuran archaeologist supply table & glowing runic lantern
      paintShadedPoly(g, [[-34,4],[34,4],[38,24],[-38,24]], '#451a03', '#38bdf8', 1.7);
      paintShadedPoly(g, [[-30,-16],[30,-16],[34,4],[-34,4]], '#0f172a', '#fbbf24', 1.6);
      const lg = g.createRadialGradient(0, -24, 2, 0, -24, 16);
      lg.addColorStop(0, '#e0f2fe'); lg.addColorStop(0.55, '#38bdf8'); lg.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(0, -24, 16, 0, Math.PI*2); g.fill();
      paintShadedPoly(g, [[-7,-32],[7,-32],[5,-16],[-5,-16]], '#38bdf8', '#090b10', 1.3);
    } else if (type === 'realm_altar') {
      paintShadedPoly(g, [[-30,12],[30,12],[36,26],[-36,26]], '#1e1b4b', '#a855f7', 1.7);
      paintShadedPoly(g, [[-22,-4],[22,-4],[28,12],[-28,12]], '#312e81', '#f59e0b', 1.5);
      paintShadedPoly(g, [[-11,-24],[0,-38],[11,-24],[8,-4],[-8,-4]], '#a855f7', '#fbbf24', 1.6);
      g.fillStyle = '#fde68a'; g.beginPath(); g.arc(0, -18, 4.5, 0, Math.PI * 2); g.fill();
    } else if (type === 'realm_chest') {
      const col = variant === 'breach' ? '#c084fc' : '#f59e0b';
      const fill = variant === 'breach' ? '#3b0764' : '#451a03';
      paintShadedPoly(g, [[-18,-4],[18,-4],[16,16],[-16,16]], fill, col, 1.8);
      paintShadedPoly(g, [[-18,-4],[-12,-15],[12,-15],[18,-4]], '#1e1b4b', col, 1.6);
      g.fillStyle = col; g.beginPath(); g.arc(0, -2, 4, 0, Math.PI * 2); g.fill();
    } else if (type === 'afterlight_reliquary') {
      paintShadedPoly(g, [[-19,-22],[-10,-41],[10,-41],[19,-22],[11,32],[0,38],[-11,32]], '#34445d', '#dbb671', 2);
      paintShadedPoly(g, [[-17,-21],[-9,-35],[9,-35],[17,-21],[10,27],[0,33],[-10,27]], '#f9edd3', '#b48a48', 2);
      paintShadedPoly(g, [[-2,-30],[2,-30],[2,-18],[13,-22],[0,18],[-13,-22],[-2,-18]], '#cf9f51', '#966832', 1);
      g.fillStyle = variant; g.beginPath(); g.arc(0, -13, 3, 0, Math.PI*2); g.fill();
    } else if (type === 'outlaw_fixer') {
      // Black Market Fixer workbench + golden holo-terminal
      paintShadedPoly(g, [[-34,4],[34,4],[38,24],[-38,24]], '#27272a', '#fbbf24', 1.7);
      paintShadedPoly(g, [[-28,-16],[28,-16],[32,4],[-32,4]], '#18181b', '#f59e0b', 1.6);
      const lg = g.createRadialGradient(0, -24, 2, 0, -24, 17);
      lg.addColorStop(0, '#fef9c3'); lg.addColorStop(0.55, '#fbbf24'); lg.addColorStop(1, 'rgba(251,191,36,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(0, -24, 17, 0, Math.PI*2); g.fill();
      paintShadedPoly(g, [[-8,-32],[8,-32],[6,-16],[-6,-16]], '#f59e0b', '#090b10', 1.4);
    } else if (type === 'outlaw_chest') {
      const col = variant || '#fbbf24';
      paintShadedPoly(g, [[-19,-2],[19,-2],[17,16],[-17,16]], '#18181b', col, 1.7);
      paintShadedPoly(g, [[-19,-2],[-14,-15],[14,-15],[19,-2]], '#27272a', '#fde047', 1.5);
      g.fillStyle = col; g.beginPath(); g.arc(0, -2, 4.5, 0, Math.PI*2); g.fill();
    }

    props.set(key, c);
    return c;
  }

  const petPortraits = new Map();
  const petCompanions = new Map();

  function getPetPortrait(petId) {
    if (petPortraits.has(petId)) return petPortraits.get(petId);
    const pet = PACTSPIRITS[petId] || Object.values(PACTSPIRITS)[0];
    const pal = pet.pal;
    const W = 192, H = 240;
    const { canvas: c, ctx: g } = makeOffscreen(W, H);
    const rnd = seededRand(petId.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));

    // Dramatic dark-fantasy starlight backdrop
    const bgG = g.createLinearGradient(0, 0, 0, H);
    bgG.addColorStop(0, '#0b0917'); bgG.addColorStop(0.55, pal.outfit); bgG.addColorStop(1, '#07060c');
    g.fillStyle = bgG; g.fillRect(0, 0, W, H);
    const radG = g.createRadialGradient(96, 86, 8, 96, 86, 108);
    radG.addColorStop(0, pal.accent + '66'); radG.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = radG; g.fillRect(0, 0, W, H);

    // Bokeh starlight motes
    for (let i = 0; i < 22; i++) {
      g.fillStyle = i % 2 === 0 ? pal.hairHi + '55' : '#ffffff44';
      g.beginPath(); g.arc(rnd() * W, rnd() * H, 1.2 + rnd() * 2.8, 0, Math.PI * 2); g.fill();
    }

    // Back motif (wings / halo / flowing ribbons)
    g.save(); g.translate(96, 118);
    if (pal.motif === 'halo') {
      g.strokeStyle = pal.accent; g.lineWidth = 3;
      g.beginPath(); g.arc(0, -48, 44, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#ffffff88'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, -48, 36, 0, Math.PI * 2); g.stroke();
    } else if (pal.motif === 'wings') {
      [-1, 1].forEach(d => {
        const wG = g.createLinearGradient(0, -40, d * 78, 30);
        wG.addColorStop(0, pal.accent + 'cc'); wG.addColorStop(1, pal.outfit + '88');
        paintShadedPoly(g, [[d*12,-14],[d*76,-64],[d*64,-12],[d*84,12],[d*42,30],[d*14,14]], wG, pal.hairHi, 1.4);
      });
    } else if (pal.motif === 'ribbons') {
      [-1, 1].forEach(d => {
        g.strokeStyle = pal.accent; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(d * 18, 12); g.bezierCurveTo(d * 68, -28, d * 76, 36, d * 44, 88); g.stroke();
      });
    }

    // Layered flowing anime back-hair
    const hG = g.createLinearGradient(0, -82, 0, 88);
    hG.addColorStop(0, pal.hairHi); hG.addColorStop(0.45, pal.hair); hG.addColorStop(1, '#120b1c');
    paintShadedPoly(g, [[-34,-54],[0,-84],[34,-54],[54,32],[36,88],[0,72],[-36,88],[-54,32]], hG, '#09070f', 1.6);

    // Stylish fantasy corset / battle-mage silhouette
    const outG = g.createLinearGradient(-34, 10, 34, 120);
    outG.addColorStop(0, pal.outfit); outG.addColorStop(1, '#09070f');
    paintShadedPoly(g, [[-18,4],[18,4],[46,120],[-46,120]], outG, pal.accent, 1.5);
    // Neck, shoulders & collarbone highlight
    g.fillStyle = pal.skin;
    paintShadedPoly(g, [[-22,6],[0,-6],[22,6],[14,26],[0,32],[-14,26]], pal.skin, null, 0);
    paintShadedPoly(g, [[-6,-22],[6,-22],[7,6],[-7,6]], pal.skin, null, 0);
    // Corset waist & glowing gem brooch
    paintShadedPoly(g, [[-24,22],[24,22],[18,74],[-18,74]], '#0f0b18', pal.accent, 1.4);
    g.fillStyle = pal.accent; g.beginPath(); g.arc(0, 26, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-1.5, 24.5, 2, 0, Math.PI * 2); g.fill();

    // Anime face & chin contour
    paintShadedPoly(g, [[-22,-48],[0,-60],[22,-48],[20,-18],[0,-6],[-20,-18]], pal.skin, '#9d6b66', 1.1);
    // Subtle anime blush
    g.fillStyle = 'rgba(244,114,182,0.32)';
    g.beginPath(); g.ellipse(-12, -22, 5.5, 2.8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(12, -22, 5.5, 2.8, 0, 0, Math.PI * 2); g.fill();

    // Expressive glowing anime eyes with eyelashes & specular highlights
    [-10, 10].forEach(ex => {
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(ex, -31, 6.2, 5.2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = pal.eyes;
      g.beginPath(); g.ellipse(ex, -30.5, 4.2, 4.6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#09070f';
      g.beginPath(); g.arc(ex, -30.5, 2.1, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(ex - 1.6, -32.2, 1.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ex + 1.4, -28.8, 0.8, 0, Math.PI * 2); g.fill();
      // Upper lash line
      g.strokeStyle = '#181024'; g.lineWidth = 2.2;
      g.beginPath(); g.arc(ex, -31, 6.5, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    });
    // Delicate nose & soft smile
    g.fillStyle = '#a1625f'; g.fillRect(-0.8, -22, 1.6, 2);
    g.strokeStyle = '#be6e70'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, -17, 4.2, 0.2, Math.PI - 0.2); g.stroke();

    // Front bangs & side-locks
    paintShadedPoly(g, [[-26,-44],[-16,-68],[0,-74],[16,-68],[26,-44],[14,-44],[6,-34],[0,-48],[-6,-32],[-14,-46]], hG, '#09070f', 1.3);
    paintShadedPoly(g, [[-28,-46],[-20,-42],[-22,12],[-34,4]], hG, '#09070f', 1.2);
    paintShadedPoly(g, [[28,-46],[20,-42],[22,12],[34,4]], hG, '#09070f', 1.2);

    // Head motif (horns / fox ears / blood crown)
    if (pal.motif === 'horns') {
      [-1, 1].forEach(d => paintShadedPoly(g, [[d*14,-56],[d*32,-88],[d*24,-50]], pal.accent, '#09070f', 1.4));
    } else if (pal.motif === 'fox') {
      [-1, 1].forEach(d => {
        paintShadedPoly(g, [[d*10,-58],[d*28,-90],[d*28,-50]], pal.hair, '#09070f', 1.4);
        paintShadedPoly(g, [[d*14,-58],[d*25,-80],[d*25,-54]], '#fbcfe8', null, 0);
      });
    } else if (pal.motif === 'crown') {
      paintShadedPoly(g, [[-18,-58],[-22,-78],[-8,-66],[0,-84],[8,-66],[22,-78],[18,-58]], pal.accent, '#09070f', 1.4);
    }

    g.restore();
    petPortraits.set(petId, c);
    return c;
  }

  function getPetCompanion(petId) {
    if (petCompanions.has(petId)) return petCompanions.get(petId);
    const pet = PACTSPIRITS[petId] || Object.values(PACTSPIRITS)[0];
    const pal = pet.pal;
    const { canvas: c, ctx: g } = makeOffscreen(64, 64);
    g.translate(32, 32);
    const gl = g.createRadialGradient(0, 0, 4, 0, 0, 28);
    gl.addColorStop(0, pal.accent + 'cc'); gl.addColorStop(0.55, pal.hair + '55'); gl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
    // Chibi spirit orb + hair + eyes
    g.fillStyle = pal.hair; g.beginPath(); g.arc(0, -1, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal.skin; g.beginPath(); g.arc(0, 1, 9.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal.eyes; g.fillRect(-5, -1, 3, 3.5); g.fillRect(2, -1, 3, 3.5);
    g.strokeStyle = pal.accent; g.lineWidth = 1.6;
    g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.stroke();
    petCompanions.set(petId, c);
    return c;
  }

  return {
    getHero: paintHero,
    enemySprite,
    getProp(type, variant = 'default') { return paintProp(type, variant); },
    getGlow(color, alpha = 0.5, size = 128) { return bakeRadialGlow(color, alpha, size); },
    getPetPortrait,
    getPetCompanion
  };
})();

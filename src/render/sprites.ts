import { BIOMES, biomeTheme } from '../data/biomes';
import { TILE_SIZE } from '../data/constants';

import { PACTSPIRITS } from '../data/pactspirits';



export const SpriteBank = (() => {
  const heroes = new Map();
  const enemies = new Map();
  const enemyFlashes = new Map();
  const bosses = new Map();
  const bossFlashes = new Map();
  const props = new Map();
  const biomeTiles = new Map();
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

  function paintHero(classId) {
    const S = 128;
    const bodyObj = makeOffscreen(S, S), capeObj = makeOffscreen(S, S), weapObj = makeOffscreen(S, S), offObj = makeOffscreen(S, S);
    const bg = bodyObj.ctx, cg = capeObj.ctx, wg = weapObj.ctx, og = offObj.ctx;
    bg.translate(64, 68);
    cg.translate(64, 68);
    wg.translate(22, 64);
    og.translate(64, 68);

    const drawLegsAndBoots = (bootCol, trimCol) => {
      [-11, 11].forEach((lx) => {
        const lg = bg.createLinearGradient(lx - 6, 10, lx + 6, 36);
        lg.addColorStop(0, '#1e2430'); lg.addColorStop(1, bootCol);
        paintShadedPoly(bg, [[lx-6,12],[lx+6,12],[lx+7,32],[lx+10,36],[lx-7,36],[lx-6,28]], lg, '#090b10', 1.5);
        bg.strokeStyle = trimCol; bg.lineWidth = 1.2;
        bg.beginPath(); bg.moveTo(lx-5, 22); bg.lineTo(lx+5, 22); bg.stroke();
      });
    };

    if (classId === 'berserker') {
      // Tattered crimson war-cloak
      const cGrad = cg.createLinearGradient(0, -18, 0, 42);
      cGrad.addColorStop(0, '#7f1d1d'); cGrad.addColorStop(0.6, '#450a0a'); cGrad.addColorStop(1, '#1f0606');
      paintShadedPoly(cg, [[-18,-14],[18,-14],[26,30],[14,40],[4,32],[-6,41],[-18,33],[-25,28]], cGrad, '#090b10', 1.6);

      drawLegsAndBoots('#3b2219', '#9a3412');
      // Scarred iron breastplate
      const torsoG = bg.createLinearGradient(-20, -18, 20, 18);
      torsoG.addColorStop(0, '#64748b'); torsoG.addColorStop(0.5, '#334155'); torsoG.addColorStop(1, '#1e293b');
      paintShadedPoly(bg, [[-18,-16],[18,-16],[15,16],[-15,16]], torsoG, '#0b0e14', 1.8);
      // Crimson belt & iron buckle
      paintShadedPoly(bg, [[-16,9],[16,9],[15,16],[-15,16]], '#7f1d1d', '#090b10', 1.3);
      paintShadedPoly(bg, [[-5,8],[5,8],[5,17],[-5,17]], '#d97706', '#090b10', 1.2);
      // Chest scars / rim light
      bg.strokeStyle = 'rgba(248,113,113,0.45)'; bg.lineWidth = 1.4;
      bg.beginPath(); bg.moveTo(-8, -8); bg.lineTo(7, 4); bg.stroke();

      // Spiked iron pauldrons
      [-1, 1].forEach(dir => {
        const pg = bg.createRadialGradient(dir*18, -14, 2, dir*18, -12, 16);
        pg.addColorStop(0, '#94a3b8'); pg.addColorStop(0.6, '#475569'); pg.addColorStop(1, '#1e293b');
        paintShadedPoly(bg, [[dir*10,-20],[dir*26,-16],[dir*28,-4],[dir*14,-2]], pg, '#090b10', 1.6);
        paintShadedPoly(bg, [[dir*20,-18],[dir*30,-28],[dir*25,-12]], '#cbd5e1', '#090b10', 1.2);
      });

      // Horned War-Helm
      const hg = bg.createLinearGradient(-12, -38, 12, -16);
      hg.addColorStop(0, '#94a3b8'); hg.addColorStop(0.5, '#475569'); hg.addColorStop(1, '#1e293b');
      paintShadedPoly(bg, [[-12,-34],[0,-40],[12,-34],[13,-18],[0,-13],[-13,-18]], hg, '#090b10', 1.7);
      // Horns
      [-1, 1].forEach(d => {
        const hornG = bg.createLinearGradient(d*10, -30, d*26, -48);
        hornG.addColorStop(0, '#78716c'); hornG.addColorStop(1, '#fef3c7');
        paintShadedPoly(bg, [[d*10,-32],[d*24,-48],[d*20,-34],[d*11,-24]], hornG, '#090b10', 1.3);
      });
      // Visor slit + furious glowing eyes
      paintShadedPoly(bg, [[-9,-25],[9,-25],[7,-20],[-7,-20]], '#05070b', null, 0);
      bg.fillStyle = '#fb923c';
      bg.fillRect(-6, -24, 4, 2.5); bg.fillRect(2, -24, 4, 2.5);

      // Weapon: Heavy Twin-Bladed Molten Battleaxe (oriented along +X from grip at (22,64))
      const haftG = wg.createLinearGradient(0, -4, 72, 4);
      haftG.addColorStop(0, '#451a03'); haftG.addColorStop(0.6, '#78350f'); haftG.addColorStop(1, '#94a3b8');
      paintShadedPoly(wg, [[-6,-3],[78,-2],[78,2],[-6,3]], haftG, '#090b10', 1.4);
      // Twin crescent axe blades
      [-1, 1].forEach(d => {
        const bladeG = wg.createLinearGradient(52, d*4, 76, d*28);
        bladeG.addColorStop(0, '#334155'); bladeG.addColorStop(0.65, '#94a3b8'); bladeG.addColorStop(1, '#f8fafc');
        paintShadedPoly(wg, [[50,d*2],[62,d*16],[78,d*28],[84,d*14],[76,d*2]], bladeG, '#090b10', 1.5);
        wg.strokeStyle = 'rgba(249,115,22,0.85)'; wg.lineWidth = 1.6;
        wg.beginPath(); wg.moveTo(58, d*6); wg.lineTo(75, d*22); wg.stroke();
      });
    } else if (classId === 'ranger') {
      // Emerald hooded cloak
      const cGrad = cg.createLinearGradient(0, -18, 0, 42);
      cGrad.addColorStop(0, '#14532d'); cGrad.addColorStop(0.6, '#064e3b'); cGrad.addColorStop(1, '#022c22');
      paintShadedPoly(cg, [[-16,-14],[16,-14],[22,32],[8,38],[0,31],[-10,39],[-21,31]], cGrad, '#090b10', 1.6);
      // Quiver on back
      paintShadedPoly(cg, [[-16,-24],[-8,-26],[-4,-4],[-12,-2]], '#78350f', '#090b10', 1.3);
      [-15,-12,-9].forEach(qx => {
        cg.strokeStyle = '#e2e8f0'; cg.lineWidth = 1.4;
        cg.beginPath(); cg.moveTo(qx, -25); cg.lineTo(qx-3, -34); cg.stroke();
        cg.fillStyle = '#4ade80'; cg.fillRect(qx-4, -36, 3, 4);
      });

      drawLegsAndBoots('#27272a', '#65a30d');
      // Leather brigandine
      const torsoG = bg.createLinearGradient(-15, -16, 15, 16);
      torsoG.addColorStop(0, '#3f6212'); torsoG.addColorStop(0.55, '#1e3a2f'); torsoG.addColorStop(1, '#18181b');
      paintShadedPoly(bg, [[-15,-16],[15,-16],[12,15],[-12,15]], torsoG, '#090b10', 1.6);
      // Bandolier & bronze clasp
      bg.strokeStyle = '#92400e'; bg.lineWidth = 4;
      bg.beginPath(); bg.moveTo(-12, -14); bg.lineTo(12, 13); bg.stroke();
      bg.fillStyle = '#fbbf24'; bg.beginPath(); bg.arc(0, 0, 3.2, 0, Math.PI*2); bg.fill();
      // Bronze asymmetric shoulder guard
      paintShadedPoly(bg, [[-19,-18],[-7,-17],[-10,-5],[-21,-8]], '#b45309', '#090b10', 1.4);

      // Emerald hood & shadowed face
      const hoodG = bg.createRadialGradient(0, -28, 3, 0, -26, 18);
      hoodG.addColorStop(0, '#22c55e'); hoodG.addColorStop(0.65, '#14532d'); hoodG.addColorStop(1, '#052e16');
      paintShadedPoly(bg, [[-14,-22],[-11,-36],[0,-42],[11,-36],[14,-22],[8,-15],[-8,-15]], hoodG, '#090b10', 1.6);
      paintShadedPoly(bg, [[-8,-28],[8,-28],[7,-18],[-7,-18]], '#090d0b', null, 0);
      bg.fillStyle = '#86efac';
      bg.fillRect(-5, -24, 3, 2); bg.fillRect(2, -24, 3, 2);

      // Weapon: Ornate Recurve Warbow + Nocked Luminous Arrow
      wg.strokeStyle = '#a16207'; wg.lineWidth = 4.2; wg.lineCap = 'round';
      wg.beginPath();
      wg.moveTo(24, -34);
      wg.bezierCurveTo(46, -24, 52, -8, 48, 0);
      wg.bezierCurveTo(52, 8, 46, 24, 24, 34);
      wg.stroke();
      wg.strokeStyle = '#fde68a'; wg.lineWidth = 1.6;
      wg.beginPath();
      wg.moveTo(26, -32);
      wg.bezierCurveTo(44, -22, 49, -6, 46, 0);
      wg.bezierCurveTo(49, 6, 44, 22, 26, 32);
      wg.stroke();
      // Bowstring
      wg.strokeStyle = 'rgba(226,232,240,0.75)'; wg.lineWidth = 1.2;
      wg.beginPath(); wg.moveTo(24, -33); wg.lineTo(14, 0); wg.lineTo(24, 33); wg.stroke();
      // Nocked glowing arrow
      wg.strokeStyle = '#e2e8f0'; wg.lineWidth = 2;
      wg.beginPath(); wg.moveTo(14, 0); wg.lineTo(68, 0); wg.stroke();
      paintShadedPoly(wg, [[66,-4],[78,0],[66,4]], '#38bdf8', '#0284c7', 1);
    } else if (classId === 'elementalist') {
      // Flowing midnight-blue & gold arcane mantle
      const cGrad = cg.createLinearGradient(0, -18, 0, 44);
      cGrad.addColorStop(0, '#1d4ed8'); cGrad.addColorStop(0.55, '#1e1b4b'); cGrad.addColorStop(1, '#090d24');
      paintShadedPoly(cg, [[-17,-14],[17,-14],[24,34],[10,43],[0,37],[-10,43],[-24,34]], cGrad, '#090b10', 1.6);
      cg.strokeStyle = '#fbbf24'; cg.lineWidth = 1.3;
      cg.beginPath(); cg.moveTo(-18, 30); cg.lineTo(0, 35); cg.lineTo(18, 30); cg.stroke();

      drawLegsAndBoots('#1e1b4b', '#eab308');
      // Gilded arcane robes
      const robeG = bg.createLinearGradient(-16, -18, 16, 26);
      robeG.addColorStop(0, '#0284c7'); robeG.addColorStop(0.5, '#1e3a8a'); robeG.addColorStop(1, '#0f172a');
      paintShadedPoly(bg, [[-15,-16],[15,-16],[18,26],[0,30],[-18,26]], robeG, '#090b10', 1.7);
      // Gold rune stole
      paintShadedPoly(bg, [[-5,-16],[5,-16],[7,22],[0,26],[-7,22]], '#b45309', '#fef08a', 1.1);
      // Glowing rune shoulders
      [-1, 1].forEach(d => {
        paintShadedPoly(bg, [[d*8,-18],[d*23,-22],[d*21,-7],[d*10,-6]], '#1e3a8a', '#facc15', 1.4);
        bg.fillStyle = '#38bdf8'; bg.beginPath(); bg.arc(d*16, -14, 3, 0, Math.PI*2); bg.fill();
      });

      // Celestial Circlet & Luminous Eyes
      const headG = bg.createRadialGradient(0, -27, 2, 0, -27, 13);
      headG.addColorStop(0, '#fed7aa'); headG.addColorStop(1, '#9a6b4c');
      bg.fillStyle = headG; bg.beginPath(); bg.arc(0, -26, 10.5, 0, Math.PI*2); bg.fill();
      bg.strokeStyle = '#090b10'; bg.lineWidth = 1.5; bg.stroke();
      // Hair & crown circlet
      paintShadedPoly(bg, [[-11,-28],[-8,-39],[0,-43],[8,-39],[11,-28],[7,-32],[-7,-32]], '#1e293b', '#090b10', 1.3);
      paintShadedPoly(bg, [[-11,-30],[0,-36],[11,-30],[8,-27],[0,-31],[-8,-27]], '#facc15', '#78350f', 1.1);
      bg.fillStyle = '#38bdf8'; bg.beginPath(); bg.arc(0, -34, 2.8, 0, Math.PI*2); bg.fill();
      bg.fillStyle = '#7dd3fc';
      bg.fillRect(-5, -26, 3, 2); bg.fillRect(2, -26, 3, 2);

      // Weapon: Twisted Obsidian-Gold Staff with Radiant Crystal Focus
      const stG = wg.createLinearGradient(0, -3, 66, 3);
      stG.addColorStop(0, '#27272a'); stG.addColorStop(0.7, '#52525b'); stG.addColorStop(1, '#f59e0b');
      paintShadedPoly(wg, [[-8,-2.5],[60,-2.5],[60,2.5],[-8,2.5]], stG, '#090b10', 1.4);
      // Gold crescent cradle
      wg.strokeStyle = '#fbbf24'; wg.lineWidth = 2.6;
      wg.beginPath(); wg.arc(68, 0, 12, Math.PI*0.35, Math.PI*1.65); wg.stroke();
      // Radiant arcane crystal
      const crG = wg.createRadialGradient(72, 0, 1, 72, 0, 12);
      crG.addColorStop(0, '#ffffff'); crG.addColorStop(0.45, '#38bdf8'); crG.addColorStop(1, '#1d4ed8');
      paintShadedPoly(wg, [[65,0],[74,-9],[84,0],[74,9]], crG, '#bae6fd', 1.2);
    } else if (classId === 'assassin') {
      // Assassin: Shadow-violet cowl, trailing scarf, twin curved daggers
      const cGrad = cg.createLinearGradient(0, -18, 0, 44);
      cGrad.addColorStop(0, '#581c87'); cGrad.addColorStop(0.55, '#2e1065'); cGrad.addColorStop(1, '#090514');
      paintShadedPoly(cg, [[-14,-14],[14,-14],[22,36],[6,44],[-4,32],[-16,42],[-23,30]], cGrad, '#090b10', 1.5);

      drawLegsAndBoots('#18181b', '#9333ea');
      // Fitted shadow leather armor
      const torsoG = bg.createLinearGradient(-14, -16, 14, 16);
      torsoG.addColorStop(0, '#3b0764'); torsoG.addColorStop(0.5, '#1e1b2e'); torsoG.addColorStop(1, '#09090b');
      paintShadedPoly(bg, [[-14,-16],[14,-16],[11,15],[-11,15]], torsoG, '#090b10', 1.6);
      // Purple sash & throwing knives
      paintShadedPoly(bg, [[-12,7],[12,7],[11,14],[-11,14]], '#7e22ce', '#090b10', 1.2);
      // Jagged vambraces/pauldrons
      [-1, 1].forEach(d => {
        paintShadedPoly(bg, [[d*9,-17],[d*22,-21],[d*19,-6],[d*10,-7]], '#27272a', '#a855f7', 1.3);
      });
      // Shadow Cowl & Mask
      const cowlG = bg.createRadialGradient(0, -28, 2, 0, -26, 17);
      cowlG.addColorStop(0, '#6b21a8'); cowlG.addColorStop(0.7, '#2e1065'); cowlG.addColorStop(1, '#090514');
      paintShadedPoly(bg, [[-13,-22],[-10,-37],[0,-43],[10,-37],[13,-22],[7,-14],[-7,-14]], cowlG, '#090b10', 1.6);
      paintShadedPoly(bg, [[-8,-28],[8,-28],[7,-18],[-7,-18]], '#050508', null, 0);
      bg.fillStyle = '#e879f9';
      bg.fillRect(-6, -24, 4, 2); bg.fillRect(2, -24, 4, 2);

      // Weapon: Twin Curved Venom/Shadow Daggers
      [-7, 9].forEach((dy, idx) => {
        const dg = wg.createLinearGradient(12, dy, 58, dy + (idx===0?-6:6));
        dg.addColorStop(0, '#334155'); dg.addColorStop(0.5, '#c084fc'); dg.addColorStop(1, '#f5d0fe');
        paintShadedPoly(wg, [[4,dy-2],[16,dy-2],[16,dy+2],[4,dy+2]], '#a855f7', '#090b10', 1.1);
        paintShadedPoly(wg, [[16,dy-3],[44,dy-5],[58,dy+(idx===0?-1:2)],[40,dy+4],[16,dy+3]], dg, '#090b10', 1.3);
      });
    } else if (classId === 'druid') {
      // Radiant gilded cape
      const cGrad = cg.createLinearGradient(0, -18, 0, 44);
      cGrad.addColorStop(0, '#f59e0b'); cGrad.addColorStop(0.6, '#92400e'); cGrad.addColorStop(1, '#451a03');
      paintShadedPoly(cg, [[-17,-14],[17,-14],[24,33],[0,40],[-24,33]], cGrad, '#090b10', 1.6);

      drawLegsAndBoots('#451a03', '#fbbf24');
      const plateG = bg.createLinearGradient(-18, -18, 18, 20);
      plateG.addColorStop(0, '#fef08a'); plateG.addColorStop(0.45, '#f59e0b'); plateG.addColorStop(1, '#78350f');
      paintShadedPoly(bg, [[-17,-16],[17,-16],[14,17],[-14,17]], plateG, '#090b10', 1.7);
      // Radiant Sun Emblem & Pauldrons
      bg.fillStyle = '#fffbeb'; bg.beginPath(); bg.arc(0, -1, 5, 0, Math.PI*2); bg.fill();
      [-1, 1].forEach(d => paintShadedPoly(bg, [[d*9,-19],[d*25,-22],[d*23,-6],[d*11,-6]], '#f59e0b', '#090b10', 1.4));
      // Winged Templar Greathelm
      paintShadedPoly(bg, [[-12,-35],[0,-42],[12,-35],[12,-17],[0,-13],[-12,-17]], plateG, '#090b10', 1.6);
      [-1, 1].forEach(d => paintShadedPoly(bg, [[d*11,-32],[d*22,-46],[d*16,-25]], '#fef08a', '#090b10', 1.2));
      bg.fillStyle = '#38bdf8'; bg.fillRect(-5, -26, 3.5, 2.2); bg.fillRect(1.5, -26, 3.5, 2.2);

      // Weapon: Radiant Gilded Warhammer
      paintShadedPoly(wg, [[-6,-2.5],[68,-2.5],[68,2.5],[-6,2.5]], '#78350f', '#090b10', 1.3);
      paintShadedPoly(wg, [[52,-18],[76,-16],[76,16],[52,18]], '#fbbf24', '#090b10', 1.5);
      wg.fillStyle = '#fef08a'; wg.fillRect(60, -12, 8, 24);
    } else if (classId === 'witch') {
      // Occult tattered violet death-shroud
      const cGrad = cg.createLinearGradient(0, -18, 0, 46);
      cGrad.addColorStop(0, '#581c87'); cGrad.addColorStop(0.55, '#1e1b2e'); cGrad.addColorStop(1, '#050508');
      paintShadedPoly(cg, [[-16,-14],[16,-14],[24,34],[10,44],[0,32],[-10,44],[-24,34]], cGrad, '#090b10', 1.6);

      drawLegsAndBoots('#09090b', '#a855f7');
      const robeG = bg.createLinearGradient(-15, -18, 15, 26);
      robeG.addColorStop(0, '#4c1d95'); robeG.addColorStop(0.55, '#1f1235'); robeG.addColorStop(1, '#09050f');
      paintShadedPoly(bg, [[-15,-16],[15,-16],[18,26],[0,30],[-18,26]], robeG, '#090b10', 1.6);
      // Bone ribcage & skull clasp
      [-7,-1,5].forEach(ry => { bg.strokeStyle='#e2e8f0'; bg.lineWidth=2; bg.beginPath(); bg.moveTo(-9,ry); bg.lineTo(9,ry); bg.stroke(); });
      // Horned Skull Hood
      paintShadedPoly(bg, [[-13,-22],[-11,-38],[0,-44],[11,-38],[13,-22],[7,-14],[-7,-14]], '#1e1b2e', '#a855f7', 1.5);
      [-1, 1].forEach(d => paintShadedPoly(bg, [[d*9,-35],[d*20,-50],[d*14,-28]], '#e2e8f0', '#090b10', 1.2));
      bg.fillStyle = '#c084fc'; bg.fillRect(-5.5, -25, 3.5, 2.2); bg.fillRect(2, -25, 3.5, 2.2);

      // Weapon: Occult Bone Reaper Scythe
      paintShadedPoly(wg, [[-6,-2],[70,-2],[70,2],[-6,2]], '#334155', '#090b10', 1.3);
      paintShadedPoly(wg, [[60,-2],[78,-2],[74,26],[52,38],[64,12]], '#e2e8f0', '#a855f7', 1.4);
    }

    const res = { body: bodyObj.canvas, cape: capeObj.canvas, weapon: weapObj.canvas, offhand: offObj.canvas, size: S };
    heroes.set(classId, res);
    return res;
  }

  function paintEnemy(type, frame = 0) {
    const S = 128;
    const { canvas: c, ctx: g } = makeOffscreen(S, S);
    g.translate(64, 68);

    if (type === 'vanguard') {
      // Armored skeletal/iron knight with battered kite shield & notched broadsword
      const armorG = g.createLinearGradient(-16, -20, 16, 28);
      armorG.addColorStop(0, '#64748b'); armorG.addColorStop(0.55, '#334155'); armorG.addColorStop(1, '#0f172a');
      paintShadedPoly(g, [[-15,-16],[15,-16],[13,20],[-13,20]], armorG, '#07090f', 1.7);
      // Pauldrons
      [-1,1].forEach(d => paintShadedPoly(g, [[d*9,-18],[d*23,-14],[d*21,-3],[d*11,-4]], '#475569', '#07090f', 1.5));
      // Greathelm
      paintShadedPoly(g, [[-10,-36],[0,-41],[10,-36],[11,-19],[-11,-19]], '#475569', '#07090f', 1.6);
      g.fillStyle = '#38bdf8'; g.fillRect(-6, -28, 4, 2.5); g.fillRect(2, -28, 4, 2.5);
      // Kite shield (left)
      const shG = g.createLinearGradient(-28, -10, -8, 22);
      shG.addColorStop(0, '#475569'); shG.addColorStop(1, '#1e293b');
      paintShadedPoly(g, [[-28,-10],[-10,-12],[-10,12],[-19,24],[-28,12]], shG, '#94a3b8', 1.6);
      // Broadsword (right)
      paintShadedPoly(g, [[18,-2],[24,-2],[26,-36],[21,-42],[16,-36]], '#cbd5e1', '#07090f', 1.4);
      paintShadedPoly(g, [[13,-4],[29,-4],[29,0],[13,0]], '#92400e', '#07090f', 1.2);
    } else if (type === 'archer') {
      // Hooded shadow marksman with drawn longbow
      paintShadedPoly(g, [[-14,-16],[14,-16],[18,28],[0,32],[-18,28]], '#1e293b', '#07090f', 1.6);
      paintShadedPoly(g, [[-12,-22],[-9,-37],[0,-42],[9,-37],[12,-22],[7,-16],[-7,-16]], '#334155', '#07090f', 1.5);
      g.fillStyle = '#07090f'; g.fillRect(-7, -28, 14, 8);
      g.fillStyle = '#fb7185'; g.fillRect(-5, -26, 3, 2.5); g.fillRect(2, -26, 3, 2.5);
      // Longbow on right
      g.strokeStyle = '#92400e'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(14, -30); g.quadraticCurveTo(34, 0, 14, 30); g.stroke();
      g.strokeStyle = '#cbd5e1'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(14, -29); g.lineTo(6, 0); g.lineTo(14, 29); g.stroke();
      g.strokeStyle = '#fb7185'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(6, 0); g.lineTo(36, 0); g.stroke();
    } else if (type === 'cultist') {
      // Tall pointed crimson-violet cowl, occult robes & glowing staff
      const robeG = g.createLinearGradient(0, -18, 0, 34);
      robeG.addColorStop(0, '#6b21a8'); robeG.addColorStop(0.5, '#3b0764'); robeG.addColorStop(1, '#1e0533');
      paintShadedPoly(g, [[-16,-14],[16,-14],[22,32],[0,36],[-22,32]], robeG, '#07090f', 1.6);
      paintShadedPoly(g, [[-12,-18],[-7,-46],[0,-52],[7,-46],[12,-18]], '#581c87', '#07090f', 1.6);
      g.fillStyle = '#07090f'; g.fillRect(-6, -28, 12, 8);
      g.fillStyle = '#f43f5e'; g.fillRect(-4, -25, 2.8, 2.5); g.fillRect(1.5, -25, 2.8, 2.5);
      // Occult staff + floating censer orb
      paintShadedPoly(g, [[20,-34],[24,-34],[24,32],[20,32]], '#451a03', '#07090f', 1.2);
      const orbG = g.createRadialGradient(22, -40, 1, 22, -40, 9);
      orbG.addColorStop(0, '#fff'); orbG.addColorStop(0.5, '#f43f5e'); orbG.addColorStop(1, 'rgba(244,63,94,0)');
      g.fillStyle = orbG; g.beginPath(); g.arc(22, -40, 9, 0, Math.PI*2); g.fill();
    } else if (type === 'bats') {
      // Scalloped demonic wings (2 frames)
      const wingLift = frame === 0 ? -18 : 10;
      const wingDrop = frame === 0 ? 8 : 22;
      const wG = g.createLinearGradient(-44, -20, 44, 20);
      wG.addColorStop(0, '#450a0a'); wG.addColorStop(0.5, '#7f1d1d'); wG.addColorStop(1, '#450a0a');
      [-1, 1].forEach(d => {
        paintShadedPoly(g, [
          [d*6,-6],[d*24,wingLift-12],[d*44,wingLift],[d*36,wingDrop],[d*24,wingDrop-6],[d*14,wingDrop+2],[d*6,8]
        ], wG, '#090508', 1.6);
      });
      // Fanged horned body
      paintShadedPoly(g, [[-9,-14],[0,-19],[9,-14],[10,8],[0,14],[-10,8]], '#27272a', '#07090f', 1.5);
      paintShadedPoly(g, [[-9,-14],[-14,-28],[-4,-18]], '#52525b', '#07090f', 1.2);
      paintShadedPoly(g, [[9,-14],[14,-28],[4,-18]], '#52525b', '#07090f', 1.2);
      g.fillStyle = '#facc15'; g.fillRect(-5, -9, 3, 3); g.fillRect(2, -9, 3, 3);
    } else if (type === 'golem') {
      // Craggy basalt boulder construct with glowing magma chest fissure
      const rockG = g.createLinearGradient(-28, -32, 28, 30);
      rockG.addColorStop(0, '#57534e'); rockG.addColorStop(0.5, '#292524'); rockG.addColorStop(1, '#1c1917');
      paintShadedPoly(g, [[-24,-22],[-10,-34],[12,-34],[26,-20],[22,18],[12,30],[-12,30],[-24,16]], rockG, '#090807', 1.8);
      // Heavy stone fists
      [-1, 1].forEach(d => paintShadedPoly(g, [[d*22,-8],[d*38,-4],[d*36,18],[d*20,16]], '#44403c', '#090807', 1.6));
      // Glowing magma fissures
      drawCracks(g, 0, -4, 18, 4, 412, '#f97316', 2.4);
      drawCracks(g, 0, -4, 15, 3, 412, '#fef08a', 1.0);
      g.fillStyle = '#fb923c'; g.fillRect(-7, -23, 4, 3); g.fillRect(3, -23, 4, 3);
    } else if (type === 'juggernaut') {
      // Massive spiked iron brute with furnace visor & colossal maul
      const jugG = g.createLinearGradient(-28, -30, 28, 30);
      jugG.addColorStop(0, '#52525b'); jugG.addColorStop(0.55, '#27272a'); jugG.addColorStop(1, '#09090b');
      paintShadedPoly(g, [[-26,-22],[0,-32],[26,-22],[28,16],[14,32],[-14,32],[-28,16]], jugG, '#050507', 1.9);
      // Spikes
      [-24, -12, 12, 24].forEach(sx => paintShadedPoly(g, [[sx-4,-22],[sx,-38],[sx+4,-22]], '#94a3b8', '#050507', 1.2));
      // Furnace grate visor
      paintShadedPoly(g, [[-11,-24],[11,-24],[9,-13],[-9,-13]], '#18181b', '#050507', 1.4);
      g.fillStyle = '#ef4444'; g.fillRect(-7, -20, 14, 3.5);
      // Colossal maul on right
      paintShadedPoly(g, [[22,-18],[40,-18],[40,2],[22,2]], '#3f3f46', '#050507', 1.6);
      paintShadedPoly(g, [[29,2],[33,2],[33,34],[29,34]], '#78350f', '#050507', 1.3);
    } else if (type === 'revenant') {
      // Levitating ethereal wraith with horned skull mask & ghostly claws
      const wG = g.createLinearGradient(0, -34, 0, 38);
      wG.addColorStop(0, '#0e7490'); wG.addColorStop(0.5, '#164e63'); wG.addColorStop(1, 'rgba(8,51,68,0.15)');
      paintShadedPoly(g, [[-16,-18],[16,-18],[24,26],[12,38],[0,28],[-10,39],[-24,24]], wG, '#22d3ee', 1.4);
      // Skull mask
      paintShadedPoly(g, [[-10,-36],[0,-42],[10,-36],[8,-18],[0,-14],[-8,-18]], '#cbd5e1', '#083344', 1.5);
      paintShadedPoly(g, [[-9,-34],[-18,-46],[-6,-38]], '#94a3b8', '#083344', 1.2);
      paintShadedPoly(g, [[9,-34],[18,-46],[6,-38]], '#94a3b8', '#083344', 1.2);
      g.fillStyle = '#22d3ee'; g.fillRect(-6, -29, 4, 3); g.fillRect(2, -29, 4, 3);
      // Claws
      [-1,1].forEach(d => {
        g.strokeStyle = '#67e8f9'; g.lineWidth = 2;
        for (let k=-1; k<=1; k++) { g.beginPath(); g.moveTo(d*14, -4+k*4); g.lineTo(d*28, 4+k*6); g.stroke(); }
      });
    } else if (type === 'stalker') {
      // Chitinous venomous beast with emerald eyes & scythe limbs
      const chG = g.createLinearGradient(-24, -20, 24, 24);
      chG.addColorStop(0, '#166534'); chG.addColorStop(0.55, '#14532d'); chG.addColorStop(1, '#052e16');
      [-1, 1].forEach(d => {
        paintShadedPoly(g, [[d*10,-8],[d*34,-20],[d*40,4],[d*26,12],[d*12,2]], '#15803d', '#041e0e', 1.5);
      });
      paintShadedPoly(g, [[-18,-18],[0,-28],[18,-18],[15,20],[0,28],[-15,20]], chG, '#041e0e', 1.7);
      // Mandibles & glowing eyes
      paintShadedPoly(g, [[-10,-22],[-14,-34],[-4,-26]], '#bef264', '#041e0e', 1.2);
      paintShadedPoly(g, [[10,-22],[14,-34],[4,-26]], '#bef264', '#041e0e', 1.2);
      g.fillStyle = '#4ade80';
      g.beginPath(); g.arc(-6, -16, 3, 0, Math.PI*2); g.arc(6, -16, 3, 0, Math.PI*2); g.fill();
    } else {
      // Weaver: Eldritch multi-eyed astral spider-horror with crimson-violet void sigil
      [-1, 1].forEach(d => {
        for (let k=0; k<3; k++) {
          const yOff = -12 + k*12;
          g.strokeStyle = '#3b0764'; g.lineWidth = 3.5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(d*10, yOff); g.lineTo(d*28, yOff-12); g.lineTo(d*40, yOff+10); g.stroke();
          g.strokeStyle = '#c084fc'; g.lineWidth = 1.2; g.stroke();
        }
      });
      const vG = g.createRadialGradient(0, 0, 2, 0, 0, 22);
      vG.addColorStop(0, '#581c87'); vG.addColorStop(0.65, '#1e1b4b'); vG.addColorStop(1, '#090514');
      paintShadedPoly(g, [[-16,-18],[0,-26],[16,-18],[18,12],[0,24],[-18,12]], vG, '#a855f7', 1.6);
      // Void sigil & 4 glowing eyes
      g.strokeStyle = '#f43f5e'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 2, 7, 0, Math.PI*2); g.stroke();
      g.fillStyle = '#fb7185';
      [[-6,-12],[6,-12],[-3,-16],[3,-16]].forEach(([ex,ey]) => { g.beginPath(); g.arc(ex, ey, 2.2, 0, Math.PI*2); g.fill(); });
    }

    const key = `${type}_${frame}`;
    enemies.set(key, c);
    enemyFlashes.set(key, bakeWhiteMask(c));
    return c;
  }

  function paintBoss(biomeId) {
    const theme = biomeTheme(biomeId);
    const S = 256;
    const { canvas: c, ctx: g } = makeOffscreen(S, S);
    g.translate(128, 134);

    if (theme === 'runes') {
      // Malakor, Bone Sovereign — Crowned Lich-King with ossuary cloak, cyan phylactery & soul-scythe
      const cloakG = g.createLinearGradient(0, -60, 0, 95);
      cloakG.addColorStop(0, '#1e293b'); cloakG.addColorStop(0.5, '#0f172a'); cloakG.addColorStop(1, '#020617');
      paintShadedPoly(g, [[-44,-40],[44,-40],[62,72],[30,94],[0,78],[-30,94],[-62,72]], cloakG, '#38bdf8', 2);
      // Bone-rib armor
      paintShadedPoly(g, [[-34,-34],[34,-34],[28,44],[-28,44]], '#334155', '#090b10', 2.4);
      for (let r = -20; r <= 24; r += 14) {
        paintShadedPoly(g, [[-28,r],[-8,r+4],[-10,r+11],[-30,r+7]], '#e2e8f0', '#090b10', 1.4);
        paintShadedPoly(g, [[28,r],[8,r+4],[10,r+11],[30,r+7]], '#e2e8f0', '#090b10', 1.4);
      }
      // Cyan phylactery core
      const phG = g.createRadialGradient(0, -2, 2, 0, -2, 18);
      phG.addColorStop(0, '#ffffff'); phG.addColorStop(0.4, '#38bdf8'); phG.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = phG; g.beginPath(); g.arc(0, -2, 18, 0, Math.PI*2); g.fill();
      // Skull & Sovereign Crown
      paintShadedPoly(g, [[-20,-74],[0,-84],[20,-74],[16,-40],[0,-32],[-16,-40]], '#cbd5e1', '#090b10', 2);
      paintShadedPoly(g, [[-24,-74],[-28,-98],[-12,-84],[0,-104],[12,-84],[28,-98],[24,-74]], '#f59e0b', '#78350f', 1.8);
      g.fillStyle = '#38bdf8'; g.fillRect(-12, -62, 8, 5); g.fillRect(4, -62, 8, 5);
      // Towering Soul-Scythe (right)
      paintShadedPoly(g, [[50,-92],[57,-92],[57,88],[50,88]], '#475569', '#090b10', 1.8);
      const scG = g.createLinearGradient(54, -92, -16, -64);
      scG.addColorStop(0, '#38bdf8'); scG.addColorStop(0.6, '#e2e8f0'); scG.addColorStop(1, '#0284c7');
      paintShadedPoly(g, [[54,-92],[8,-102],[-24,-78],[14,-74],[52,-76]], scG, '#090b10', 2);
    } else if (theme === 'magma') {
      // Ignis, Molten Colossus — Obsidian titan split by lava fissures + giant forge-hammer
      const bodyG = g.createLinearGradient(-56, -60, 56, 70);
      bodyG.addColorStop(0, '#44403c'); bodyG.addColorStop(0.5, '#1c1917'); bodyG.addColorStop(1, '#0c0a09');
      paintShadedPoly(g, [[-52,-46],[-24,-68],[24,-68],[52,-46],[46,56],[20,82],[-20,82],[-46,56]], bodyG, '#090807', 2.5);
      // Massive furnace pauldrons
      [-1,1].forEach(d => paintShadedPoly(g, [[d*30,-56],[d*72,-44],[d*66,-6],[d*34,-8]], '#292524', '#f97316', 2));
      // Incandescent lava fissures & furnace chest grate
      drawCracks(g, 0, 0, 44, 6, 701, '#ea580c', 4.2);
      drawCracks(g, 0, 0, 38, 5, 701, '#fef08a', 1.6);
      paintShadedPoly(g, [[-22,-18],[22,-18],[18,18],[-18,18]], '#f97316', '#1c1917', 2.5);
      [-12,-4,4,12].forEach(bx => { g.fillStyle = '#1c1917'; g.fillRect(bx-1.5, -18, 3, 36); });
      // Horned volcanic crown
      paintShadedPoly(g, [[-18,-76],[0,-88],[18,-76],[16,-50],[-16,-50]], '#292524', '#090807', 2);
      [-1,1].forEach(d => paintShadedPoly(g, [[d*14,-74],[d*38,-104],[d*28,-68]], '#f97316', '#090807', 1.6));
      g.fillStyle = '#fde047'; g.fillRect(-10, -68, 20, 5);
      // Giant forge hammer
      paintShadedPoly(g, [[56,-56],[94,-56],[94,-16],[56,-16]], '#57534e', '#f97316', 2);
      paintShadedPoly(g, [[72,-16],[78,-16],[78,84],[72,84]], '#451a03', '#090807', 1.8);
    } else if (theme === 'frost') {
      // Voryn, Frost Matriarch — Regal frost-queen wraith with glacier crown & ice-shard wings
      [-1, 1].forEach(d => {
        const iceG = g.createLinearGradient(0, -60, d*88, 20);
        iceG.addColorStop(0, 'rgba(186,230,253,0.85)'); iceG.addColorStop(1, 'rgba(14,116,144,0.65)');
        paintShadedPoly(g, [[d*18,-28],[d*78,-78],[d*54,-28],[d*92,-22],[d*52,8],[d*76,34],[d*22,22]], iceG, '#e0f2fe', 1.8);
      });
      const robeG = g.createLinearGradient(0, -40, 0, 90);
      robeG.addColorStop(0, '#0284c7'); robeG.addColorStop(0.55, '#1e3a8a'); robeG.addColorStop(1, 'rgba(12,74,110,0.2)');
      paintShadedPoly(g, [[-28,-38],[28,-38],[42,76],[16,92],[0,76],[-16,92],[-42,76]], robeG, '#7dd3fc', 2);
      // Glacier crown & regal mask
      paintShadedPoly(g, [[-16,-68],[0,-78],[16,-68],[13,-40],[0,-34],[-13,-40]], '#e0f2fe', '#0c4a6e', 1.8);
      paintShadedPoly(g, [[-20,-68],[-24,-96],[-8,-78],[0,-108],[8,-78],[24,-96],[20,-68]], '#7dd3fc', '#e0f2fe', 1.6);
      g.fillStyle = '#38bdf8'; g.fillRect(-9, -58, 6, 3.5); g.fillRect(3, -58, 6, 3.5);
      // Frozen Rune-Spear
      paintShadedPoly(g, [[46,-88],[52,-88],[52,82],[46,82]], '#bae6fd', '#0369a1', 1.5);
      paintShadedPoly(g, [[40,-84],[49,-114],[58,-84],[49,-74]], '#ffffff', '#38bdf8', 1.8);
    } else if (theme === 'moss') {
      // Xylar, Plague Weaver — Colossal arachnid abomination with toxic venom sacs & 6 armored legs
      [-1, 1].forEach(d => {
        for (let k=0; k<3; k++) {
          const y0 = -24 + k*24;
          paintShadedPoly(g, [[d*20,y0],[d*62,y0-32],[d*92,y0+18],[d*82,y0+24],[d*58,y0-18],[d*20,y0+10]], '#14532d', '#4ade80', 1.8);
        }
      });
      // Glowing toxic abdomen & bone-crested carapace
      const abdG = g.createRadialGradient(0, 26, 4, 0, 28, 46);
      abdG.addColorStop(0, '#a3e635'); abdG.addColorStop(0.55, '#15803d'); abdG.addColorStop(1, '#052e16');
      paintShadedPoly(g, [[-38,6],[0,-14],[38,6],[44,52],[0,78],[-44,52]], abdG, '#052e16', 2.2);
      paintShadedPoly(g, [[-28,-48],[0,-66],[28,-48],[30,4],[0,18],[-30,4]], '#1e293b', '#86efac', 2);
      // Venom fangs & 6 glowing eyes
      [-1,1].forEach(d => paintShadedPoly(g, [[d*12,-54],[d*24,-78],[d*6,-60]], '#bef264', '#052e16', 1.6));
      g.fillStyle = '#a3e635';
      [[-10,-46],[10,-46],[-16,-38],[16,-38],[-5,-36],[5,-36]].forEach(([ex,ey]) => { g.beginPath(); g.arc(ex, ey, 3.8, 0, Math.PI*2); g.fill(); });
    } else {
      // Citadel: Aurelion, Void Architect — Cosmic armored seraph-construct with halo & 4 levitating blades
      // Golden/crimson halo rings
      g.strokeStyle = '#fb7185'; g.lineWidth = 3.5;
      g.beginPath(); g.arc(0, -48, 44, Math.PI*0.85, Math.PI*2.15); g.stroke();
      g.strokeStyle = '#facc15'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, -48, 34, Math.PI*0.75, Math.PI*2.25); g.stroke();
      // Cosmic armored robes
      const arG = g.createLinearGradient(-44, -40, 44, 82);
      arG.addColorStop(0, '#881337'); arG.addColorStop(0.5, '#3b0764'); arG.addColorStop(1, '#090514');
      paintShadedPoly(g, [[-36,-44],[36,-44],[52,66],[0,92],[-52,66]], arG, '#fbbf24', 2);
      // Fractured crimson void core
      const vcG = g.createRadialGradient(0, 0, 2, 0, 0, 22);
      vcG.addColorStop(0, '#ffffff'); vcG.addColorStop(0.4, '#f43f5e'); vcG.addColorStop(1, 'rgba(244,63,94,0)');
      g.fillStyle = vcG; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI*2); g.fill();
      // Seraph helm
      paintShadedPoly(g, [[-18,-68],[0,-84],[18,-68],[14,-38],[0,-30],[-14,-38]], '#f59e0b', '#090514', 1.8);
      paintShadedPoly(g, [[-10,-58],[10,-58],[8,-46],[-8,-46]], '#090514', null, 0);
      g.fillStyle = '#fb7185'; g.fillRect(-6, -54, 12, 3.5);
      // 4 Levitating rune-blades
      [[-66,-36,-0.25],[66,-36,0.25],[-76,18,-0.5],[76,18,0.5]].forEach(([bx,by,ang]) => {
        g.save(); g.translate(bx, by); g.rotate(ang);
        paintShadedPoly(g, [[0,-26],[7,-6],[3,22],[-3,22],[-7,-6]], '#fda4af', '#881337', 1.6);
        g.restore();
      });
    }

    bosses.set(biomeId, c);
    bossFlashes.set(biomeId, bakeWhiteMask(c));
    return c;
  }

  function paintProp(type, variant = 'default') {
    const key = `${type}|${variant}`;
    if (props.has(key)) return props.get(key);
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
    } else if (type === 'shrine_active' || type === 'shrine_used') {
      const active = type === 'shrine_active';
      paintShadedPoly(g, [[-18,8],[18,8],[24,26],[-24,26]], '#334155', '#090b10', 1.6);
      paintShadedPoly(g, [[-12,-2],[12,-2],[16,12],[-16,12]], '#475569', '#090b10', 1.5);
      const crysG = g.createLinearGradient(0, -34, 0, 2);
      crysG.addColorStop(0, active ? '#e0f2fe' : '#64748b');
      crysG.addColorStop(1, active ? '#0284c7' : '#1e293b');
      paintShadedPoly(g, [[0,-36],[12,-14],[0,4],[-12,-14]], crysG, active ? '#7dd3fc' : '#475569', 1.6);
    } else if (type === 'brazier') {
      const col = variant && variant.startsWith('#') ? variant : '#f59e0b';
      paintShadedPoly(g, [[-14,2],[14,2],[10,16],[-10,16]], '#27272a', '#090b10', 1.6);
      paintShadedPoly(g, [[-18,-6],[18,-6],[14,4],[-14,4]], '#3f3f46', col, 1.4);
      g.fillStyle = col;
      g.beginPath(); g.ellipse(0, -5, 11, 4, 0, 0, Math.PI*2); g.fill();
    } else if (type === 'breach_hand') {
      // Reaching violet obsidian-crystal hand wreathed in rift energy
      const bhG = g.createLinearGradient(0, -34, 0, 22);
      bhG.addColorStop(0, '#e879f9'); bhG.addColorStop(0.5, '#7e22ce'); bhG.addColorStop(1, '#1e0533');
      paintShadedPoly(g, [[-10,22],[-13,4],[-19,-14],[-13,-18],[-8,-2],[-6,-28],[0,-31],[3,-4],[9,-27],[14,-22],[9,-1],[19,-11],[22,-5],[11,10],[10,22]], bhG, '#f5d0fe', 1.5);
      g.fillStyle = 'rgba(217,70,239,0.5)'; g.beginPath(); g.ellipse(0, 22, 16, 6, 0, 0, Math.PI*2); g.fill();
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
    } else if (type === 'ritual_altar') {
      // Tall blood-stained obsidian skull-and-rune totem
      paintShadedPoly(g, [[-20,16],[20,16],[26,28],[-26,28]], '#27272a', '#fb7185', 1.6);
      paintShadedPoly(g, [[-12,-22],[12,-22],[15,16],[-15,16]], '#18181b', '#e11d48', 1.6);
      paintShadedPoly(g, [[-9,-36],[0,-42],[9,-36],[7,-22],[-7,-22]], '#d6d3d1', '#090b10', 1.4);
      g.fillStyle = '#f43f5e'; g.fillRect(-5, -33, 3, 3); g.fillRect(2, -33, 3, 3);
      g.strokeStyle = '#fb7185'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-6, -10); g.lineTo(6, -10); g.moveTo(0, -16); g.lineTo(0, 6); g.stroke();
    } else if (type === 'legion_monolith') {
      // Timeless Legion obelisk veined with molten amber & violet runes
      paintShadedPoly(g, [[-22,18],[22,18],[28,30],[-28,30]], '#1e1b2e', '#f59e0b', 1.7);
      const mG = g.createLinearGradient(0, -40, 0, 18);
      mG.addColorStop(0, '#fef08a'); mG.addColorStop(0.35, '#a855f7'); mG.addColorStop(1, '#311042');
      paintShadedPoly(g, [[0,-42],[13,-14],[15,18],[-15,18],[-13,-14]], mG, '#fbbf24', 1.7);
      g.strokeStyle = '#fde047'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, -6, 6, 0, Math.PI*2); g.stroke();
    } else if (type === 'legion_hoard') {
      // Gilded Legion War Hoard chest
      paintShadedPoly(g, [[-22,-4],[22,-4],[20,18],[-20,18]], '#78350f', '#fde047', 1.7);
      paintShadedPoly(g, [[-22,-4],[-16,-18],[16,-18],[22,-4]], '#92400e', '#fbbf24', 1.6);
      g.fillStyle = '#fef08a'; g.beginPath(); g.arc(0, -4, 4.5, 0, Math.PI*2); g.fill();
    } else if (type === 'expedition_detonator') {
      // Brass-and-oak Kalguuran powder detonator box with plunger handle
      paintShadedPoly(g, [[-18,-6],[18,-6],[20,18],[-20,18]], '#451a03', '#fbbf24', 1.6);
      paintShadedPoly(g, [[-12,-10],[12,-10],[14,-4],[-14,-4]], '#78350f', '#38bdf8', 1.4);
      g.strokeStyle = '#cbd5e1'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -28); g.stroke();
      paintShadedPoly(g, [[-11,-32],[11,-32],[11,-27],[-11,-27]], '#38bdf8', '#090b10', 1.4);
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
    } else if (type === 'forge') {
      paintShadedPoly(g, [[-26,9],[26,9],[34,23],[-34,23]], '#273450', '#ffae45', 2);
      g.translate(-10,12); g.rotate(.48);
      g.fillStyle = '#883812'; g.fillRect(-4,-43,8,44);
      g.fillStyle = '#e2b363';
      for (let y=0;y<35;y+=7) g.fillRect(-5,-y,10,2);
      paintShadedPoly(g,[[-26,-51],[26,-51],[26,-32],[-26,-32]],'#334875','#ffda87',2);
      for (const x of [-21,16]) g.fillRect(x,-53,5,23);
      paintShadedPoly(g,[[0,-49],[6,-41],[0,-34],[-6,-41]],'#fb923c','#ffefc0',2);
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
    } else if (type === 'afterlight_lantern') {
      // Spectral Guiding Lantern pedestal emitting pale teal Afterlight flame
      paintShadedPoly(g, [[-14,16],[14,16],[20,26],[-20,26]], '#1e293b', '#2dd4bf', 1.5);
      paintShadedPoly(g, [[-4,-18],[4,-18],[5,16],[-5,16]], '#0f172a', '#5eead4', 1.4);
      const lg = g.createRadialGradient(0, -24, 2, 0, -24, 20);
      lg.addColorStop(0, '#f0fdfa'); lg.addColorStop(0.55, '#2dd4bf'); lg.addColorStop(1, 'rgba(45,212,191,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(0, -24, 20, 0, Math.PI*2); g.fill();
      paintShadedPoly(g, [[-8,-32],[8,-32],[6,-16],[-6,-16]], '#5eead4', '#090b10', 1.4);
    } else if (type === 'afterlight_coffin') {
      const col = variant || '#2dd4bf';
      paintShadedPoly(g, [[-16,-24],[16,-24],[22,-4],[14,22],[-14,22],[-22,-4]], '#0f172a', col, 1.8);
      paintShadedPoly(g, [[-10,-16],[10,-16],[13,-4],[8,14],[-8,14],[-13,-4]], '#1e293b', '#e2e8f0', 1.2);
      g.fillStyle = col; g.beginPath(); g.arc(0, -4, 4.5, 0, Math.PI*2); g.fill();
    } else if (type === 'afterlight_reliquary') {
      const col = variant || '#5eead4';
      paintShadedPoly(g, [[-20,-4],[20,-4],[18,16],[-18,16]], '#0f172a', col, 1.7);
      paintShadedPoly(g, [[-20,-4],[-14,-16],[14,-16],[20,-4]], '#1e293b', '#fde047', 1.6);
      g.fillStyle = col; g.beginPath(); g.arc(0, -4, 4.5, 0, Math.PI*2); g.fill();
    } else if (type === 'outlaw_fixer') {
      // Black Market Fixer workbench + golden holo-terminal
      paintShadedPoly(g, [[-34,4],[34,4],[38,24],[-38,24]], '#27272a', '#fbbf24', 1.7);
      paintShadedPoly(g, [[-28,-16],[28,-16],[32,4],[-32,4]], '#18181b', '#f59e0b', 1.6);
      const lg = g.createRadialGradient(0, -24, 2, 0, -24, 17);
      lg.addColorStop(0, '#fef9c3'); lg.addColorStop(0.55, '#fbbf24'); lg.addColorStop(1, 'rgba(251,191,36,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(0, -24, 17, 0, Math.PI*2); g.fill();
      paintShadedPoly(g, [[-8,-32],[8,-32],[6,-16],[-6,-16]], '#f59e0b', '#090b10', 1.4);
    } else if (type === 'outlaw_wagon') {
      const col = variant || '#fbbf24';
      paintShadedPoly(g, [[-28,-16],[28,-16],[32,8],[24,20],[-24,20],[-32,8]], '#18181b', col, 1.8);
      paintShadedPoly(g, [[-18,-10],[18,-10],[20,4],[-20,4]], '#27272a', '#38bdf8', 1.3);
      g.fillStyle = col; g.beginPath(); g.arc(-18, 18, 6, 0, Math.PI*2); g.arc(18, 18, 6, 0, Math.PI*2); g.fill();
    } else if (type === 'outlaw_chest') {
      const col = variant || '#fbbf24';
      paintShadedPoly(g, [[-19,-2],[19,-2],[17,16],[-17,16]], '#18181b', col, 1.7);
      paintShadedPoly(g, [[-19,-2],[-14,-15],[14,-15],[19,-2]], '#27272a', '#fde047', 1.5);
      g.fillStyle = col; g.beginPath(); g.arc(0, -2, 4.5, 0, Math.PI*2); g.fill();
    }

    props.set(key, c);
    return c;
  }

  function bakeBiomeTiles(biomeKey) {
    if (biomeTiles.has(biomeKey)) return biomeTiles.get(biomeKey);
    const palettes = {
      overrealm: { f1:'#1d2240', f2:'#101428', mortar:'#0d0f24', wTop:'#474b80', wFace:'#272952', deep:'#080a18', accent:'#a5b4fc', detail:'void' },
      hideout: { f1:'#1e2230', f2:'#171a26', mortar:'#0c0e16', wTop:'#3b4259', wFace:'#262b3b', deep:'#0b0d14', accent:'#f59e0b', detail:'marble' },
      breach_domain: { f1:'#21102f', f2:'#150a20', mortar:'#0b0512', wTop:'#5b21b6', wFace:'#3b0764', deep:'#0c0514', accent:'#c084fc', detail:'void' },
      legion_domain: { f1:'#2b2113', f2:'#1d160c', mortar:'#100b06', wTop:'#785322', wFace:'#4b3314', deep:'#120d07', accent:'#f59e0b', detail:'marble' }
    };
    const pal = palettes[biomeKey] || (BIOMES.find(b=>b.id===biomeKey) || BIOMES[0]).palette;

    const floors = [];
    for (let v = 0; v < 6; v++) {
      const { canvas: c, ctx: g } = makeOffscreen(TILE_SIZE, TILE_SIZE);
      const rnd = seededRand(v * 997 + biomeKey.charCodeAt(0) * 31);
      const baseG = g.createLinearGradient(0, 0, TILE_SIZE, TILE_SIZE);
      baseG.addColorStop(0, pal.f1); baseG.addColorStop(1, pal.f2);
      g.fillStyle = baseG; g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

      // Flagstone pattern
      const splitX = 24 + Math.floor(rnd() * 16), splitY = 24 + Math.floor(rnd() * 16);
      const blocks = [
        [1, 1, splitX - 2, splitY - 2],
        [splitX + 1, 1, TILE_SIZE - splitX - 2, splitY - 2],
        [1, splitY + 1, splitX - 8, TILE_SIZE - splitY - 2],
        [splitX - 5, splitY + 1, TILE_SIZE - splitX + 4, TILE_SIZE - splitY - 2]
      ];
      g.strokeStyle = pal.mortar; g.lineWidth = 1.6;
      blocks.forEach(([bx, by, bw, bh], _bi) => {
        const shade = (rnd() - 0.5) * 0.08;
        g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade.toFixed(3)})` : `rgba(0,0,0,${(-shade).toFixed(3)})`;
        g.fillRect(bx, by, bw, bh);
        g.strokeRect(bx, by, bw, bh);
        // Top-left stone bevel highlight
        g.strokeStyle = 'rgba(255,255,255,0.055)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(bx + 1, by + bh - 1); g.lineTo(bx + 1, by + 1); g.lineTo(bx + bw - 1, by + 1); g.stroke();
        g.strokeStyle = pal.mortar; g.lineWidth = 1.6;
      });

      // Surface grain & biome cracks/details
      for (let s = 0; s < 14; s++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.035)';
        g.beginPath(); g.arc(rnd() * 60 + 2, rnd() * 60 + 2, 0.8 + rnd() * 1.6, 0, Math.PI * 2); g.fill();
      }
      if (v >= 3) drawCracks(g, 16 + rnd() * 32, 16 + rnd() * 32, 16, 3, v * 113 + 7, 'rgba(0,0,0,0.42)', 1.1);
      if (v === 4) {
        if (pal.detail === 'magma') drawCracks(g, 32, 32, 18, 3, 91, 'rgba(249,115,22,0.55)', 1.3);
        else if (pal.detail === 'frost') drawCracks(g, 32, 32, 20, 4, 92, 'rgba(186,230,253,0.35)', 1.0);
        else if (pal.detail === 'moss') {
          g.fillStyle = 'rgba(74,222,128,0.13)';
          g.beginPath(); g.ellipse(28, 36, 12, 7, 0.4, 0, Math.PI * 2); g.fill();
        } else if (pal.detail === 'runes' || pal.detail === 'void') {
          g.strokeStyle = pal.accent + '33'; g.lineWidth = 1.2;
          g.beginPath(); g.arc(32, 32, 11, 0, Math.PI * 2); g.stroke();
        } else if (pal.detail === 'marble') {
          g.strokeStyle = 'rgba(245,158,11,0.14)'; g.lineWidth = 1.1;
          g.strokeRect(6, 6, 52, 52);
        }
      }
      floors.push(c);
    }

    const walls = [];
    for (let v = 0; v < 3; v++) {
      const { canvas: c, ctx: g } = makeOffscreen(TILE_SIZE, TILE_SIZE);
      g.fillStyle = pal.deep; g.fillRect(0, 0, TILE_SIZE, 14);
      // Beveled top cap
      const capG = g.createLinearGradient(0, 10, 0, 26);
      capG.addColorStop(0, pal.wTop); capG.addColorStop(1, pal.wFace);
      g.fillStyle = capG; g.fillRect(0, 10, TILE_SIZE, 16);
      // Shadowed front masonry face
      const faceG = g.createLinearGradient(0, 26, 0, TILE_SIZE);
      faceG.addColorStop(0, pal.wFace); faceG.addColorStop(1, '#090b10');
      g.fillStyle = faceG; g.fillRect(0, 26, TILE_SIZE, TILE_SIZE - 26);
      // Rim highlight & brick mortar
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 10, TILE_SIZE, 2);
      g.strokeStyle = 'rgba(0,0,0,0.48)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(0, 26); g.lineTo(TILE_SIZE, 26); g.moveTo(0, 44); g.lineTo(TILE_SIZE, 44);
      g.moveTo(32, 26); g.lineTo(32, 44); g.moveTo(16, 44); g.lineTo(16, TILE_SIZE); g.moveTo(48, 44); g.lineTo(48, TILE_SIZE);
      g.stroke();
      drawCracks(g, 20 + v * 12, 36, 15, 2, 500 + v, pal.detail === 'magma' ? 'rgba(249,115,22,0.45)' : 'rgba(0,0,0,0.45)', 1.2);
      walls.push(c);
    }

    const deeps = [];
    for (let v = 0; v < 2; v++) {
      const { canvas: c, ctx: g } = makeOffscreen(TILE_SIZE, TILE_SIZE);
      g.fillStyle = pal.deep; g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      drawCracks(g, 32, 32, 24, 3, 800 + v, 'rgba(255,255,255,0.03)', 1.1);
      deeps.push(c);
    }

    const res = { floors, walls, deeps };
    biomeTiles.set(biomeKey, res);
    return res;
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
    getHero(classId) { return heroes.get(classId) || paintHero(classId); },
    getEnemy(type, frame = 0) { const k = `${type}_${frame}`; return enemies.get(k) || paintEnemy(type, frame); },
    getEnemyFlash(type, frame = 0) { const k = `${type}_${frame}`; if (!enemyFlashes.has(k)) paintEnemy(type, frame); return enemyFlashes.get(k); },
    getBoss(biomeId) { return bosses.get(biomeId) || paintBoss(biomeId); },
    getBossFlash(biomeId) { if (!bossFlashes.has(biomeId)) paintBoss(biomeId); return bossFlashes.get(biomeId); },
    getProp(type, variant = 'default') { return paintProp(type, variant); },
    getBiomeTiles(biomeKey) { return bakeBiomeTiles(biomeKey); },
    getGlow(color, alpha = 0.5, size = 128) { return bakeRadialGlow(color, alpha, size); },
    getPetPortrait,
    getPetCompanion
  };
})();

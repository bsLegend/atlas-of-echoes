// The Celestial Crucible in motion: floor engravings, monuments that take light, the gate, and every attack of
// the Gatekeepers. Star seals of the skirmishes share the same look. Drawn for both renderers.
import { CHART_COUNT, EDGES, STARS, STAR_AT } from '../data/campaign';
import { SEAL_RADIUS } from '../engine/campaign/encounter';
import { GAP, GATE_AT, litMonuments, type GatekeeperFight, type Strip } from '../engine/campaign/gatekeepers';
import type { CampaignRun } from '../types';
import { GATE_BACK, GATE_SIZE, MONUMENT_SIZE, monumentSpots } from './astral/campaign';
import { Glow, Orb, Spark, Star, glow, type Fx } from './astral/fx';
import { noiseGLSL, shared } from './astral/shared';

const { PI, cos, sin, min, max, hypot, random } = Math, TAU = 2 * PI;
const STRIPS = 16, WAVES = 4;
/** Height of the star in a monument above the floor. */
const STAR_HEIGHT = 196 * MONUMENT_SIZE;
type Rings = (x: number, y: number, z: number, r: number, color: string, opacity: number) => void;

/** The chart as it is cut into the floor, one texture for all fights: lines in red, stars in green. */
function engraving() {
  const c = document.createElement('canvas'), n = c.width = c.height = 1024, g = c.getContext('2d'), at = (id: string) => STAR_AT[id].map((v: number) => n * (.5 + (v - 50) / 100 * .74)) as [number, number];
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const both = (draw: (wide: number) => void) => { g.strokeStyle = g.fillStyle = 'rgba(255,0,0,.35)'; g.filter = 'blur(7px)'; draw(10); g.filter = 'none'; g.strokeStyle = g.fillStyle = 'rgb(255,0,0)'; draw(3); };
  both(wide => { g.lineWidth = wide; for (const a of STARS) for (const b of EDGES[a]) { g.beginPath(); g.moveTo(...at(a)); g.lineTo(...at(b)); g.stroke(); } });
  // Runes between the two outer rings.
  both(wide => {
    g.lineWidth = wide * .8;
    for (let i = 0; i < 72; i++) {
      g.save(); g.translate(n / 2, n / 2); g.rotate(i * TAU / 72); g.translate(0, -n * .452); g.beginPath();
      if (i % 12 === 0) { g.arc(0, 0, 9, 0, TAU); } else { const k = i * 37 % 5; g.moveTo(-5, -9); g.lineTo(k > 2 ? 5 : -5, 9); g.moveTo(5, k % 2 ? -9 : 0); g.lineTo(k ? -5 : 5, 4); }
      g.stroke(); g.restore();
    }
  });
  g.fillStyle = 'rgb(0,255,0)';
  for (const id of STARS) { const [x, y] = at(id), big = id === 'I' ? 26 : 17; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, r = i % 2 ? big * .3 : big; g.lineTo(x + r * cos(a), y + r * sin(a)); } g.closePath(); g.fill(); }
  const map = new THREE.CanvasTexture(c);
  map.flipY = false; map.anisotropy = 4;
  return map;
}

/** Everything that glows on the floor of the arena. `uMark` holds the direction of each monument and how brightly it burns. */
const floorMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: shared.uTime, uMap: { value: engraving() }, uColor: { value: new THREE.Color() }, uGold: { value: new THREE.Color('#ffcf70') }, uStage: { value: 0 }, uAll: { value: 0 }, uMark: { value: Array.from({ length: CHART_COUNT }, () => new THREE.Vector2()) } },
  vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 q;uniform float uTime,uStage,uAll;uniform sampler2D uMap;uniform vec3 uColor,uGold;uniform vec2 uMark[${CHART_COUNT}];${noiseGLSL}
    float line(float d,float w){float p=fwidth(d);return 1.-smoothstep(w,w+p*1.5,abs(d));}
    void main(){
      float r=length(q),a=atan(q.y,q.x);if(r>1.)discard;
      vec4 m=texture2D(uMap,q*.5+.5);float pulse=.72+.28*sin(uTime*1.3-r*7.);
      // The engraving, faint at first, stronger with every chart.
      float faint=mix(.2,.55,uStage)+uAll*1.1;
      vec3 c=uGold*(m.r*faint+m.g*(faint*1.4))*pulse;
      c+=uGold*(line(r-.985,.0035)+line(r-.86,.0018)+line(r-.94,.0012))*faint*.9;
      // Central sigil: turning rings, rays and a breathing heart.
      float t1=a+uTime*.12,t2=a-uTime*.19,s=0.;
      s+=line(r-.235,.0022)+line(r-.2,.0012)+line(r-.12,.0016);
      s+=line(r-.17,.0014)*step(.35,fract(t1*6./6.2832));
      float ray=abs(fract(t2*8./6.2832)-.5)*2.;s+=(1.-smoothstep(.0,.13,ray*r*5.))*smoothstep(.235,.13,r)*smoothstep(.03,.1,r)*.6;
      float heart=exp(-r*r*260.)*.9+exp(-r*r*34.)*.2;
      c+=uColor*(s*.95+heart)*(.75+.25*sin(uTime*2.))*mix(.75,1.35,uStage+.4*uAll);
      // Starlight runs from every lit monument to the middle.
      for(int i=0;i<${CHART_COUNT};i++){
        vec2 k=uMark[i];float off=atan(sin(a-k.x),cos(a-k.x))*r+.012*sin(r*21.-uTime*2.+k.x*9.),flow=.35+.65*smoothstep(.35,.9,sin(r*34.+uTime*4.5+k.x*5.)*.5+.5);
        c+=mix(uColor,uGold,.45)*k.y*(1.-smoothstep(.0,.011,abs(off)))*smoothstep(.24,.3,r)*flow*.75;
      }
      // Later arenas crack, and the energy below shows.
      vec2 v=q*7.+.35*(vec2(n3(vec3(q*9.,1.)),n3(vec3(q*9.,7.)))-.5),b=floor(v);float d1=9.,d2=9.;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=b+vec2(x,y),h=fract(sin(vec2(dot(o,vec2(127.1,311.7)),dot(o,vec2(269.5,183.3))))*43758.5453);float d=length(o+h-v);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}
      float gap=d2-d1,open=smoothstep(.45,.62,n3(vec3(q*3.4,3.))),crack=(1.-smoothstep(.0,.05,gap))+(1.-smoothstep(.0,.2,gap))*.22;
      c+=uColor*crack*open*smoothstep(.45,.75,uStage)*(.55+.35*sin(uTime*1.6+q.x*9.));
      gl_FragColor=vec4(c,1.);
    }` });

/** Attack strips: a red-hot outline fills up while it warns, then the whole strip burns. */
const stripMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { uTime: shared.uTime }, vertexShader: `attribute vec4 aState;attribute vec3 aColor;varying vec2 q,size;varying vec4 s;varying vec3 c;
    void main(){q=vec2(position.x,position.z+.5);size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));s=aState;c=aColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 q,size;varying vec4 s;varying vec3 c;uniform float uTime;${noiseGLSL}
    void main(){
      float side=(.5-abs(q.x))*size.x,end=min(q.y,1.-q.y)*size.y,edge=min(side,end);
      float rim=1.-smoothstep(2.5,5.5,edge),along=q.y*size.y;
      float fill=step(abs(q.x)*2.,s.x)*.2,chev=smoothstep(.72,.95,fract((along-abs(q.x)*size.x*.8)/70.-uTime*1.4));
      vec3 w=mix(c*.8,vec3(.82,.8,.76),rim*.5);float wa=max(rim*.9,.13+fill+chev*.16)*min(1.,s.z*5.);
      float n=n3(vec3(q.x*6.,along*.02-uTime*6.,uTime*2.)),core=pow(max(0.,1.-abs(q.x)*2.),.8);
      vec3 hot=mix(c*1.1,vec3(1.15,1.1,1.05),pow(core,3.)*(.5+.4*n));float ha=(.4+.5*core)*(.75+.3*n)*s.w;
      gl_FragColor=mix(vec4(w,wa),vec4(hot,min(1.,ha)),s.y);
    }` });

/** Rings that grow and leave gaps. The gaps stay visible as pale green sectors. */
const waveMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { uTime: shared.uTime, uFront: { value: 0 }, uWarn: { value: 0 }, uGaps: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 q;uniform float uTime,uFront,uWarn;uniform vec3 uGaps,uColor;${noiseGLSL}
    float inGap(float a){float k=0.;for(int i=0;i<3;i++){float off=abs(atan(sin(a-uGaps[i]),cos(a-uGaps[i])));k=max(k,1.-smoothstep(${(GAP - .015).toFixed(3)},${GAP.toFixed(3)},off));}return k;}
    void main(){
      float d=length(q),a=atan(q.y,q.x),g=inGap(a);if(d>1520.)discard;
      float n=n3(vec3(cos(a)*7.,sin(a)*7.,uTime*3.)),ring=d-uFront,wall=smoothstep(-26.,-4.,ring)*(1.-smoothstep(2.,10.,ring)),tail=smoothstep(-150.,-10.,ring)*step(ring,0.);
      float warn=uWarn*(1.-g)*(smoothstep(60.,90.,d)*(1.-smoothstep(190.,330.,d))*.5+(1.-smoothstep(1.,4.,abs(d-90.-110.*fract(uTime*1.2))))*.8);
      float hit=(1.-g)*step(1.,uFront)*(wall+tail*.35*n);
      float safe=g*step(d,900.)*(uWarn*.3+step(1.,uFront)*step(0.,ring)*.24)*smoothstep(40.,90.,d)*smoothstep(900.,300.,d);
      vec3 c=mix(uColor,vec3(1.,.97,.9),wall*.55);float al=max(warn,hit);
      gl_FragColor=vec4(mix(c,vec3(.5,1.,.75),safe/max(.001,safe+al)),min(1.,al+safe));
    }` });

/** The surface of the Atlas portal: a slow spiral that opens from its middle. */
const portalMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  uniforms: { uTime: shared.uTime, uOpen: { value: 0 }, uA: { value: new THREE.Color('#ffd98a') }, uB: { value: new THREE.Color('#8a5cff') } },
  vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 q;uniform float uTime,uOpen;uniform vec3 uA,uB;${noiseGLSL}
    void main(){float r=length(q)/max(.02,uOpen),a=atan(q.y,q.x);if(r>1.)discard;
      float n=n3(vec3(cos(a+r*5.-uTime*.5)*2.2,sin(a+r*5.-uTime*.5)*2.2,r*3.-uTime*.7)),arm=.5+.5*sin(a*3.+r*9.-uTime*1.3+n*4.),rim=smoothstep(.8,.99,r);
      vec3 c=mix(uB*.35,uB,n)*(.4+arm)+uA*(pow(arm,3.)*.8*n+rim*1.5+exp(-r*r*14.)*1.3);
      gl_FragColor=vec4(c,(1.-smoothstep(.97,1.,r))*(.75+.25*n));}` });

const lift = (value: number) => max(0, min(1, value));
/** How far the great portal has opened. It gathers during the last fight and opens after it. */
function gateOpen(f: GatekeeperFight) {
  if (f.chart < CHART_COUNT - 1) return 0;
  if (f.victory < 0) return .12 + .05 * f.phase;
  return .22 + .2 * lift(f.victory / GATE_AT) + .58 * lift((f.victory - GATE_AT) / .9);
}

/** Built once and reused by all six fights. */
export function createCrucible(parent) {
  const group = new THREE.Group(), color = new THREE.Color(), matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(PI / 2), floorMaterial());
  ground.material.side = THREE.DoubleSide;
  ground.renderOrder = 2;
  const box = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), strips = new THREE.InstancedMesh(box, stripMaterial(), STRIPS);
  const state = new THREE.InstancedBufferAttribute(new Float32Array(STRIPS * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(STRIPS * 3), 3);
  box.setAttribute('aState', state); box.setAttribute('aColor', tint);
  for (const a of [state, tint, strips.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
  strips.renderOrder = 7;
  const disc = new THREE.PlaneGeometry(3040, 3040).rotateX(-PI / 2), waves = Array.from({ length: WAVES }, () => { const m = new THREE.Mesh(disc, waveMaterial()); m.renderOrder = 6; return m; });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1, 64), portalMaterial());
  portal.renderOrder = 8;
  group.add(ground, strips, portal, ...waves);
  group.traverse(m => { m.frustumCulled = false; });
  parent.add(group);
  let shown = Array(CHART_COUNT).fill(0), owner: GatekeeperFight = null;

  return {
    group,
    update(f: GatekeeperFight | null | undefined, p: { x: number; y: number }, t: number, dt: number, fx: Fx, beams, ring: Rings) {
      group.visible = !!f;
      if (!f) return;
      const { arena, def, chart, victory } = f, lit = litMonuments(f), stage = chart / (CHART_COUNT - 1), u = ground.material.uniforms, own = glow(def.color), gold = glow('#ffd98a');
      if (owner !== f) { owner = f; shown = shown.map((_, i) => Number(i < lit)); }
      ground.position.set(arena.x, 1.4, arena.y); ground.scale.setScalar(arena.r);
      u.uColor.value.set(def.color); u.uStage.value = stage;
      u.uAll.value = chart === CHART_COUNT - 1 && victory >= 0 ? lift(victory / GATE_AT) : 0;
      monumentSpots(arena).forEach((m, i) => {
        shown[i] += (Number(i < lit) - shown[i]) * min(1, dt * 2.4);
        const k = shown[i];
        u.uMark.value[i].set(m.angle, k);
        const breath = .8 + .2 * sin(t * 1.7 + i);
        fx.sprite(Glow, m.x, STAR_HEIGHT, m.z + 8, 30 + 110 * k, gold, (.1 + .6 * k) * breath);
        if (k < .05) return;
        fx.sprite(Star, m.x, STAR_HEIGHT, m.z + 10, 74 * k, gold, k * breath);
        fx.light(m.x, m.z + 40, 420, gold, .9 * k);
        if (random() < dt * 5 * k) fx.emit(Glow, m.x + random() * 80 - 40, 60 + random() * 200, m.z + 20, 0, 34, 0, 4, 2.2, gold, .8);
        // A pillar of light the moment a monument takes fire.
        if (k < .97 && i === lit - 1) { beams.add(m.x, 420, m.z, 0, 0, 26 * k, 840, 26 * k, '#ffe7b0', .5 * (1 - k) + .1); fx.light(arena.x + (m.x - arena.x) * .6, arena.y + (m.z - arena.y) * .6, 520, gold, 1.6 * (1 - k)); }
      });
      fx.light(arena.x, arena.y, 380, own, .35 + .1 * sin(t * 2));
      if (random() < dt * (3 + 9 * stage)) { const a = random() * TAU, d = arena.r * random(); fx.emit(Glow, arena.x + d * cos(a), 4, arena.y + d * sin(a), 0, 22 + 20 * random(), 0, 4, 3, own, .7); }

      const open = gateOpen(f), gx = arena.x, gz = arena.y - arena.r - GATE_BACK;
      portal.visible = open > 0;
      if (open) {
        portal.position.set(gx, 96 * GATE_SIZE, gz + 4); portal.scale.setScalar(49 * GATE_SIZE);
        portal.material.uniforms.uOpen.value = open;
        fx.light(gx, gz + 90, 620, glow('#b794ff'), 1.5 * open);
        for (let i = fx.count(dt * 40 * open); i > 0; i--) { const a = random() * TAU, d = 150 + random() * 90; fx.emit(Orb, gx + d * cos(a), 200 + d * sin(a), gz + 16, -d * .7 * cos(a), -d * .7 * sin(a), 0, 4 + random() * 5, 1.1, random() < .5 ? gold : glow('#b794ff'), .9); }
      }

      f.strips.slice(0, STRIPS).forEach((s: Strip, i) => {
        const { x, y, angle } = s, mx = x + cos(angle) * s.length / 2, my = y + sin(angle) * s.length / 2, wait = s.age < 0;
        matrix.makeRotationY(PI / 2 - angle).scale(size.set(s.width, 1, s.length)).setPosition(mx, 3 + i * .05, my);
        strips.setMatrixAt(i, matrix);
        state.setXYZW(i, wait ? 1 + s.age / s.warn : 1, wait ? 0 : 1, wait ? s.warn + s.age + .05 : 1, wait ? 0 : min(1, (s.live - s.age) / .12));
        color.set(def.color); tint.setXYZ(i, color.r, color.g, color.b);
        if (wait) return;
        for (let d = 60; d < s.length; d += 150) {
          const px = x + cos(angle) * d, py = y + sin(angle) * d;
          if (hypot(px - p.x, py - p.y) > 950) continue;
          fx.light(px, py, 210, own, 1.3);
          for (let n = fx.count(dt * 18); n > 0; n--) fx.emit(Spark, px + random() * 80 - 40, 5, py + random() * 80 - 40, random() * 80 - 40, 60 + random() * 160, random() * 80 - 40, 1.2, .5, own, 1, -240);
        }
      });
      strips.count = min(STRIPS, f.strips.length);
      state.needsUpdate = tint.needsUpdate = strips.instanceMatrix.needsUpdate = true;

      waves.forEach((mesh, i) => {
        const w = f.waves[i];
        mesh.visible = !!w;
        if (!w) return;
        const q = mesh.material.uniforms;
        mesh.position.set(w.x, 2.7 + i * .06, w.y);
        q.uFront.value = w.r; q.uWarn.value = w.age < w.warn ? lift((w.age - w.warn + 1) / .3) : 0;
        q.uGaps.value.set(...w.gaps); q.uColor.value.set(def.color);
      });

      for (const q of f.pools) {
        if (!q.x) continue;
        if (q.age < 0) { fx.telegraph(q.x, q.y, q.r, def.color, 1 - lift(-q.age / 1)); ring(q.x, 3, q.y, q.r, def.color, .7); }
        else if (q.life > 0) {
          const k = min(1, (q.life - q.age) / .5, .4 + q.age * 2);
          fx.zone(q.x, 2.6, q.y, q.r, def.color, .75 * k, 1); ring(q.x, 3, q.y, q.r, def.glow, .75 * k); fx.light(q.x, q.y, q.r * 1.8, own, .9 * k);
          for (let n = fx.count(dt * 12); n > 0; n--) { const a = random() * TAU, d = q.r * Math.sqrt(random()) * .9; fx.emit(Glow, q.x + d * cos(a), 4, q.y + d * sin(a), 0, 40, 0, 5, .8, own, .9); }
        }
      }

      const { pull } = f;
      if (pull) {
        const k = 1 - pull.left / pull.total;
        fx.telegraph(pull.x, pull.y, pull.r, def.color, k);
        fx.vortex(pull.x, 4, pull.y, pull.r * 1.5, own, .5 + .4 * k);
        fx.sprite(Glow, pull.x, 40, pull.y, 90 + 130 * k, own, .9); fx.sprite(Star, pull.x, 40, pull.y, 34 + 40 * k, glow(def.glow), 1);
        fx.light(pull.x, pull.y, 480, own, 1 + k);
        for (let n = fx.count(dt * 90); n > 0; n--) { const a = random() * TAU, d = 200 + random() * 260; fx.emit(Orb, pull.x + d * cos(a), 10 + random() * 40, pull.y + d * sin(a), -d * 1.4 * cos(a) - d * .6 * sin(a), 6, -d * 1.4 * sin(a) + d * .6 * cos(a), 6, .6, own, .9); }
      }
      if (f.intro > 0) for (const lag of [0, .5]) { const k = (t * .7 + lag) % 1; ring(f.boss.x, 3, f.boss.y, 60 + 230 * k, def.glow, 1 - k); }
    }
  };
}

/** Star seals and the altar of the trial. */
export function showSeals(run: CampaignRun, p: { x: number; y: number }, t: number, fx: Fx, ring: Rings) {
  for (const s of run.seals) {
    if (hypot(s.x - p.x, s.y - p.y) > 1500) continue;
    const near = hypot(s.x - p.x, s.y - p.y) < SEAL_RADIUS, color = s.broken ? '#8b8aa8' : near ? '#fde68a' : '#93c5fd';
    ring(s.x, 3, s.y, SEAL_RADIUS, color, s.broken ? .25 : near ? .95 : .6);
    if (s.broken) continue;
    fx.zone(s.x, 2.4, s.y, SEAL_RADIUS, color, near ? .3 : .18);
    if (s.charge > 0) ring(s.x, 3.4, s.y, SEAL_RADIUS * s.charge, '#fff7d6', .95);
    fx.sprite(Star, s.x, 62 + 6 * sin(t * 2), s.y, 34 + 26 * s.charge, glow(color), .9);
    fx.sprite(Glow, s.x, 62, s.y, 90 + 70 * s.charge, glow(color), .5);
    fx.light(s.x, s.y, 300, glow(color), .8 + s.charge);
  }
}

/** The same signs for the flat renderer, drawn below the actors. */
export function drawCampaign(ctx: CanvasRenderingContext2D, run: CampaignRun, p: { x: number; y: number }, t: number) {
  const circle = (x: number, y: number, r: number, stroke: string, width: number, alpha: number, fill = 0) => {
    ctx.beginPath(); ctx.arc(x, y, max(1, r), 0, TAU);
    if (fill) { ctx.globalAlpha = fill; ctx.fillStyle = stroke; ctx.fill(); }
    ctx.globalAlpha = alpha; ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke();
  };
  ctx.save();
  for (const s of run.seals) {
    const near = hypot(s.x - p.x, s.y - p.y) < SEAL_RADIUS, color = s.broken ? '#6b6a88' : near ? '#fde68a' : '#93c5fd';
    circle(s.x, s.y, SEAL_RADIUS, color, 3, s.broken ? .3 : .85, s.broken ? 0 : .1);
    if (!s.broken) circle(s.x, s.y, SEAL_RADIUS * s.charge, '#fff7d6', 4, .9);
  }
  const f = run.gatekeeper;
  if (f) {
    const { arena, def } = f, lit = litMonuments(f), n = arena.r * .74 / 50;
    circle(arena.x, arena.y, arena.r - 8, '#e0b45c', 6, .8); circle(arena.x, arena.y, arena.r * .86, '#e0b45c', 2, .4); circle(arena.x, arena.y, arena.r * .235, def.color, 3, .7, .08);
    ctx.globalAlpha = .4; ctx.strokeStyle = '#e0b45c'; ctx.lineWidth = 2;
    for (const a of STARS) for (const b of EDGES[a]) { ctx.beginPath(); ctx.moveTo(arena.x + (STAR_AT[a][0] - 50) * n, arena.y + (STAR_AT[a][1] - 50) * n); ctx.lineTo(arena.x + (STAR_AT[b][0] - 50) * n, arena.y + (STAR_AT[b][1] - 50) * n); ctx.stroke(); }
    monumentSpots(arena).forEach((m, i) => circle(m.x, m.z, 30, i < lit ? '#ffe08a' : '#5b5878', 5, 1, i < lit ? .7 : .3));
    for (const s of f.strips) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
      const wait = s.age < 0; ctx.fillStyle = def.color; ctx.globalAlpha = wait ? .2 : .75; ctx.fillRect(0, -s.width / 2, s.length, s.width);
      if (wait) { const k = s.width * (1 + s.age / s.warn); ctx.globalAlpha = .3; ctx.fillRect(0, -k / 2, s.length, k); }
      ctx.globalAlpha = .95; ctx.strokeStyle = wait ? def.color : '#fff'; ctx.lineWidth = 3; ctx.strokeRect(0, -s.width / 2, s.length, s.width); ctx.restore();
    }
    for (const w of f.waves) {
      const gaps = w.gaps.map(g => ((g % TAU) + TAU) % TAU).sort((a, b) => a - b), r = w.age < w.warn ? 90 + 110 * (t * 1.2 % 1) : w.r;
      ctx.globalAlpha = w.age < w.warn ? .5 : .95; ctx.strokeStyle = def.color; ctx.lineWidth = w.age < w.warn ? 5 : 20;
      gaps.forEach((g, i) => { ctx.beginPath(); ctx.arc(w.x, w.y, r, g + GAP, (gaps[i + 1] ?? gaps[0] + TAU) - GAP); ctx.stroke(); });
    }
    for (const q of f.pools) if (q.x) { circle(q.x, q.y, q.r, def.color, 3, .9, q.age < 0 ? .16 : .4); if (q.age < 0) circle(q.x, q.y, q.r * lift(1 + q.age), '#fff', 2, .8); }
    if (f.pull) { const k = 1 - f.pull.left / f.pull.total; circle(f.pull.x, f.pull.y, f.pull.r, def.color, 4, .95, .2); circle(f.pull.x, f.pull.y, f.pull.r * k, '#fff', 3, .9); }
    const open = gateOpen(f);
    if (open) circle(arena.x, arena.y - arena.r - 20, 100 * open, '#b794ff', 8, .9, .5);
  }
  ctx.restore();
}

// The Sanctuary stands on a mountain top above a restless sea, beneath the galaxy. Out in the water lie the
// sunken astrolabe, the drowned cathedral and the falls of the northern cape, as on the banner of the game.
import { border, extent } from '../../data/hideout';
import { drownedCathedral, sanctuaryInlay } from '../cathedral';
import { rockMaterial, slabs, smooth } from './beyond';
import { figureDepth, figureMaterial } from './figure';
import { crispNames, loadSculpture } from './sculptures';
import { cloudGLSL, noiseGLSL, shadowOnlyMaterial, shared } from './shared';

const { PI, min, max, sin, cos, abs, hypot, atan2 } = Math;
const mid = border + extent / 2, half = extent / 2, SEA = -520, HORIZON = -1700;
/** Side of the height map in samples, its spacing and its first coordinate, in pixels. */
const N = 176, STEP = 17, FROM = mid - (N - 1) * STEP / 2;

const hash = (x: number, y: number) => { const n = sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
/** Distance to the paved floor, and how far a point lies to the north and to the side of the middle. */
const outOf = (x: number, z: number) => hypot(max(0, abs(x - mid) - half), max(0, abs(z - mid) - half));

/** Height of the rock. The rim rises into horns at the northern corners and stays low towards the player's eye. */
export function summitHeight(x: number, z: number) {
  const d = outOf(x, z);
  if (d <= 0) return -5;
  const side = abs(x - mid) / half, north = (mid - z) / half, X = x / 64, Z = z / 64;
  // The eastern horn has crumbled, which leaves the cathedral in view.
  const corner = smooth(.86, 1.16, side) * smooth(.45, 1.1, north) * (x > mid ? .22 : 1), flank = smooth(.95, 1.1, side) * smooth(-.75, .2, north);
  const ragged = (noise(X * .55, Z * .55) - .5) * 90 + (noise(X * 1.3 + 9, Z * 1.3) - .5) * 44;
  const ridge = 1 - abs(2 * noise(X * .42 + 3, Z * .42) - 1), fine = 1 - abs(2 * noise(X * 1.1, Z * 1.1 + 5) - 1);
  const rim = (20 + 210 * corner + 34 * flank) * smooth(14, 110 + 60 * corner, d) * (1 - smooth(260, 560, d)) * (.35 + .5 * ridge + .35 * fine);
  const e = d + ragged - 40 * corner, fall = 150 * smooth(80, 130, e) + 170 * smooth(170, 260, e) + 360 * smooth(270, 520, e);
  return max(SEA - 60, -2 + rim - fall + slabs(X * 1.4, Z * 1.4) * 50 * smooth(20, 90, d));
}

function mountain(group) {
  const tall = new Float32Array(N * N), index: number[] = [], position = new Float32Array(N * N * 3), normal = new Float32Array(N * N * 3), at = (i: number, j: number) => tall[max(0, min(N - 1, j)) * N + max(0, min(N - 1, i))];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) tall[j * N + i] = summitHeight(FROM + i * STEP, FROM + j * STEP);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 3) {
    const dx = at(i - 1, j) - at(i + 1, j), dz = at(i, j - 1) - at(i, j + 1), l = hypot(dx, 2 * STEP, dz), v = j * N + i;
    position.set([FROM + i * STEP, tall[v], FROM + j * STEP], o); normal.set([dx / l, 2 * STEP / l, dz / l], o);
    if (i === N - 1 || j === N - 1 || max(tall[v], tall[v + 1], tall[v + N], tall[v + N + 1]) < SEA - 50) continue;
    if (abs(tall[v] - tall[v + N + 1]) < abs(tall[v + 1] - tall[v + N])) index.push(v, v + N, v + N + 1, v, v + N + 1, v + 1);
    else index.push(v, v + N, v + 1, v + 1, v + N, v + N + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, rockMaterial('summit', ['#3d4353', '#5b6272', '#8f97a8']));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  // The sea reads where the shore lies from the same heights.
  const map = new THREE.DataTexture(tall, N, N, THREE.RedFormat, THREE.FloatType);
  map.needsUpdate = true;
  return map;
}

/** Rocks in the water: x, z and radius. The sea breaks around them. */
const skerries: [number, number, number][] = [[mid + 850, -1130, 330], [mid - 1330, -900, 380], [mid - 660, -560, 60], [mid + 560, -330, 70], [mid + 500, -760, 40], [mid - 1330, 420, 80], [mid + 1380, 520, 90], [mid - 980, -20, 54], [mid + 1120, 40, 60], [mid + 20, -1150, 300]];

function sea(heights) {
  const waves = [[.8, .6, .0105, 9, 1.05], [-.35, .94, .0165, 6, 1.4], [.97, -.25, .024, 3.4, 1.8], [.2, .98, .0068, 12, .8]];
  const vec = (w: number[]) => `vec2(${w[0].toFixed(3)},${w[1].toFixed(3)})`, f = (v: number) => v.toFixed(4);
  const mat = new THREE.ShaderMaterial({ transparent: true, toneMapped: false,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, uLand: { value: heights }, uRocks: { value: skerries.map(r => new THREE.Vector3(...r)) } },
    vertexShader: `varying vec3 w;varying float up;uniform float uTime;
      void main(){vec4 q=modelMatrix*vec4(position,1.);float h=0.;${waves.map(v => `h+=${f(v[3])}*sin(dot(q.xz,${vec(v)})*${f(v[2])}+uTime*${f(v[4])});`).join('')}
      up=h;q.y+=h;w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `varying vec3 w;varying float up;uniform float uTime;uniform sampler2D uLand;uniform vec3 uRocks[${skerries.length}];` + cloudGLSL + `
      void main(){
        vec2 p=w.xz,g=vec2(0.);float t=uTime;
        ${waves.map(v => `g+=${vec(v)}*${f(v[2] * v[3])}*cos(dot(p,${vec(v)})*${f(v[2])}+t*${f(v[4])});`).join('')}
        // Choppy water on top of the swell: two layers that slide across each other.
        vec2 a=p*.017+vec2(t*.21,t*.13),b=p*.041-vec2(t*.26,-t*.17);float e=.09,n1=nf(a),n2=ng(b);
        vec2 chop=vec2(nf(a+vec2(e,0.))-n1,nf(a+vec2(0.,e))-n1)*1.9+vec2(ng(b+vec2(e,0.))-n2,ng(b+vec2(0.,e))-n2)*1.3;
        vec3 n=normalize(vec3(-g.x*1.5-chop.x,1.,-g.y*1.5-chop.y)),v=normalize(cameraPosition-w);
        float crest=smoothstep(4.,24.,up+(n1-.5)*26.),fres=.03+.97*pow(1.-clamp(dot(n,v),0.,1.),4.);
        vec3 c=mix(vec3(.004,.022,.06),vec3(.012,.085,.14),n1);
        // Light shines through the crests in green and turquoise.
        c+=vec3(.02,.24,.23)*crest*(.35+.65*n2)*clamp(.55-n.z*1.6,0.,1.2);
        vec3 r=reflect(-v,n);c+=mix(vec3(.05,.15,.3),vec3(.2,.13,.42),smoothstep(-.4,.5,r.x+(n2-.5)*.4))*fres*1.5;
        // The moon road runs towards the astrolabe.
        float road=exp(-pow((p.x-${f(mid)})/(230.+.16*max(0.,900.-p.y)),2.)),glint=pow(clamp(n.y-.55*abs(chop.x+g.x)-.5*abs(chop.y+g.y-.05),0.,1.),26.);
        c+=vec3(1.,.86,.6)*road*(glint*.13+smoothstep(.6,.8,n2*n1*2.1)*.55)*smoothstep(1000.,-300.,p.y);
        // Breaking waves: along the cliffs, around every rock and on the highest crests.
        vec2 u=(p-(${f(FROM)}))/${f((N - 1) * STEP)};float inside=step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y)));
        float depth=mix(60.,${f(SEA)}-texture2D(uLand,u).r,inside),shore=clamp(depth/60.,0.,1.);
        for(int i=0;i<${skerries.length};i++)shore=min(shore,clamp((length(p-uRocks[i].xy)-uRocks[i].z)/95.,0.,1.));
        float lace=nf(p*.075+vec2(t*.12,-t*.08))*.55+ng(p*.21-vec2(t*.15,t*.1))*.6,roll=.5+.5*sin(t*1.1-shore*7.+n1*9.);
        float foam=smoothstep(1.,.35,shore)*(.3+.7*smoothstep(-.02,.2,shore))*smoothstep(.55,.82,lace+(1.-shore)*.12+roll*.13);
        foam=max(foam,smoothstep(17.,27.,up+(n1-.5)*22.)*smoothstep(.54,.76,lace)*.7);
        c=mix(c,vec3(.36,.54,.62)*(.5+.65*lace),clamp(foam,0.,1.)*.9);c+=vec3(.0,.09,.1)*(1.-shore);
        // Far out the water melts into the glow of the horizon.
        float far_=smoothstep(-300.,${f(HORIZON)},p.y);c=mix(c,vec3(.05,.14,.25),far_*.7);
        gl_FragColor=vec4(c,smoothstep(${f(HORIZON)},${f(HORIZON + 150)},p.y));
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5200, 260, 150).rotateX(-PI / 2), mat);
  mesh.position.set(mid, SEA, HORIZON + 2600);
  mesh.renderOrder = -2;
  return mesh;
}

/** Glow above the water, the band of the galaxy, constellations and now and then a falling star. Drawn over the painted sky. */
function heavens() {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;uniform float uTime;' + noiseGLSL + cloudGLSL + `
      float line(vec2 q,vec2 a,vec2 b){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
      void main(){
        float y=p.y;vec3 c=vec3(.05,.15,.26)*exp(-max(y,0.)*.0085)+vec3(.03,.025,.09)*exp(-max(y,0.)*.0025);
        // The galaxy rises out of the sea on the right.
        vec2 q=p-vec2(520.,300.);q=mat2(.82,.57,-.57,.82)*q;float band=exp(-pow(q.y/170.,2.))*exp(-pow(q.x/1500.,2.));
        float dust=nf(q*.0085+3.),veil=ng(q*vec2(.004,.012)+9.),lane=smoothstep(.36,.62,nf(q*vec2(.006,.02)+17.)+abs(q.y)*.0012);
        c+=band*(.25+1.3*dust*veil*2.)*lane*mix(vec3(.2,.3,.85),vec3(.8,.3,.75),smoothstep(.35,.65,veil))*.5;
        c+=vec3(.8,.5,.65)*exp(-dot(q*vec2(.0052,.013),q*vec2(.0052,.013)))*.36*(.5+dust);
        for(int i=0;i<2;i++){float k=i==0?15.:34.;vec2 s=(p+float(i)*300.)/k,o=floor(s);float a=h21(o),b=h21(o+7.7);
          float on=step(i==0?.965-.1*band:.955,a);c+=on*smoothstep(i==0?.13:.11,.0,length(fract(s)-.5-.3*vec2(b-.5,a-.98)))*(.6+.4*sin(uTime*(1.+3.*b)+b*40.))*mix(vec3(.55,.75,1.),vec3(1.,.85,.65),b)*1.6;}
        // Two constellations, as drawn on the floor of the Sanctuary.
        vec2 s[9];s[0]=vec2(-1180.,250.);s[1]=vec2(-1010.,390.);s[2]=vec2(-900.,215.);s[3]=vec2(-720.,330.);s[4]=vec2(-560.,455.);s[5]=vec2(940.,470.);s[6]=vec2(1120.,300.);s[7]=vec2(1290.,425.);s[8]=vec2(1420.,250.);
        for(int i=0;i<9;i++){float d=length(p-s[i]);c+=vec3(.4,.8,1.)*(exp(-d*.16)*2.4+exp(-d*.035)*.28)*(.8+.2*sin(uTime*1.4+float(i)*2.));if(i<8&&i!=4)c+=vec3(.25,.55,.85)*smoothstep(2.6,.6,line(p,s[i],s[i+1]))*.42;}
        float k=floor(uTime/6.5),f=fract(uTime/6.5)*6.5;vec2 a=vec2(h21(vec2(k,3.))*2600.-1700.,300.+h21(vec2(k,8.))*260.),d=normalize(vec2(1.,-.42)),h=p-a-d*f*900.;
        float along=dot(h,d);c+=vec3(.8,.92,1.)*step(along,0.)*exp(along*.009)*smoothstep(3.4,.4,abs(h.x*d.y-h.y*d.x))*smoothstep(1.1,.5,f)*2.;
        gl_FragColor=vec4(c*smoothstep(-2.,14.,y),1.);
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 2400).translate(0, 1180, 0), mat);
  mesh.position.set(mid, SEA + 4, HORIZON + 40);
  mesh.renderOrder = -4;
  return mesh;
}

/** The great astrolabe, half drowned. Its rings still turn. */
function astrolabe() {
  const gold = new THREE.MeshStandardMaterial({ color: '#c9973f', metalness: .92, roughness: .34, emissive: '#4a2c08', emissiveIntensity: .55, envMapIntensity: 1.7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#7a5524', metalness: .9, roughness: .46, emissive: '#2a1804', emissiveIntensity: .5, envMapIntensity: 1.4 });
  const whole = new THREE.Group(), turning: { mesh: any; speed: number }[] = [];
  const band = (r: number, w: number, depth: number, mat) => {
    const shape = new THREE.Shape().absarc(0, 0, r + w, 0, 2 * PI, false); shape.holes.push(new THREE.Path().absarc(0, 0, r - w, 0, 2 * PI, true));
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelSize: 3, bevelThickness: 3, bevelSegments: 2, curveSegments: 120 }).translate(0, 0, -depth / 2), mat);
  };
  const bar = (parent, length: number, w: number, d: number, turn: number, x = 0, y = 0, mat = gold) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, length, d), mat); m.position.set(x, y, 0); m.rotation.z = turn; parent.add(m); };
  const rim = band(420, 19, 26, gold), inner = band(383, 5, 34, dark);
  whole.add(rim, inner);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 26, 34), dark, 96), o = new THREE.Object3D();
  for (let i = 0; i < 96; i++) { const a = i * PI / 48; o.position.set(sin(a) * 402, cos(a) * 402, 0); o.rotation.z = -a; o.scale.set(i % 8 ? 1 : 2, i % 8 ? .75 : 1.3, 1); o.updateMatrix(); ticks.setMatrixAt(i, o.matrix); }
  whole.add(ticks);
  for (const [r, w, turn, speed] of [[318, 11, .5, .055], [236, 9, -.8, -.08], [150, 8, 1.1, .12]]) {
    const ring = band(r, w, 16, r === 236 ? dark : gold), pivot = new THREE.Group();
    ring.add(band(r - w - 9, 2.5, 20, dark));
    pivot.rotation.set(0, turn * .8, turn * .5); pivot.add(ring); whole.add(pivot); turning.push({ mesh: ring, speed });
  }
  const pointer = new THREE.Group();
  bar(pointer, 900, 15, 12, 0); bar(pointer, 860, 9, 10, 1.05, 0, 0, dark);
  for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.OctahedronGeometry(1), gold); tip.scale.set(26, 58, 10); tip.position.y = s * 470; pointer.add(tip); }
  pointer.rotation.z = -.72; whole.add(pointer);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(34, 32, 24), gold); whole.add(hub);
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(1), gold); crown.scale.set(20, 64, 12); crown.position.y = 486; whole.add(crown);
  whole.position.set(mid + 20, SEA + 120, -1150); whole.rotation.set(-.08, .14, .05);
  return { whole, turning };
}

function falls(list: [number, number, number, number, number][]) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
    vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);s=instanceMatrix[3].x*.013;q.z+=(1.-u.y)*(1.-u.y)*26.;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: 'varying vec2 u;varying float s;uniform float uTime;' + cloudGLSL + `void main(){
      float n=nf(vec2(u.x*9.+s,u.y*2.2+uTime*.9)),m=ng(vec2(u.x*22.-s,u.y*3.4+uTime*1.5)),x=abs(u.x-.5)*2.+(n-.5)*.35;
      float a=smoothstep(1.,.55,x)*smoothstep(1.,.96,u.y)*(.35+.9*n*m*2.4),spray=smoothstep(.24,0.,u.y)*(.35+.65*n);
      gl_FragColor=vec4(mix(vec3(.05,.16,.26),vec3(.36,.52,.62),clamp(n*m*2.6+spray,0.,1.)),clamp(a+spray*smoothstep(1.1,.3,x),0.,.94));}` });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 12), mat, list.length), o = new THREE.Object3D();
  list.forEach(([x, z, top, wide, turn], i) => { const h = top - SEA; o.position.set(x, SEA + h / 2, z); o.rotation.set(0, turn, 0); o.scale.set(wide, h, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** Rocks, ruins and the northern cape: kind, x, z, size, turn, height above zero, tint. */
type Piece = [kind: string, x: number, z: number, size: number, turn: number, y: number, tint?: string];
function pieces() {
  const list: Piece[] = [], rock = '#a3aec4', wet = '#6d7a92';
  let seed = 41;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let z = mid - half - 420; z < mid + half + 420; z += 58) for (let x = mid - half - 420; x < mid + half + 420; x += 58) {
    const X = x + rand() * 40, Z = z + rand() * 40, d = outOf(X, Z);
    if (d < 26 || d > 400) continue;
    const y = summitHeight(X, Z), turn = atan2(X - mid, Z - mid) + rand() * .8 - .4, north = (mid - Z) / half, side = abs(X - mid) / half, horn = side > .9 && north > .55;
    if (d < 84) { if (rand() < .72) list.push(['ledge', X, Z, .22 + rand() * .3, turn, min(y, 6) - 6, rock]); }
    else if (horn && X < mid && d < 250 && rand() < .5) list.push([rand() < .4 ? 'peak' : 'crag', X, Z, 1.1 + rand() * 1.1, turn, y - 40, rock]);
    else if (rand() < .55) {
      // Only the horns may rise above the terrace. Everywhere else the view stays open.
      const size = 1.1 + rand() * .9, top = horn ? X > mid ? 24 : 130 : side > 1 && north > -.4 ? 34 : -14;
      list.push(['crag', X, Z, size, turn, min(y - 78, top - 124 * size), y < -200 ? wet : rock]);
    }
  }
  // Two gate posts frame the view over the sea, and what is left of the old hall lines the flanks.
  for (const s of [-1, 1]) {
    list.push(['pillar', mid + s * 214, mid - half - 34, 1.7, 0, -4], ['broken', mid + s * 330, mid - half - 30, 1.5, s * .3, -4], ['pillar', mid + s * (half + 34), mid - 300, 1.5, 0, -4], ['broken', mid + s * (half + 36), mid - 60, 1.4, s, -4], ['pillar', mid + s * (half + 34), mid + 180, 1.3, 0, -4],
      ['brazier', mid + s * 150, mid - half - 26, 1.25, 0, -3, '#ffffff'], ['brazier', mid + s * (half + 30), mid + 420, 1.2, 0, -3, '#ffffff']);
    for (const i of [2.2, 3.2, 4.2, 5.2, 6.2]) list.push(['balustrade', mid + s * i * 64, mid + half + 22, 1, PI, -4]);
  }
  for (let i = -2; i <= 2; i++) list.push(['balustrade', mid + i * 64, mid - half - 20, 1, 0, -4]);
  // The cape, the cathedral's island and lonely stacks in the surf.
  for (const [x, z, r] of skerries.slice(2, 9)) { list.push(['seastack', x, z, r / 26, rand() * 6, SEA - 24, wet], ['seastack', x + r * .9, z + r * .5, r / 58, rand() * 6, SEA - 14, wet]); }
  for (let i = 0; i < 17; i++) { const u = i / 16; list.push(['crag', mid - 1960 + u * 1130, -1010 + 40 * sin(i * 2.1), 3.3 + rand() * .7, rand() * .8 - .4, SEA - 30 + 90 * (1 - u), rock]); }
  for (let i = 0; i < 12; i++) list.push(['peak', mid - 2000 + i * 92, -1190 - rand() * 120, 3.4 + rand() * 1.4, rand() * 6, SEA - 20, wet]);
  for (let i = 0; i < 22; i++) { const a = i * 2 * PI / 22; list.push(['crag', mid + 850 + 350 * cos(a), -1130 + 170 * sin(a), 1.5 + rand() * .7, PI / 2 - a, SEA - 60 - rand() * 30, wet]); }
  return list;
}

export interface Summit { group: any; update: (t: number) => void; torches: { x: number; z: number }[] }
let built: Summit;
/** Built once and kept, since the Sanctuary is entered after every map. `ready` runs when the sculptures have arrived. */
export function summit(ready: () => void): Summit {
  if (built) return built;
  const group = new THREE.Group(), list = pieces(), heights = mountain(group), { whole, turning } = astrolabe();
  const church = drownedCathedral();
  church.position.set(mid + 850, SEA + 34, -1090); church.rotation.y = -.3; church.scale.setScalar(1.1);
  group.add(sanctuaryInlay(), sea(heights), heavens(), whole, church,
    falls([[mid - 1420, -832, SEA + 372, 150, .1], [mid - 1180, -826, SEA + 340, 110, .1], [mid - 985, -822, SEA + 300, 80, .1]]));
  const kinds = [...new Set(list.map(p => p[0]))], o = new THREE.Object3D(), tint = new THREE.Color();
  Promise.all(kinds.map(loadSculpture)).then(models => {
    const plain = figureMaterial(), split = figureMaterial({ crisp: true }), depth = figureDepth();
    models.forEach((model, k) => {
      if (!model) return;
      const own = list.filter(p => p[0] === kinds[k]), mesh = new THREE.InstancedMesh(model.lods[1], crispNames.has(kinds[k]) ? split : plain, own.length);
      own.forEach(([, x, z, size, turn, y, color = '#c3c6d2'], i) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.setScalar(size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, tint.set(color)); });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      const caster = new THREE.InstancedMesh(model.lods[2], shadowOnlyMaterial(), own.length);
      caster.instanceMatrix = mesh.instanceMatrix; caster.boundingSphere = mesh.boundingSphere; caster.castShadow = true; caster.customDepthMaterial = depth;
      caster.onBeforeRender = () => { caster.count = 0; }; caster.onAfterRender = () => { caster.count = own.length; };
      group.add(mesh, caster);
    });
    ready();
  });
  built = { group, torches: list.filter(p => p[0] === 'brazier').map(([, x, z]) => ({ x, z })), update: t => { for (const { mesh, speed } of turning) mesh.rotation.z = t * speed; } };
  return built;
}

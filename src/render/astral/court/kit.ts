import { shared, noiseGLSL, fieldGLSL } from '../shared';
export const { PI, min, max, sin, cos, abs, hypot, atan2, floor, sqrt, exp } = Math;
export const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const hash = (x, y) => {
  const n = sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - floor(n);
};
export function noise(x, y) {
  const i = floor(x),
    j = floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
let seed = 77;
export const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// ---- materials: every surface is patterned from world position, so nothing needs a texture file ----
const surface = {
  trim: `float g=n3(w*.09)*.6+n3(w*.35)*.4;bump=g*1.1+n3(w*1.3)*.35;col*=.72+.5*g;`,
  block: `vec2 q=abs(wn.y)>.7?w.xz:abs(wn.x)>abs(wn.z)?w.zy:w.xy;float bh=15.*K,bw=34.*K,row=floor(q.y/bh);q.x+=(mod(row,2.)*.5+h21(vec2(row,3.))*.35)*bw;vec2 id=vec2(floor(q.x/bw),row),f=vec2(fract(q.x/bw)*bw,fract(q.y/bh)*bh);float e=min(min(f.x,bw-f.x),min(f.y,bh-f.y))/K,chip=smoothstep(.52,.8,n3(w*.16/K)),j=(1.-smoothstep(.35-px*.5,1.5+chip*2.6+px*1.3,e))/(1.+px*.4),g=n3(w*.07/K)*.6+n3(w*.3/K)*.4;
   bump=(g*1.3+n3(w*1.2)*.4+h21(id)*.8-j*2.2);col*=(.66+.36*h21(id+4.))*(.75+.5*g)*(1.-.5*j);float run=n3(vec3(q.x*.11/K,q.y*.012/K,3.))*n3(w*.03/K);col*=1.-.55*smoothstep(.28,.55,run);col*=mix(vec3(1.),vec3(.78,.86,.74),smoothstep(.62,.85,n3(w*.02/K))*.6);`,
  rock: `float s=w.y*.045+n3(w*.012)*3.;float g=n3(w*.03)*.45+n3(w*.1)*.33+n3(w*.33)*.22,l=abs(fract(s)-.5)*2.;bump=g*9.+smoothstep(.75,1.,l)*1.6+n3(w*.9)*.8;col*=.3+1.05*g*g+.25*g;col*=mix(.75,1.,smoothstep(.95,.7,l));
   float moss=smoothstep(.45,.8,wn.y)*smoothstep(.42,.62,n3(w*.025)+.1)*smoothstep(-140.,-10.,w.y);col=mix(col,vec3(.03,.045,.018)*(.6+.9*n3(w*.3)),moss*.8);bump+=moss*n3(w*.4)*2.;wet=smoothstep(-300.,-430.,w.y);col*=1.-.55*wet;`,
  slate: `vec2 q=vec2(dot(w,normalize(cross(wn,vec3(0.,1.,0.)))),w.y);float rh=8.*K,rw=10.*K,row=floor(q.y/rh);q.x+=mod(row,2.)*rw*.5;vec2 id=vec2(floor(q.x/rw),row),f=fract(vec2(q.x/rw,q.y/rh));bump=f.y*-2.2+h21(id)*.7-smoothstep(.06,.0,min(f.x,1.-f.x))*1.4;col*=(.6+.6*h21(id))*(.55+.45*smoothstep(0.,.18,f.y))*(.8+.4*n3(w*.03));`,
  floor: `vec2 p=w.xz;float bh=37.;float row=floor(p.y/bh+.12*sin(p.x*.004));float bw=32.+32.*h21(vec2(row,9.));p.x+=h21(vec2(row,2.))*90.;vec2 id=vec2(floor(p.x/bw),row),f=vec2(fract(p.x/bw)*bw,fract(p.y/bh)*bh);float split=step(.62,h21(id+8.)),cut=split*abs(f.y-bh*(.35+.3*h21(id)));id+=split*step(bh*(.35+.3*h21(id)),f.y)*.37;
   vec2 wob=vec2(n2(p*.09),n2(p*.09+7.))*2.6;float e=min(min(f.x+wob.x-1.3,bw-f.x-wob.x+1.3),min(f.y+wob.y-1.3,bh-f.y-wob.y+1.3));if(split>0.)e=min(e,cut+wob.x*.6);float j=(1.-smoothstep(.2-px*.5,1.5+px*1.3,e))/(1.+px*.5);
   float g=f2(p*.022)*.55+f2(p*.11)*.45,crack=smoothstep(.012,.0,abs(f2(p*.026+id*3.7)-.5))*step(.72,h21(id+1.));bump=g*2.6+h21(id)*1.3+n2(p*.7)*.5-j*1.9-crack*1.2;
   col*=(.56+.62*h21(id+2.))*(.62+.76*g)*(1.-.5*j)*(1.-.3*crack);col*=mix(vec3(1.),vec3(1.16,.98,.8),h21(id+5.));float moss=smoothstep(.56,.75,f2(p*.006+3.))*(.25+.75*j);col=mix(col,vec3(.07,.09,.045),moss*.65);wet=smoothstep(.5,.72,f2(p*.005+11.))*.7;`,
  plain: `bump=n3(w*.4)*.5;col*=.8+.4*n3(w*.12);`,
  wood: `float g=n3(w*vec3(.5,.06,.5)+3.)*.6+n3(w*vec3(1.6,.2,1.6))*.4;bump=g*1.4;col*=.5+.95*g;`,
};
const mats = new Map<string, any>();
/** `instanced` keeps a separate material, since sharing one between plain and instanced meshes recompiles it all the time. */
export function material(kind: string, o: any = {}, instanced = false) {
  const key = kind + JSON.stringify(o) + (instanced ? 'i' : '');
  if (mats.has(key)) return mats.get(key);
  const { K = 1, ...rest } = o,
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...rest });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uField: shared.uField, uFieldAt: shared.uFieldAt });
    s.vertexShader =
      'varying vec3 vWp,vWn;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 at=vec4(transformed,1.);vec3 no=objectNormal;\n#ifdef USE_INSTANCING\nat=instanceMatrix*at;no=mat3(instanceMatrix)*no;\n#endif\nvWp=(modelMatrix*at).xyz;vWn=mat3(modelMatrix)*no;',
      );
    s.fragmentShader =
      'varying vec3 vWp,vWn;const float K=' +
      K.toFixed(3) +
      ';\n' +
      noiseGLSL +
      fieldGLSL +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nfloat bump=0.,wet=0.,px=length(fwidth(vWp));{vec3 w=vWp,wn=normalize(vWn),col=diffuseColor.rgb;' +
            surface[kind] +
            'diffuseColor.rgb=col;}',
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.28,wet);')
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);bump/=1.+px*px*1.2;vec3 gr=sign(dt)*(dFdx(bump)*r1+dFdy(bump)*r2);normal=normalize(abs(dt)*normal-gr*' +
            (kind === 'floor' ? '1.' : '.9') +
            ');}',
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*fieldAt(vWp.xz)*exp(-max(vWp.y-120.,0.)/60.)*.55;\n#include <opaque_fragment>',
        );
  };
  m.userData.recipe = [kind, o];
  m.customProgramCacheKey = () => key;
  mats.set(key, m);
  return m;
}
// ---- geometry kit ----
export const G = {
  /** Box with rounded edges. */
  box(w, h, d, b = 1) {
    b = min(b, w / 2.01, h / 2.01, d / 2.01);
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3),
      p = g.attributes.position,
      n = g.attributes.normal,
      H = [w / 2, h / 2, d / 2];
    for (let i = 0; i < p.count; i++) {
      const c = [p.getX(i), p.getY(i), p.getZ(i)],
        q = c.map((a, k) => Math.sign(a) * (H[k] - b)),
        face = c.map(a => (abs(a) > 0.4 ? Math.sign(a) : 0));
      const l = hypot(...face) || 1;
      p.setXYZ(i, ...q.map((a, k) => a + (face[k] / l) * b * (l > 1 ? 1 : 1)));
      n.setXYZ(i, ...face.map(a => a / l));
    }
    return g;
  },
  lathe(pts, seg = 20) {
    return new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(max(0.01, p[0]), p[1])),
      seg,
    );
  },
  /** Moulding: a profile of [outwards, depth] pairs swept along a flat path of [x, y]. */
  sweep(path, prof, closed = false) {
    const P = [],
      N = [],
      n = path.length,
      nor = path.map((_, i) => {
        const a = path[closed ? (i - 1 + n) % n : max(0, i - 1)],
          b = path[closed ? (i + 1) % n : min(n - 1, i + 1)],
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      });
    const at = (i, [r, z]) => [path[i][0] + nor[i][0] * r, path[i][1] + nor[i][1] * r, z];
    for (let k = 0; k < prof.length - 1; k++) {
      const a = prof[k],
        b = prof[k + 1],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nr = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = (i + 1) % n,
          q = [at(i, a), at(j, a), at(j, b), at(i, b)],
          m = [nor[i], nor[j], nor[j], nor[i]].map(v => [v[0] * nr, v[1] * nr, nz]);
        for (const t of [0, 2, 1, 0, 3, 2]) {
          P.push(...q[t]);
          N.push(...m[t]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    return g;
  },
  extrude(shape, depth, b = 1, seg = 24) {
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: seg });
  },
  tube(pts, r, seg = 24, sides = 10) {
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, sides);
  },
};
/** Pointed arch from the ground up and over, as [x, y]. */
export function arch(w, y0, y1, rise, n = 16, x = 0) {
  const R = (w * w + rise * rise) / (2 * w),
    end = atan2(rise, R - w),
    L = [[-w + x, y0]];
  for (let i = 0; i <= n; i++) {
    const a = (end * i) / n;
    L.push([-w + R - R * cos(a) + x, y1 + R * sin(a)]);
  }
  const Rr = L.slice(0, -1)
    .reverse()
    .map(([a, b]) => [2 * x - a, b]);
  return [...L, ...Rr];
}
export const circle = (x, y, r, n = 64) => Array.from({ length: n }, (_, i) => [x - r * sin((2 * PI * i) / n), y + r * cos((2 * PI * i) / n)]);
export function shapeOf(pts, holes = []) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
  return s;
}
const models = new Map<string, any[]>();
/** Collects parts per material and joins each into one mesh. `repeat` draws a part that occurs often as instances. */
export function kit() {
  const B = new Map(),
    R = new Map<string, { build: (part) => void; at: any[] }>(),
    c = new THREE.Color();
  const k = {
    add(mat, color, geo, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: any = 1) {
      const g = geo.index ? geo.toNonIndexed() : geo,
        m = new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
          Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
        );
      g.applyMatrix4(m);
      if (!B.has(mat)) B.set(mat, { p: [], n: [], c: [] });
      const b = B.get(mat);
      c.set(color);
      b.p.push(g.attributes.position.array);
      b.n.push(g.attributes.normal.array);
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) {
        col[i] = c.r;
        col[i + 1] = c.g;
        col[i + 2] = c.b;
      }
      b.c.push(col);
      return k;
    },
    repeat(key: string, build: (part) => void, x, y, z, turn = 0, size: any = 1) {
      const entry = R.get(key) || { build, at: [] };
      R.set(key, entry);
      const [a, b, d] = Array.isArray(size) ? size : [size, size, size];
      entry.at.push(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(a, b, d)).setPosition(x, y, z));
      return k;
    },
    finish() {
      const o = new THREE.Group();
      for (const [key, { build, at }] of R) {
        if (!models.has(key)) {
          const part = kit();
          build(part);
          models.set(key, part.finish().children);
        }
        for (const model of models.get(key)) {
          const [kind, look] = model.material.userData.recipe, mesh = new THREE.InstancedMesh(model.geometry, material(kind, look, true), at.length);
          at.forEach((m, i) => mesh.setMatrixAt(i, m));
          mesh.castShadow = mesh.receiveShadow = true;
          o.add(mesh);
        }
      }
      for (const [mat, b] of B) {
        const g = new THREE.BufferGeometry();
        for (const [name, key] of [
          ['position', 'p'],
          ['normal', 'n'],
          ['color', 'c'],
        ]) {
          const l = b[key].reduce((a, q) => a + q.length, 0),
            out = new Float32Array(l);
          let at = 0;
          for (const q of b[key]) {
            out.set(q, at);
            at += q.length;
          }
          g.setAttribute(name, new THREE.BufferAttribute(out, 3));
        }
        const m = new THREE.Mesh(g, mat);
        m.castShadow = m.receiveShadow = true;
        o.add(m);
      }
      return o;
    },
  };
  return k;
}

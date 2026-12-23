// A sea of cumulus far below the floor. Every pixel follows its line of sight into a field of puffs,
// so the clouds cover each other, cast shade and close around the cliffs that stand in them.
import type { Clouds } from '../../data/surroundings';
import { runtime } from '../../state/store';
import { TILE_SIZE as T } from '../../data/constants';
import { puffTexture } from './ground';
import { shared } from './shared';

const DEEP = 210;
let puffs;
export function cloudSea(renderer, { colors, height, stars, mist }: Clouds, from: [number, number, number], group) {
  puffs ??= puffTexture(renderer);
  const [shadow, body, light, glow] = colors.map(c => new THREE.Color(c)), size = runtime.mapW * T + 5200;
  const mat = new THREE.ShaderMaterial({ toneMapped: false, defines: stars ? { STARS: '' } : mist ? { MIST: '' } : {},
    uniforms: { uTime: shared.uTime, uPuff: { value: puffs }, c0: { value: shadow }, c1: { value: body }, c2: { value: light }, c3: { value: glow }, uSun: { value: new THREE.Vector3(...from).normalize() }, uMid: { value: new THREE.Vector2(runtime.mapW * T / 2, runtime.mapH * T / 2) }, uSunk: { value: null }, uSpan: { value: 1 } },
    vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 w;uniform highp mat4 projectionMatrix;uniform sampler2D uPuff;uniform float uTime;uniform vec3 c0,c1,c2,c3,uSun;uniform vec2 uMid;uniform sampler2D uSunk;uniform float uSpan;
      // The large banks and the small puffs drift at their own pace, so the shapes keep changing.
      float at(vec2 p,float lod){return clamp(texture2D(uPuff,(p+uTime*vec2(9.,4.))/2300.,lod).r*.74+texture2D(uPuff,(p+uTime*vec2(15.,-3.))/1250.,lod).g*.3,0.,1.);}
      void main(){
        vec3 ray=normalize(w-cameraPosition),at_=w,last=w;ray/=-ray.y;float h=0.,was=1.,gap=0.;
        for(int i=0;i<14;i++){
          h=at(at_.xz,0.);gap=at_.y-(w.y-${DEEP}.*(1.-h));if(gap<0.)break;
          last=at_;was=gap;at_+=ray*max(${(DEEP / 14).toFixed(1)},gap*.45);
        }
        if(gap<0.)at_=mix(last,at_,was/(was-gap));
        vec2 p=at_.xz;h=at(p,0.);float e=9.,E=46.;
        vec2 fine=vec2(at(p+vec2(e,0.),0.)-h,at(p+vec2(0.,e),0.)-h)/e,wide=vec2(at(p+vec2(E,0.),2.)-at(p-vec2(E,0.),2.),at(p+vec2(0.,E),2.)-at(p-vec2(0.,E),2.))/(2.*E);
        vec3 n=normalize(vec3(-(fine*.8+wide*.8).x*${DEEP}.,1.,-(fine*.8+wide*.8).y*${DEEP}.));
        vec2 toSun=uSun.xz/uSun.y;float shade=0.;
        for(int i=1;i<4;i++){float s=float(i)*26.;shade=max(shade,(at(p+toSun*s,1.)-h)*${DEEP}.-s);}
        shade=smoothstep(0.,46.,shade);
        float sun=clamp(dot(n,uSun)*.72+.28,0.,1.)*(1.-.75*shade),open=smoothstep(.2,.84,h);
        vec3 c=mix(c0,c1,open*(.45+.55*n.y));c=mix(c,c2,smoothstep(.45,1.,sun)*(.15+.85*open));c*=mix(.42,1.12,smoothstep(.2,.95,sun))*mix(.6,1.,open);
        // Thin rims let light through. Deep gaps glow from within.
        float rim=pow(1.-clamp(dot(n,-normalize(ray)),0.,1.),2.5);c+=c2*rim*open*.22;
        float pulse=.6+.4*sin(uTime*.7+p.x*.004+3.*sin(p.y*.003));c+=c3*pow(1.-open,1.8)*pulse;
        #ifdef MIST
          float soft=at(p,4.2),wisp=at(p*1.7+400.,3.),bank=smoothstep(.3,.66,texture2D(uPuff,(p+uTime*vec2(7.,3.))/5600.,3.).r);
          vec3 m=mix(c0,c1,smoothstep(.15,.8,soft));
          m=mix(m,c2,smoothstep(.45,.95,soft*.65+wisp*.4)*bank*.75*(1.-.8*shade))*mix(.07,1.,bank)*(1.-.45*shade);
          m+=c3*pow(1.-soft,2.)*.55*pulse*(.4+.6*bank);
          // Whatever stands in the mist darkens it.
          c=mix(m,c*mix(.12,.6,bank),.22)*(1.-texture2D(uSunk,(p-uMid)/uSpan+.5).r);
        #endif
        #ifdef STARS
          vec2 s=p/26.,k=floor(s),f=fract(s)-.5;float a=fract(sin(dot(k,vec2(12.9,78.2)))*43758.5);
          // A slow galaxy turns beneath the disc.
          vec2 g=p-uMid;float r=length(g)/1500.,arm=.5+.5*sin(atan(g.y,g.x)*2.-log(r+.06)*5.5+uTime*.05+(h-.5)*2.);
          c+=(mix(vec3(.08,.22,.7),vec3(.2,.2,.68),smoothstep(.2,.9,h))*pow(arm,2.5)*1.1+vec3(.4,.52,.9)*exp(-r*5.))*exp(-r*1.1)*(.13+.6*h);
          c+=vec3(.8,.85,1.)*step(.93,a)*smoothstep(.16,.0,length(f))*(1.-.75*open)*(.6+.9*sin(uTime*2.+a*400.)*.5);
        #endif
        gl_FragColor=vec4(c,1.);
        vec4 q=projectionMatrix*viewMatrix*vec4(at_,1.);gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  mesh.position.set(runtime.mapW * T / 2, height, runtime.mapH * T / 2);
  // After the solid ground, so hidden pixels are skipped where they can be.
  mesh.renderOrder = 1;
  group.add(mesh);
  return mesh;
}

/** Darkens the mist along the cliffs and behind each landmark, away from the light. Returns the texture. */
export function sinkIntoMist(mesh, distance: (x: number, z: number) => number, landmarks: { x: number; z: number }[], from: [number, number, number]) {
  const n = 256, span = (runtime.mapW + 24) * T, texel = span / n, x0 = (runtime.mapW * T - span) / 2, z0 = (runtime.mapH * T - span) / 2, dark = new Uint8Array(n * n);
  const spots = landmarks.map(({ x, z }) => ({ x: x - from[0] / from[1] * 110, z: z - from[2] / from[1] * 110 }));
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) {
    const x = x0 + (k + .5) * texel, z = z0 + (j + .5) * texel;
    let light = 1 - .6 * Math.exp(-Math.max(0, distance(x, z)) * .8);
    for (const s of spots) { const d = Math.hypot(x - s.x, z - s.z); if (d < 260) light *= 1 - .65 * (1 - d / 260) ** 2; }
    dark[i] = 255 * (1 - light);
  }
  const map = new THREE.DataTexture(dark, n, n, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  mesh.material.uniforms.uSunk.value = map; mesh.material.uniforms.uSpan.value = span;
  return map;
}

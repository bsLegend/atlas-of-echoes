// A sea of cumulus far below the floor. Every pixel follows its line of sight into a field of puffs,
// so the clouds cover each other, cast shade and close around the cliffs that stand in them.
import type { Clouds } from '../../data/surroundings';
import { runtime } from '../../state/store';
import { TILE_SIZE as T } from '../../data/constants';
import { puffTexture } from './ground';
import { shared } from './shared';

const DEEP = 210;
let puffs;
export function cloudSea(renderer, { colors, height, stars }: Clouds, from: [number, number, number], group) {
  puffs ??= puffTexture(renderer);
  const [shadow, body, light, glow] = colors.map(c => new THREE.Color(c)), size = runtime.mapW * T + 5200;
  const mat = new THREE.ShaderMaterial({ toneMapped: false, defines: stars ? { STARS: '' } : {},
    uniforms: { uTime: shared.uTime, uPuff: { value: puffs }, c0: { value: shadow }, c1: { value: body }, c2: { value: light }, c3: { value: glow }, uSun: { value: new THREE.Vector3(...from).normalize() }, uMid: { value: new THREE.Vector2(runtime.mapW * T / 2, runtime.mapH * T / 2) } },
    vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 w;uniform highp mat4 projectionMatrix;uniform sampler2D uPuff;uniform float uTime;uniform vec3 c0,c1,c2,c3,uSun;uniform vec2 uMid;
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
        #ifdef STARS
          vec2 s=p/26.,k=floor(s),f=fract(s)-.5;float a=fract(sin(dot(k,vec2(12.9,78.2)))*43758.5);
          // A slow galaxy turns beneath the disc.
          vec2 g=p-uMid;float r=length(g)/1500.,arm=.5+.5*sin(atan(g.y,g.x)*2.-log(r+.06)*5.5+uTime*.05+(h-.5)*2.);
          c+=(mix(vec3(.1,.28,.75),vec3(.75,.16,.6),smoothstep(.2,.9,h))*pow(arm,2.5)*1.1+vec3(.9,.6,.5)*exp(-r*5.))*exp(-r*1.1)*(.5+2.2*h);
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

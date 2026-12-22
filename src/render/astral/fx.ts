// Combat effects. Nothing here creates a mesh or material during play: an
// effect writes a few numbers into a ring buffer and the shader animates it.
import { graphics } from './quality';
import { cloudGLSL, noiseGLSL, rgb, shared } from './shared';

type RGB = [number, number, number];
const { PI, sin, cos, random, min, max, hypot } = Math;
const around = (a: number) => (random() * 2 - 1) * a;
const between = (a: number, b: number) => a + random() * (b - a);

export const Spark = 0, Smoke = 1, Fire = 2, Glow = 3, Chip = 4, Trail = 5, Orb = 6, Star = 7;
const Crack = 0, Wave = 1, Frost = 2, Sigil = 3, Arc = 4, Zone = 5, Telegraph = 6, Holy = 7, Vortex = 8, Rays = 9;

const blend = () => ({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const uniforms = () => ({ uTime: shared.uTime, uNoise: shared.uNoise });

const particleVertex = `attribute vec4 iA,iB,iC,iD,iE;uniform float uTime;varying vec2 q;varying vec4 vC;varying vec4 vD;
void main(){float age=uTime-iD.y,k=age/iD.z;if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 q=position.xy*2.;vC=iC;vD=vec4(iD.x,k,iD.w,iE.w);float e=exp(-iE.y*age);vec3 vel=iB.xyz*e,p=iA.xyz+iB.xyz*(iE.y>.01?(1.-e)/iE.y:age);p.y+=.5*iE.x*age*age;vel.y+=iE.x*age;
 if(iE.x<0.&&p.y<1.){p.y=1.;vel*=.1;}
 float s=max(.1,iA.w+iE.z*k);vec4 c=viewMatrix*vec4(p,1.);
 if(iD.x>4.5&&iD.x<5.5){vec4 t=viewMatrix*vec4(iA.xyz+iB.xyz,1.);vec2 d=t.xy-c.xy;float L=length(d);d=L>.01?d/L:vec2(1.,0.);c=mix(c,t,position.x+.5);c.xy+=vec2(-d.y,d.x)*q.y*s;}
 else if(iD.x<.5){vec3 v=(viewMatrix*vec4(vel,0.)).xyz;vec2 d=normalize(v.xy+vec2(1e-4,0.));float L=s*(1.+min(14.,length(v.xy)*.045));c.xy+=d*q.x*L+vec2(-d.y,d.x)*q.y*s;}
 else{float a=iB.w+age*(iD.x>3.5&&iD.x<4.5?6.:.6);c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*s;}
 c.z+=min(s*.6,14.);gl_Position=projectionMatrix*c;}`;
const particleFragment = `varying vec2 q;varying vec4 vC;varying vec4 vD;uniform float uTime;${cloudGLSL}
void main(){float r=length(q),a=0.,add=1.,k=vD.y,seed=vD.z,fade=1.-k*k;vec3 c=vC.rgb;
 if(vD.x<.5){float w=abs(q.y);a=smoothstep(1.,0.,w)*smoothstep(1.,.2,abs(q.x));a*=a*fade;c=mix(c,vec3(1.),smoothstep(.45,.0,w)*.35)*2.4;}
 else if(vD.x<1.5){float n=nf(q*1.3+seed*9.+vec2(0.,-k*.8));a=smoothstep(1.,.15,r+(.5-n)*1.1)*smoothstep(k*.75-.1,k*.75+.35,n+.15)*min(1.,k*6.)*(1.-k);c*=.55+.9*n;add=vD.w;}
 else if(vD.x<2.5){float n=nf(q*1.25+vec2(seed*7.,-uTime*1.7+seed)),f=1.-r+(n-.5)*1.3-k*.62;a=smoothstep(0.,.42,f);c=mix(c*vec3(1.,.38,.2),c,smoothstep(.1,.5,f));c=mix(c,vec3(1.,.93,.75),smoothstep(.7,1.25,f)*.6)*1.35;add=.7;a*=.8*fade;}
 else if(vD.x<3.5){a=pow(max(0.,1.-r),2.4)*fade;}
 else if(vD.x<4.5){float m=max(abs(q.x)*1.4+abs(q.y)*.7,abs(q.y));a=step(m,.8)*min(1.,(1.-k)*4.);c*=.6+.6*step(q.x,0.);add=0.;}
 else if(vD.x<5.5){float t=(q.x+1.)*.5,w=abs(q.y)/(1.-t*.75);a=smoothstep(1.,0.,w);a*=a*(1.-t)*(1.-t);c=mix(c,vec3(1.),smoothstep(.5,0.,w)*(1.-t)*.5)*2.2;}
 else if(vD.x<6.5){float an=atan(q.y,q.x),n=nf(vec2(an*1.27+uTime*1.1+seed*8.,r*2.6-uTime*1.9)),core=smoothstep(.5,.1,r+(n-.5)*.28),shell=exp(-pow((r-.46-(n-.5)*.16)*9.,2.));
  a=core+shell*.8+pow(max(0.,1.-r),3.)*.9;c=(c*(core*1.7+shell*2.4+pow(max(0.,1.-r),3.))+vec3(1.)*pow(core,3.)*1.5)/max(a,.01);add=.6;a=min(a,1.6);}
 else{float s=pow(max(0.,1.-abs(q.x)),8.)*smoothstep(.12,0.,abs(q.y))+pow(max(0.,1.-abs(q.y)),8.)*smoothstep(.12,0.,abs(q.x));a=(s*1.6+pow(max(0.,1.-r),4.))*fade;c*=2.;}
 a*=vC.a;gl_FragColor=vec4(c*a,min(a,1.)*(1.-add));}`;

const decalVertex = `attribute vec4 iA,iB,iC,iD;uniform float uTime;varying vec2 p;varying vec4 vC,vD,vE;
void main(){float k=(uTime-iC.y)/iC.z;if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}p=position.xz;vC=iB;vD=vec4(iC.x,k,iC.w,iA.w);vE=iD;
 float a=iD.x+(iC.x>3.5&&iC.x<4.5?k*iD.y:0.);vec3 o=position*iA.w;o.y=o.z*iD.z;o.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*o.xz;
 gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+o,1.);}`;
const decalFragment = `varying vec2 p;varying vec4 vC,vD,vE;uniform float uTime;${noiseGLSL}${cloudGLSL}
vec2 vh(vec2 p){return vec2(h21(p),h21(p+17.3));}
void main(){float r=length(p);if(r>1.)discard;float k=vD.y,seed=vD.z,R=vD.w,an=atan(p.y,p.x),px=max(fwidth(r),1e-4);vec3 uC=vC.rgb;vec4 o=vec4(0.);
 if(vD.x<.5){vec2 q=p*4.2+vec2(nf(p*3.+seed*9.),ng(p*3.+seed*5.))*1.1+seed*31.,c=floor(q),f=fract(q);float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float d=length(g+vh(c+g)-f);if(d<a){b=a;a=d;}else b=min(b,d);}
  float ray=abs(fract(an*1.432+.22*sin(r*9.)+nf(p*4.)*.3+seed)-.5)*r*2.4+.12*smoothstep(.3,0.,r),reach=smoothstep(0.,.12,k)*1.02,e=min((b-a)*1.1,ray*1.5),w=.10*(1.-r*.75);
  float in1=smoothstep(reach,reach-.25,r+(nf(p*7.)-.5)*.3),core=smoothstep(w,.0,e)*in1,gl=smoothstep(w*4.5,0.,e)*in1,heat=pow(1.-k,1.6);
  vec3 col=uC*(core*3.6*heat+gl*.5*heat*heat)+vec3(1.,.8,.5)*pow(core,4.)*1.6*heat*heat;float dark=(core*.92+gl*.4+smoothstep(.9,.1,r)*.28)*in1*smoothstep(1.,.7,k);
  o=vec4(col*smoothstep(1.,.85,r),dark*smoothstep(1.,.8,r));}
 else if(vD.x<1.5){float F=pow(k,.42)*.95,n=nf(vec2(an*4.,r*3.-k*2.)),d=(r-F)*7.,a=(exp(-d*d*9.)*1.2+smoothstep(-2.2,0.,d)*step(d,0.)*.45*n*1.6)*(1.-k)*(1.-k);o=vec4(uC*a*(.9+2.4*exp(-d*d*50.)),a*.1);}
 else if(vD.x<2.5){float vein=1.-abs(2.*nf(vec2(an*5.+nf(p*5.+seed*7.)*2.,r*5.))-1.),ed=smoothstep(min(1.,k*7.),min(1.,k*7.)-.3,r+(ng(p*6.)-.5)*.35),a=ed*smoothstep(1.,.62,k),v=pow(vein,5.);
  o=vec4((vec3(.16,.42,1.)*(.05+v*.55)+uC*v*.2)*a,a*(.16+.2*v));}
 else if(vD.x<3.5){float q=an+uTime*.5,l=min(min(abs(r-.93),abs(r-.86)*1.6),min(abs(r-.52),abs(r-.47)*1.5)),s=abs(fract(q*6./6.28318)-.5)*2.;l=min(l,abs(max(r-.86,(s*r*1.02-(.98-r)*.62))));
  float s2=abs(fract(-q*24./6.28318+uTime*.1)-.5)*r*.3;l=min(l,max(s2-.004,abs(r-.895)-.03));float a=(smoothstep(.006+px,.0,l)*2.4+smoothstep(.1,0.,l)*.3)*smoothstep(0.,.1,k)*smoothstep(1.,.7,k);o=vec4(uC*a*1.6,a*.1);}
 else if(vD.x<4.5){ // Sweeping blade: bright leading edge over torn streaks.
  float t=fract((an+3.14159)/6.28318)*1.6;if(t<1.){float u=1.-t,e=clamp((r-.42)/.58,0.,1.),n=nf(vec2(t*5.+uTime*3.,e*13.)),st=pow(ng(vec2(t*3.+uTime*4.,e*34.)),2.);
   float a=pow(u,1.7)*smoothstep(0.,.07,t)*smoothstep(0.,.55,e)*smoothstep(1.,.97,e),g=smoothstep(.86,.975,e)*smoothstep(1.,.985,e),s=sin(3.1416*min(1.,k*1.1+.12));
   o=vec4((uC*(a*(.3+1.7*st+.4*n))+(vec3(.9,.85,.8)*.45+uC)*g*pow(u,1.3)*2.4)*s,a*.25*n*s);}}
 else if(vD.x<5.5){ // Persistent area: clear rim, slow currents, almost clean centre.
  float n=nf(p*R*.012+vec2(uTime*.12,-uTime*.07)),m=ng(p*R*.03-vec2(uTime*.16,uTime*.05)),rim=smoothstep(.55,1.,r);
  float a=(.1+.42*rim*rim*rim+smoothstep(.52,.74,n)*.3*(.3+m))*smoothstep(1.,1.-max(px*1.5,.004),r);if(vE.y>.5)a+=smoothstep(.6,.8,m*n*2.)*.8;o=vec4(uC*a,a*.3);}
 else if(vD.x<6.5){ // Danger: the fill reaches the rim exactly when the hit lands.
  float g=vE.y,in1=smoothstep(g,g-max(px*2.,.012),r),edge=smoothstep(max(px*2.2,.02),0.,abs(r-g))*step(.02,g),rim=smoothstep(max(px*2.6,.024),0.,abs(r-.975)),h=abs(fract((p.x+p.y)*R*.028-uTime*.7)-.5);
  float a=.16+.32*in1+.12*smoothstep(.12,.0,h-.1)*in1;o=vec4(uC*(a+rim*2.6)+mix(uC,vec3(1.,.7,.25),.7)*edge*2.2,.34+.3*in1);o*=smoothstep(1.,1.-px*1.5,r);}
 else if(vD.x<7.5){float q=an+uTime*.12,s=abs(fract(q*8./6.28318)-.5)*2.,l=min(min(abs(r-.95),abs(r-.62)),abs(max(r-.9,s*r*.8-(.96-r)*.6)));float a=smoothstep(.006+px,0.,l)*1.3+smoothstep(.07,0.,l)*.22+pow(max(0.,1.-r),2.)*.3+.1*smoothstep(.5,.7,nf(p*3.-uTime*.1));o=vec4(uC*a*1.35,a*.12);}
 else if(vD.x<8.5){float s=nf(vec2(an*1.2732+r*5.-uTime*2.6,r*4.)),s2=ng(vec2(an*2.5465+r*8.-uTime*5.,r*7.)),a=smoothstep(.45,.75,s)*.3+pow(s2,3.)*1.1;a*=smoothstep(1.,.7,r)*smoothstep(.05,.3,r)*(1.-k*k);o=vec4(uC*a,a*.2);}
 else{float a=pow(max(0.,1.-r),1.6)*(.4+pow(nf(vec2(an*2.5465+seed*8.,seed)),2.)*3.)*(1.-k)*(1.-k);o=vec4(uC*a*1.6,0.);}
 gl_FragColor=o*vC.a;}`;

const boltVertex = `attribute vec4 iA,iB,iC,iD;uniform float uTime;varying vec2 s;varying vec4 vC;varying float vK;
float h(float n){return fract(sin(n*12.9898+iB.w*78.233)*43758.5453)-.5;}
vec3 node(float i,vec3 u,vec3 w){float t=i/18.,e=sin(3.14159*t)*iD.z,f=floor(uTime*26.)*7.;return mix(iA.xyz,iB.xyz,t)+(w*(h(i+f)*1.4+h(floor(i/4.)+f+90.)*1.5)+u*h(i+f+40.))*e;}
void main(){vK=(uTime-iD.x)/iD.y;if(vK<0.||vK>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}vC=iC;s=vec2(position.y*2.,position.x+.5);float i=s.y*18.;
 vec3 d=normalize(iB.xyz-iA.xyz+1e-3),w=normalize(cross(d,vec3(0.,1.,.01))),u=cross(w,d);vec4 a=viewMatrix*vec4(node(i,u,w),1.),b=viewMatrix*vec4(node(i+(i<17.5?1.:-1.),u,w),1.);
 vec2 n=normalize((b.xy-a.xy)*(i<17.5?1.:-1.)+1e-4);a.xy+=vec2(-n.y,n.x)*s.x*iA.w;a.z+=6.;gl_Position=projectionMatrix*a;}`;
const boltFragment = `varying vec2 s;varying vec4 vC;varying float vK;uniform float uTime;
void main(){float a=abs(s.x),f=(.75+.25*sin(uTime*90.))*pow(1.-vK,1.4);gl_FragColor=vec4((vec3(1.)*smoothstep(.16,.03,a)*3.2+vC.rgb*pow(1.-a,4.)*1.7)*f*vC.a,0.);}`;

function pool(group, base, names: string[], capacity: number, vertexShader: string, fragmentShader: string, order: number, ring: boolean) {
  const width = names.length * 4, data = new Float32Array(width * capacity), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  const buffer = new THREE.InstancedInterleavedBuffer(data, width, 1).setUsage(THREE.DynamicDrawUsage);
  names.forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...blend(), side: THREE.DoubleSide, uniforms: uniforms(), vertexShader, fragmentShader }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  group.add(mesh);
  let head = 0, start = 0, used = 0, wrapped = false;
  geo.instanceCount = 0;
  return {
    data,
    /** Returns the float offset of the next free record. */
    next() {
      if (head === capacity) { if (!ring) return -1; head = 0; wrapped = true; }
      return head++ * width;
    },
    finish() {
      if (ring) used = wrapped ? capacity : head; else used = head;
      geo.instanceCount = used;
      mesh.visible = used > 0;
      buffer.clearUpdateRanges();
      if (ring) {
        if (head < start) { buffer.addUpdateRange(start * width, (capacity - start) * width); if (head) buffer.addUpdateRange(0, head * width); }
        else if (head > start) buffer.addUpdateRange(start * width, (head - start) * width);
        if (head !== start) buffer.needsUpdate = true;
        start = head;
      } else {
        if (head) { buffer.addUpdateRange(0, head * width); buffer.needsUpdate = true; }
        head = 0;
      }
    },
    clear() { data.fill(0); head = start = used = 0; wrapped = false; buffer.clearUpdateRanges(); buffer.needsUpdate = true; }
  };
}

const hot = new Map<string, RGB>();
/** Normalised, slightly richer version of a game colour for glowing effects. */
export function glow(color: string): RGB {
  let c = hot.get(color);
  if (!c) {
    const [r, g, b] = rgb(color), peak = max(r, g, b, .02), low = min(r, g, b) * .55;
    c = [max(0, (r - low) / (peak - low)), max(0, (g - low) / (peak - low)), max(0, (b - low) / (peak - low))];
    hot.set(color, c);
  }
  return c;
}
export type Element = 'fire' | 'cold' | 'volt' | 'holy' | 'venom' | 'void' | 'blood' | 'steel';
const elements = new Map<string, Element>();
export function element(color: string): Element {
  let e = elements.get(color);
  if (!e) {
    const hsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(color || '#cbd5e1').getHSL(hsl);
    const { h, s } = hsl;
    e = s < .2 ? 'steel' : h < .025 || h > .92 ? 'blood' : h < .115 ? 'fire' : h < .185 ? 'holy' : h < .46 ? 'venom' : h < .6 ? 'cold' : h < .68 ? 'volt' : 'void';
    elements.set(color, e);
  }
  return e;
}

export function effects(group, renderer) {
  const quad = new THREE.PlaneGeometry(1, 1), flat = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), strip = new THREE.PlaneGeometry(1, 1, 18, 1);
  const P = ['iA', 'iB', 'iC', 'iD', 'iE'], D = ['iA', 'iB', 'iC', 'iD'];
  const lasting = pool(group, quad, P, 9000, particleVertex, particleFragment, 20, true), instant = pool(group, quad, P, 5000, particleVertex, particleFragment, 21, false);
  const marks = pool(group, flat, D, 360, decalVertex, decalFragment, 6, true), zones = pool(group, flat, D, 700, decalVertex, decalFragment, 5, false);
  const bolts = pool(group, strip, D, 420, boltVertex, boltFragment, 22, true);

  // Light field: additive splats seen from above.
  const fieldTarget = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const fieldScene = new THREE.Scene(), fieldCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), black = new THREE.Color(0), previous = new THREE.Color();
  const splatData = new Float32Array(900 * 8), splatGeo = new THREE.InstancedBufferGeometry(), splatBuffer = new THREE.InstancedInterleavedBuffer(splatData, 8, 1).setUsage(THREE.DynamicDrawUsage);
  splatGeo.index = quad.index; splatGeo.setAttribute('position', quad.attributes.position);
  splatGeo.setAttribute('iA', new THREE.InterleavedBufferAttribute(splatBuffer, 4, 0)); splatGeo.setAttribute('iB', new THREE.InterleavedBufferAttribute(splatBuffer, 4, 4));
  const splat = new THREE.Mesh(splatGeo, new THREE.ShaderMaterial({ uniforms: { uFieldAt: shared.uFieldAt, uGlow: { get value() { return graphics.lighting; } } }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute vec4 iA,iB;uniform vec3 uFieldAt;varying vec2 q;varying vec3 c;void main(){q=position.xy*2.;c=iB.rgb;gl_Position=vec4((iA.xy+q*iA.z-uFieldAt.xy)*uFieldAt.z*2.,0.,1.);}',
    fragmentShader: 'uniform float uGlow;varying vec2 q;varying vec3 c;void main(){float r=dot(q,q);if(r>1.)discard;float a=1.-r;gl_FragColor=vec4(c*uGlow*(a*a*.55+.45*a*a/(1.+r*22.)*1.6),1.);}' }));
  splat.frustumCulled = false;
  fieldScene.add(splat);
  shared.uField.value = fieldTarget.texture;
  let splats = 0, now = 0, budget = 600, fraction = 1, density = 1, fade = 1;
  const flashes: { x: number; z: number; r: number; c: RGB; i: number; at: number; life: number }[] = [];
  const sheets: { x: number; z: number; r: number; at: number; fade: number }[] = [];
  const recent: { x: number; z: number; r: number; at: number; fade: number }[] = [];

  function particle(p: typeof lasting, birth: number, kind: number, x, y, z, vx, vy, vz, size, life, c: RGB, alpha, gravity, drag, grow, add) {
    if (!fade) return;
    const o = p.next();
    if (o < 0) return;
    const d = p.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = kind === Trail ? 0 : random() * 6.28;
    d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = alpha * fade; d[o + 12] = kind; d[o + 13] = birth; d[o + 14] = life; d[o + 15] = random();
    d[o + 16] = gravity; d[o + 17] = drag; d[o + 18] = grow; d[o + 19] = add;
  }
  function decal(p: typeof lasting, kind: number, x, y, z, r, life, c: RGB, alpha = 1, angle = 0, arg = 0, tilt = 0) {
    if (!fade) return;
    const o = p.next();
    if (o < 0) return;
    const d = p.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = alpha * fade;
    d[o + 8] = kind; d[o + 9] = now; d[o + 10] = life; d[o + 11] = random(); d[o + 12] = angle; d[o + 13] = arg; d[o + 14] = tilt; d[o + 15] = 0;
  }
  const dust: Record<string, RGB> = { warm: [.1, .08, .075], cold: [.2, .32, .5], void: [.13, .05, .2], venom: [.06, .14, .04] };

  const fx = {
    /** Opacity of everything added until the next call. */
    fade(alpha = 1) { fade = alpha; },
    emit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: RGB, alpha = 1, gravity = 0, drag = 0, grow = 0, add = 1) {
      particle(lasting, now, kind, x, y, z, vx, vy, vz, size, life, c, alpha, gravity, drag, grow, add);
    },
    /** Drawn for this frame only. */
    sprite(kind: number, x: number, y: number, z: number, size: number, c: RGB, alpha = 1, vx = 0, vy = 0, vz = 0) {
      particle(instant, now, kind, x, y, z, vx, vy, vz, size, 1, c, alpha, 0, 0, 0, 1);
    },
    light(x: number, z: number, r: number, c: RGB, i: number) {
      if (splats >= 900 || !fade) return;
      i *= fade;
      const o = splats++ * 8;
      splatData[o] = x; splatData[o + 1] = z; splatData[o + 2] = r; splatData[o + 4] = c[0] * i; splatData[o + 5] = c[1] * i; splatData[o + 6] = c[2] * i;
    },
    flash(x: number, z: number, r: number, c: RGB, i: number, life: number) { if (fade && flashes.length < 160) flashes.push({ x, z, r, c, i: i * fade, at: now, life }); },
    /** Scales an emission count so huge fights thin out evenly. */
    count(n: number) { if (!fade) return 0; const k = Math.round(n * fraction * density + random() * .5); budget -= k; return k; },
    zone(x: number, y: number, z: number, r: number, color: string, alpha: number, lively = 0) { decal(zones, Zone, x, y, z, r, 1, glow(color), alpha * 1.15, 0, lively); },
    telegraph(x: number, z: number, r: number, color: string, progress: number) { decal(zones, Telegraph, x, 2.4, z, r, 1, glow(color), .9, 0, min(.975, progress)); },
    holy(x: number, z: number, r: number, color: string, alpha: number) { decal(zones, Holy, x, 2.2, z, r, 1, glow(color), alpha); fx.light(x, z, r * 1.2, glow(color), .5 * alpha); },
    vortex(x: number, y: number, z: number, r: number, c: RGB, alpha: number) { decal(zones, Vortex, x, y, z, r, 1, c, alpha); },
    sigil(x: number, z: number, r: number, color: string, life = 1.4) { const c = glow(color); decal(marks, Sigil, x, 2, z, r, life, c); fx.flash(x, z, r * 2, c, 1.6, life); },
    seal(x: number, z: number, r: number, color: string, alpha: number) {
      // A held sigil: sit in the middle of its lifetime every frame.
      if (!fade) return;
      const o = zones.next(), d = zones.data, c = glow(color);
      if (o < 0) return;
      d[o] = x; d[o + 1] = 2; d[o + 2] = z; d[o + 3] = r; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = alpha * fade; d[o + 8] = Sigil; d[o + 9] = now - .5; d[o + 10] = 1; d[o + 11] = 0; d[o + 12] = d[o + 13] = d[o + 14] = 0;
    },
    wave(x: number, z: number, r: number, c: RGB, life = .5, alpha = 1) { decal(marks, Wave, x, 3, z, r, life, c, alpha); },
    slash(x: number, y: number, z: number, angle: number, r: number, color: string, side = 1) {
      const c = glow(color);
      decal(marks, Arc, x, y, z, r, .24, c, 1.1, angle + (side > 0 ? 2.5 : 2.2), -1.5, side * .16);
      for (let i = fx.count(9); i > 0; i--) { const a = angle + around(.9); fx.emit(Spark, x + cos(a) * r * .8, y, z + sin(a) * r * .8, cos(a + 1.4) * 160, between(10, 90), sin(a + 1.4) * 160, between(.7, 1.4), between(.15, .4), c, 1, -300, 2); }
      fx.flash(x + cos(angle) * r * .5, z + sin(angle) * r * .5, r * 2.2, c, 1.1, .2);
    },
    cyclone(x: number, z: number, r: number, spin: number, color: string, dt: number) {
      if (!fade) return;
      const c = glow(color);
      for (let i = 0; i < 2; i++) { const o = zones.next(), d = zones.data; if (o < 0) break;
        d[o] = x; d[o + 1] = 24 + i * 6; d[o + 2] = z; d[o + 3] = r; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = 1.15 * fade; d[o + 8] = Arc; d[o + 9] = now - .4; d[o + 10] = 1; d[o + 11] = .3; d[o + 12] = -spin + i * PI; d[o + 13] = 0; d[o + 14] = .05 * (i ? 1 : -1); d[o + 15] = 0; }
      fx.vortex(x, 5, z, r * 1.05, c, .55);
      fx.light(x, z, r * 2.4, c, .9);
      for (let i = fx.count(dt * 90); i > 0; i--) { const a = around(PI); fx.emit(Spark, x + cos(a) * r * .92, between(12, 34), z + sin(a) * r * .92, -sin(a) * 230, between(10, 120), cos(a) * 230, between(.6, 1.3), between(.2, .5), c, 1, -260, 1.4); }
      for (let i = fx.count(dt * 45); i > 0; i--) { const a = around(PI); fx.emit(Smoke, x + cos(a) * r * .8, 5, z + sin(a) * r * .8, -sin(a) * 140, between(5, 30), cos(a) * 140, between(14, 26), between(.4, .9), dust.warm, .35, 0, 2, 36, 0); }
    },
    bolt(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: string, life = .3, width = 7) {
      if (!fade) return;
      const c = glow(color), jag = element(color) === 'volt' || element(color) === 'holy' || element(color) === 'cold', length = hypot(x2 - x1, z2 - z1);
      const line = (ax, ay, az, bx, by, bz, w, amp, l) => { const o = bolts.next(), d = bolts.data; d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = w; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = random() * 9; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = fade; d[o + 12] = now; d[o + 13] = l; d[o + 14] = amp; d[o + 15] = 0; };
      line(x1, y1, z1, x2, y2, z2, width, jag ? min(24, length * .14) : 1.5, life);
      if (jag) { line(x1, y1, z1, x2, y2, z2, width * .45, min(34, length * .2), life * .6);
        for (let i = 0; i < 2 * fraction; i++) { const t = between(.2, .9), x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line(x, y1 + (y2 - y1) * t, z, x + around(46), max(2, y1 + around(24)), z + around(46), width * .4, 9, life * .7); } }
      fx.flash(x2, z2, 170, c, 1.5, life); fx.flash((x1 + x2) / 2, (z1 + z2) / 2, max(110, length * .6), c, .6, life);
      fx.emit(Glow, x2, y2, z2, 0, 0, 0, 34, .22, c, .8);
      for (let i = fx.count(8); i > 0; i--) fx.emit(Spark, x2, y2, z2, around(180), between(20, 200), around(180), between(.6, 1.3), between(.2, .5), c, 1, -500, 1.5);
    },
    slam(x: number, z: number, r: number, color: string) {
      const c = glow(color), k = min(1.6, r / 110);
      decal(marks, Crack, x, 1.2, z, r * 1.12, 2.4, c); fx.wave(x, z, r * 1.5, c, .55); fx.flash(x, z, r * 2.4, c, 2.6, .45);
      for (let i = fx.count(22 * k); i > 0; i--) { const a = around(PI), v = between(60, 250), q = between(.1, .7) * r; fx.emit(Chip, x + cos(a) * q, 3, z + sin(a) * q, cos(a) * v * .55, between(90, 300), sin(a) * v * .55, between(1.4, 4), between(.7, 1.3), [.09, .078, .085], 1, -640, .4); }
      const n = fx.count(18 * k);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = between(110, 220); fx.emit(Smoke, x + cos(a) * r * .3, 8, z + sin(a) * r * .3, cos(a) * v, between(10, 46), sin(a) * v, between(22, 40), between(.7, 1.3), dust.warm, .5, 0, 3.2, 46, 0); }
      for (let i = fx.count(28 * k); i > 0; i--) { const a = around(PI), v = between(60, 330); fx.emit(Spark, x + around(20), 6, z + around(20), cos(a) * v, between(60, 320), sin(a) * v, between(.8, 1.9), between(.35, 1), c, 1, -520, 1); }
    },
    /** Area impact, dressed by the element its colour stands for. */
    impact(x: number, z: number, r: number, color: string) {
      // Dozens of explosions on one pack merge into a single readable blast.
      // A faded one never stands in for one that should be easier to see.
      if (!fade) return;
      let crowded = 0;
      for (const q of recent) if (q.fade >= fade && now - q.at < .14 && hypot(q.x - x, q.z - z) < (q.r + r) * .3) crowded++;
      if (recent.length > 40) recent.shift();
      recent.push({ x, z, r, at: now, fade });
      const c = glow(color), e = element(color), small = r < 48, k = min(1.7, r / 85) / (1 + crowded * .8);
      if (crowded > 5) return;
      if (crowded < 3) fx.wave(x, z, r * 1.3, c, small ? .32 : .5, (.35 + .5 * fraction) / (1 + crowded * .7));
      fx.flash(x, z, r * 2.1, c, (small ? 1 : 1.7) * (.3 + .7 * fraction) / (1 + crowded), small ? .22 : .4);
      if (e === 'cold') {
        // Rime spreads as one sheet: skip ground that is still frozen over.
        while (sheets.length && now - sheets[0].at > 1.3) sheets.shift();
        if (!small && !sheets.some(q => q.fade >= fade && hypot(q.x - x, q.z - z) < q.r * .85)) { sheets.push({ x, z, r, at: now, fade }); decal(marks, Frost, x, 1.4, z, r * 1.02, 1.7, c, .95 / (1 + sheets.length * .07)); }
        for (let i = fx.count(20 * k); i > 0; i--) { const a = around(PI), v = between(60, 300); fx.emit(Spark, x, 14, z, cos(a) * v, between(20, 220), sin(a) * v, between(.6, 1.5), between(.3, .9), [.6, .85, 1], 1, -300, 1.6); }
        for (let i = fx.count(9 * k); i > 0; i--) { const a = around(PI), v = between(50, 170); fx.emit(Smoke, x, 10, z, cos(a) * v, between(4, 30), sin(a) * v, between(18, 38), between(.6, 1.2), dust.cold, .26, 0, 2.4, 30, .4); }
        for (let i = fx.count(8 * k); i > 0; i--) { const a = around(PI), v = between(40, 160); fx.emit(Chip, x, 12, z, cos(a) * v, between(80, 220), sin(a) * v, between(1.4, 3.6), between(.5, .9), [.45, .8, 1.3], .9, -560, .6); }
        return;
      }
      if (e === 'steel') {
        for (let i = fx.count(20 * k); i > 0; i--) { const a = around(PI), v = between(90, 320); fx.emit(Spark, x, 18, z, cos(a) * v, between(10, 180), sin(a) * v, between(.7, 1.6), between(.2, .6), c, 1, -400, 2); }
        for (let i = fx.count(8 * k); i > 0; i--) { const a = around(PI), v = between(60, 160); fx.emit(Smoke, x, 8, z, cos(a) * v, between(8, 30), sin(a) * v, between(16, 32), between(.5, 1), dust.warm, .4, 0, 3, 34, 0); }
        return;
      }
      if (e === 'volt' || e === 'holy') {
        decal(marks, Rays, x, 4, z, r * 1.1, .34, c);
        if (e === 'volt') for (let i = 0; i < 3 * fraction; i++) { const a = around(PI), o = bolts.next(), d = bolts.data; d[o] = x; d[o + 1] = 16; d[o + 2] = z; d[o + 3] = 4; d[o + 4] = x + cos(a) * r * .9; d[o + 5] = 5; d[o + 6] = z + sin(a) * r * .9; d[o + 7] = random() * 9; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = fade; d[o + 12] = now; d[o + 13] = .24; d[o + 14] = r * .13; d[o + 15] = 0; }
        for (let i = fx.count(24 * k); i > 0; i--) { const a = around(PI), v = between(80, 340); fx.emit(e === 'holy' && i % 3 === 0 ? Star : Spark, x, 16, z, cos(a) * v, between(20, 260), sin(a) * v, e === 'holy' && i % 3 === 0 ? between(4, 9) : between(.7, 1.6), between(.3, .8), c, 1, -340, 1.8); }
        return;
      }
      const smoke = e === 'void' ? dust.void : e === 'venom' ? dust.venom : dust.warm;
      if (!small && crowded < 2) fx.emit(Glow, x, 20, z, 0, 0, 0, r * 1.2, .2, c, .6);
      for (let i = fx.count(15 * k); i > 0; i--) { const a = around(PI), v = between(20, 150); fx.emit(Fire, x + around(8), 18 + around(8), z + around(8), cos(a) * v, between(-10, 110), sin(a) * v, between(12, 28), between(.3, .7), c, 1, 0, 3, 22); }
      for (let i = fx.count(6 * k); i > 0; i--) fx.emit(Smoke, x + around(20), 26, z + around(20), around(50), between(30, 80), around(50), between(22, 38), between(.7, 1.4), smoke, .5, 0, 1.6, 26, 0);
      for (let i = fx.count(24 * k); i > 0; i--) { const a = around(PI), v = between(80, 360); fx.emit(Spark, x, 20, z, cos(a) * v, between(20, 260), sin(a) * v, between(.7, 1.8), between(.3, .9), c, 1, -420, 1.4); }
    },
    begin(t: number, dt: number, detail: number) {
      if (t < now - .5) { lasting.clear(); marks.clear(); bolts.clear(); flashes.length = recent.length = sheets.length = 0; }
      now = t; density = detail; splats = 0; fade = 1;
      budget = min(520, budget + dt * 5200); fraction = min(1, max(.12, budget / 300));
    },
    finish() {
      fade = 1;
      for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i], k = 1 - (now - f.at) / f.life; if (k <= 0) { flashes[i] = flashes[flashes.length - 1]; flashes.pop(); continue; } fx.light(f.x, f.z, f.r, f.c, f.i * k * k); }
      for (const p of [lasting, instant, marks, zones, bolts]) p.finish();
      splatGeo.instanceCount = splats;
      if (splats) { splatBuffer.clearUpdateRanges(); splatBuffer.addUpdateRange(0, splats * 8); splatBuffer.needsUpdate = true; }
      renderer.getClearColor(previous); const alpha = renderer.getClearAlpha();
      renderer.setClearColor(black, 1); renderer.setRenderTarget(fieldTarget); renderer.render(fieldScene, fieldCam); renderer.setRenderTarget(null); renderer.setClearColor(previous, alpha);
    },
    reset() { for (const p of [lasting, marks, bolts]) p.clear(); flashes.length = recent.length = sheets.length = 0; }
  };
  return fx;
}
export type Fx = ReturnType<typeof effects>;

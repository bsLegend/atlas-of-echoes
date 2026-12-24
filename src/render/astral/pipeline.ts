// Post pipeline: HDR scene, contact shading, bloom and the Astral grade.
import { cloudGLSL, drawScreen, noiseGLSL, screenPass, shared } from './shared';
import type { Mood } from './moods';
import { graphics, type Tier } from './quality';

const contact = `uniform sampler2D tD;uniform mat4 uIP,uP;uniform vec2 uPx;uniform float uR;
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 vp(vec2 u){float d=texture2D(tD,u).r;vec4 q=uIP*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}
void main(){vec3 p=vp(vUv),dx=vp(vUv+vec2(uPx.x,0))-p,dx2=p-vp(vUv-vec2(uPx.x,0)),dy=vp(vUv+vec2(0,uPx.y))-p,dy2=p-vp(vUv-vec2(0,uPx.y));
 if(abs(dx2.z)<abs(dx.z))dx=dx2;if(abs(dy2.z)<abs(dy.z))dy=dy2;vec3 n=normalize(cross(dx,dy));
 float a=h(gl_FragCoord.xy)*6.283,o=0.,R=uR*uP[1][1]/-p.z*.5;
 for(int i=0;i<9;i++){float r=(float(i)+.5)/9.,t=a+float(i)*2.4;vec2 u=vUv+vec2(cos(t)*uPx.x/uPx.y,sin(t))*r*R;vec3 v=vp(u)-p;float l=length(v);
  o+=max(0.,dot(v,n)/max(l,.001)-.12)*smoothstep(uR*1.6,uR*.2,l);}
 gl_FragColor=vec4(1.-min(1.,o/9.*2.2),0.,0.,1.);}`;
const blur = 'uniform sampler2D tS;uniform vec2 uPx;void main(){float s=0.;for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2)s+=texture2D(tS,vUv+vec2(x,y)*uPx).r;gl_FragColor=vec4(s*.25,0.,0.,1.);}';
const down = `uniform sampler2D tS;uniform vec2 uPx;uniform float uT;
vec3 tap(vec2 o){vec3 s=min(texture2D(tS,vUv+o*uPx).rgb,vec3(24.));if(uT>0.){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-uT)/max(l,.001)/(1.+l*.12);}return s;}
void main(){gl_FragColor=vec4(tap(vec2(0.))*.25+(tap(vec2(-1.1,-1.1))+tap(vec2(1.1,-1.1))+tap(vec2(-1.1,1.1))+tap(vec2(1.1,1.1)))*.1875,1.);}`;
const up = `uniform sampler2D tS,tB;uniform vec2 uPx;void main(){vec3 c=texture2D(tS,vUv).rgb*4.;
 c+=(texture2D(tS,vUv+vec2(uPx.x,0.)).rgb+texture2D(tS,vUv-vec2(uPx.x,0.)).rgb+texture2D(tS,vUv+vec2(0.,uPx.y)).rgb+texture2D(tS,vUv-vec2(0.,uPx.y)).rgb)*2.;
 c+=texture2D(tS,vUv+uPx).rgb+texture2D(tS,vUv-uPx).rgb+texture2D(tS,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tS,vUv+uPx*vec2(-1.,1.)).rgb;gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/16.,1.);}`;
const grade = `uniform sampler2D tC,tB,tO,tD;uniform mat4 uIVP;uniform float uAO,uBloom,uBright,uColor,uTime,uMist,uFar,uFade,uVig,uSea,uLight;uniform vec3 uEye,uFogC,uMistC,uShade,uHero;
${noiseGLSL}${cloudGLSL}
// Moonlit fog bank on the sea around the hideout. Its top rises towards the horizon, where it swallows the edge of the sky.
vec3 seaFog(vec3 c,vec3 p){
 vec3 d=normalize(p-uEye);float far=min(length(p-uEye),d.z<0.?(-1620.-uEye.z)/d.z:7000.),near=d.y<0.?max(0.,(170.-uEye.y)/d.y):0.,through=1.;vec3 lit=vec3(0.);
 float st=max(0.,far-near)/16.,jit=h21(gl_FragCoord.xy);
 for(int i=0;i<16;i++){vec3 q=uEye+d*(near+st*(float(i)+jit));float away=smoothstep(200.,-1500.,q.z),top=70.+120.*away*away;
  float n=nf(q.xz*.0011+vec2(uTime*.006,uTime*.003)),m=ng(q.xz*.0034+vec2(-uTime*.012,q.y*.0016+uTime*.005)),h=max(0.,q.y+450.)-(n-.5)*330.-(m-.5)*150.;
  float a=1.-exp(-st*.0108*(.6+1.5*away)*uSea*exp(-max(h,0.)/top)*smoothstep(150.,-60.,q.y));
  vec3 tone=mix(vec3(.026,.042,.085),vec3(.15,.19,.29),clamp(.2+h/(top*2.6)+(m-.5)*1.3+(n-.5)*.7,0.,1.));tone+=vec3(.05,.012,.045)*away*n;
  lit+=tone*a*through;through*=1.-a;}
 return c*through+lit;}
vec3 aces(vec3 x){x*=.62;return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(tC,vUv).rgb;float d=texture2D(tD,vUv).r;vec4 w=uIVP*vec4(vec3(vUv,d)*2.-1.,1.);vec3 p=w.xyz/w.w;
 if(d<.9999){
  c*=mix(vec3(1.),mix(uShade,vec3(1.),texture2D(tO,vUv).r),uAO);
  float r=length(p.xz-uHero.xz);c=mix(c,uFogC,smoothstep(uFar*.5,uFar*1.25,r)*uFade);
  float mi=nf(p.xz*.0052+vec2(uTime*.03,uTime*.012))*ng(p.xz*.013-vec2(uTime*.05,0.))*2.6;
  c+=uMistC*uMist*mi*exp(-max(p.y,0.)*.045)*(.3+.7*smoothstep(80.,520.,r));
 }
 if(uSea>0.)c=seaFog(c,p);
 c+=texture2D(tB,vUv).rgb*uBloom;c*=uBright;
 // Keep the hue of very bright effects while they roll off to white.
 float pk=max(c.r,max(c.g,c.b));vec3 hp=c/max(pk,1e-4)*aces(vec3(pk)).r;c=mix(aces(c),hp,.68*smoothstep(.5,2.5,pk));c=mix(c,vec3(1.),smoothstep(5.,26.,pk)*.8);
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uColor);c+=mix((uShade-dot(uShade,vec3(.2126,.7152,.0722)))*.45,vec3(.034,.018,-.014),smoothstep(0.,.75,l))*(.35+.65*(1.-abs(l*2.-1.)));
 c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.3);
 vec2 v=vUv-.5;c*=1.-uVig*smoothstep(.22,.95,length(v*vec2(1.,.86))*1.25);
 c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
 c+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.012;gl_FragColor=vec4(c*uLight,1.);}`;

export interface Atmosphere { fog: any; mist: any; shade: any; mistAmount: number; far: number; fade: number; vignette: number;
  /** Fog on the sea around the hideout, and overall brightness for fades. */
  sea: number; light: number }
export function postPipeline(renderer) {
  const v = value => ({ value }), px = () => v(new THREE.Vector2());
  const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const mAO = screenPass(contact, { tD: v(null), uIP: v(null), uP: v(null), uPx: px(), uR: v(20) }), mBlur = screenPass(blur, { tS: v(null), uPx: px() });
  const mDown = screenPass(down, { tS: v(null), uPx: px(), uT: v(0) }), mUp = screenPass(up, { tS: v(null), tB: v(null), uPx: px() });
  const mGrade = screenPass(grade, { tC: v(null), tB: v(null), tO: v(null), tD: v(null), uIVP: v(new THREE.Matrix4()), uAO: v(1), uBloom: v(.8), uBright: v(1.24), uColor: v(1.04), uMist: v(.12), uFar: v(900), uFade: v(.9), uVig: v(.45), uSea: v(0), uLight: v(1), uEye: v(new THREE.Vector3()),
    uFogC: v(new THREE.Color()), uMistC: v(new THREE.Color()), uShade: v(new THREE.Color()), uTime: shared.uTime, uHero: shared.uHero, uNoise: shared.uNoise });
  let main, aoA, aoB, mips = [], ups = [], tier: Tier, warm;
  const each = f => [main, aoA, aoB, ...mips, ...ups].forEach(t => t && f(t));

  function build(w: number, h: number) {
    each(t => { t.depthTexture?.dispose(); t.dispose(); });
    main = new THREE.WebGLRenderTarget(w, h, { ...half, depthBuffer: true, samples: tier.samples });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const at = n => new THREE.WebGLRenderTarget(Math.max(2, w >> n), Math.max(2, h >> n), half);
    aoA = at(1); aoB = at(1);
    mips = [1, 2, 3, 4, 5, 6].map(at);
    ups = [1, 2, 3, 4, 5].map(at);
  }
  return {
    get size() { return main ? [main.width, main.height] : null; },
    setTier(next: Tier) { tier = next; each(t => { t.depthTexture?.dispose(); t.dispose(); }); main = null; },
    /** Compiles and uploads everything in the scene without showing it. */
    prewarm(scene, cam) {
      warm ??= new THREE.WebGLRenderTarget(8, 8, { ...half, depthBuffer: true });
      renderer.setRenderTarget(warm);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
    },
    render(scene, cam, air: Atmosphere) {
      const size = renderer.getDrawingBufferSize(mBlur.uniforms.uPx.value), w = Math.round(size.x * tier.scale), h = Math.round(size.y * tier.scale);
      if (!main || main.width !== w || main.height !== h) build(w, h);
      renderer.setRenderTarget(main);
      renderer.render(scene, cam);
      const depth = main.depthTexture;
      if (tier.contact) {
        Object.assign(mAO.uniforms.tD, { value: depth }); mAO.uniforms.uP.value = cam.projectionMatrix; mAO.uniforms.uIP.value = cam.projectionMatrixInverse;
        mAO.uniforms.uPx.value.set(1 / aoA.width, 1 / aoA.height); drawScreen(renderer, mAO, aoA);
        mBlur.uniforms.tS.value = aoA.texture; mBlur.uniforms.uPx.value.set(1 / aoA.width, 1 / aoA.height); drawScreen(renderer, mBlur, aoB);
      }
      let from = main;
      const bloom = graphics.bloom > 0;
      if (bloom) mips.forEach((m, i) => { mDown.uniforms.tS.value = from.texture; mDown.uniforms.uPx.value.set(1 / from.width, 1 / from.height); mDown.uniforms.uT.value = i ? 0 : 1.05; drawScreen(renderer, mDown, m); from = m; });
      if (bloom) for (let i = 4; i >= 0; i--) { mUp.uniforms.tS.value = from.texture; mUp.uniforms.tB.value = mips[i].texture; mUp.uniforms.uPx.value.set(1 / from.width, 1 / from.height); drawScreen(renderer, mUp, ups[i]); from = ups[i]; }
      const u = mGrade.uniforms;
      u.uBloom.value = .8 * graphics.bloom; u.uBright.value = 1.24 * graphics.brightness; u.uColor.value = 1.04 * graphics.color;
      u.tC.value = main.texture; u.tB.value = from.texture; u.tO.value = aoB.texture; u.tD.value = depth; u.uAO.value = tier.contact ? .85 : 0;
      u.uIVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
      u.uFogC.value.copy(air.fog); u.uMistC.value.copy(air.mist); u.uShade.value.copy(air.shade); u.uMist.value = air.mistAmount * graphics.mist; u.uFar.value = air.far; u.uFade.value = air.fade; u.uVig.value = air.vignette * graphics.vignette;
      u.uSea.value = air.sea * graphics.mist; u.uLight.value = air.light; u.uEye.value.setFromMatrixPosition(cam.matrixWorld);
      drawScreen(renderer, mGrade, null);
    }
  };
}

const skies = new Map<Mood, any>();
/** The sky, its main light and a warm horizon, blurred into reflections. Kept per mood. */
export function skylight(renderer, mood: Mood) {
  if (skies.has(mood)) return skies.get(mood);
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  const sky = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(mood.sky) }, b: { value: new THREE.Color(mood.shade).multiplyScalar(.35) }, c: { value: new THREE.Color(mood.bounce).multiplyScalar(2) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;uniform vec3 a,b,c;void main(){float y=normalize(d).y;gl_FragColor=vec4(y>0.?mix(b,a,pow(y,.6))*1.6:mix(b,c,pow(-y,.5)),1.);}' });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), sky));
  for (const [x, y, z, w, h, color, power] of [[-22, 26, -14, 14, 20, mood.key, 7], [24, 10, 16, 8, 18, 0xffd08a, 4], [4, 30, 20, 20, 5, 0xffffff, 2], [-6, 5, -32, 30, 3, 0xffd08a, 3]]) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    card.position.set(x, y, z); card.lookAt(0, 0, 0); scene.add(card);
  }
  const texture = pmrem.fromScene(scene, .03).texture;
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  skies.set(mood, texture);
  pmrem.dispose();
  return texture;
}

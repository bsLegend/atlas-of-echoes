// Height-first ground. The relief is synthesised on the GPU, then its normal,
// cavity and wear come from the same height so every crack catches the light.
import type { Water } from '../../data/surroundings';
import { cloudGLSL, drawScreen, fieldGLSL, noiseGLSL, screenPass, shared } from './shared';

const periodic = noiseGLSL + `
float ph(vec2 i,float f,float s){return h21(mod(i,f)+s*13.7+.31);}
float pn(vec2 u,float f,float s){vec2 p=u*f,i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(ph(i,f,s),ph(i+vec2(1,0),f,s),q.x),mix(ph(i+vec2(0,1),f,s),ph(i+1.,f,s),q.x),q.y);}
float pf(vec2 u,float f,float s){return pn(u,f,s)*.5+pn(u,f*2.,s+1.)*.27+pn(u,f*4.,s+2.)*.15+pn(u,f*8.,s+3.)*.08;}
vec3 pv(vec2 u,float f,float s){vec2 p=u*f,i=floor(p),q=fract(p);float a=9.,b=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(ph(i+g,f,s),ph(i+g,f,s+5.));float d=length(g+o*.86+.07-q);if(d<a){b=a;a=d;id=ph(i+g,f,s+9.);}else b=min(b,d);}
 return vec3(a,b,id);}
`;
// Output: height, brightness, roughness, secondary-material weight.
const relief: Record<string, string> = {
  marble: `
    float rows[8];rows[0]=0.;rows[1]=.146;rows[2]=.262;rows[3]=.422;rows[4]=.547;rows[5]=.684;rows[6]=.856;rows[7]=1.;
    vec2 w=fract(u+(vec2(pf(u,24.,1.),pf(u,24.,9.))-.5)*.008);float y0=0.,y1=1.,r=0.;
    for(int i=0;i<7;i++)if(w.y>=rows[i]&&w.y<rows[i+1]){y0=rows[i];y1=rows[i+1];r=float(i);}
    float x=w.x*6.+ph(vec2(r,3.),97.,2.)*6.,c=floor(x);
    float l=c+.5*(ph(vec2(mod(c,6.),r),97.,4.)-.5),n=c+1.+.5*(ph(vec2(mod(c+1.,6.),r),97.,4.)-.5);
    if(x<l){n=l;c-=1.;l=c+.5*(ph(vec2(mod(c,6.),r),97.,4.)-.5);}else if(x>=n){l=n;c+=1.;n=c+1.+.5*(ph(vec2(mod(c+1.,6.),r),97.,4.)-.5);}
    vec2 id=vec2(mod(c,6.),r);float t=ph(id,97.,6.),o=ph(id,97.,7.),cr=ph(id,97.,8.),A=ph(id,97.,10.)-.5,B=ph(id,97.,11.)-.5;
    vec2 q=vec2((x-l)/(n-l),(w.y-y0)/(y1-y0))-.5,sz=vec2((n-l)/6.,y1-y0)*512.,d=abs(q)*2.*sz-sz+13.;
    float e=length(max(d,0.))+min(max(d.x,d.y),0.)-13.;float bev=1.-pow(1.-clamp((1.-e)/8.,0.,1.),2.2);
    float f=pf(u,10.,30.),g=pn(u,256.,20.),chip=max(0.,pn(u,42.,40.)-.7)*2.4*(1.-min(1.,-e/34.));
    float ck=1.;if(cr>.7)ck=min(1.,abs(pf(u,7.,50.+floor(o*3.)*4.)-.5+q.x*.12)/.0055);
    float h=bev*(.66+t*.14+q.x*A*.18+q.y*B*.18)+f*.12+g*.03-chip*.4-(1.-ck)*.2*bev;
    float v=(.62+t*.34+(f-.5)*.6)*(.34+.66*bev)*(.55+.45*ck);
    o_=vec4(h,v,.62+(1.-bev)*.3-f*.2+g*.12,mix(o*.75,1.,(1.-bev)*.6));`,
  loam: `
    float a=pf(u,8.,60.),b=pf(u,30.,70.),g=pn(u,256.,20.),soil=clamp((a-.52)*7.+(b-.5)*2.6,0.,1.),bl=pn(u,380.,80.)*.55+pn(u,190.,81.)*.45;
    vec3 k=pv(u,46.,90.);float peb=smoothstep(.34,.16,k.x)*step(.72,k.z)*soil,leaf=smoothstep(.3,.22,k.x)*step(k.z,.09)*(1.-soil*.5);
    o_=vec4(a*.42+b*.2+(1.-soil)*bl*.42+peb*.3+leaf*.12,mix(.42+bl*.62,.62+b*.34-g*.12,soil)*(1.+peb*.6+leaf*.5),.93-soil*.12-peb*.2,clamp(soil+leaf*.8,0.,1.));`,
  sand: `
    float a=pf(u,5.,60.),b=pf(u,26.,70.),g=pn(u,512.,20.),wv=u.y*34.+u.x*5.+a*7.+b*.8,rp=.5+.5*sin(wv*6.28318);rp=pow(rp,1.5)*smoothstep(.3,.62,pf(u,4.,33.)+.12);
    vec3 k=pv(u,38.,90.);float peb=smoothstep(.26,.12,k.x)*step(.82,k.z);
    o_=vec4(a*.5+rp*.2+b*.1+g*.035+peb*.24,.74+(a-.5)*.4+rp*.16+(g-.5)*.2+peb*.25,.9-peb*.3,clamp((b-.55)*3.+peb,0.,1.));`,
  clay: `
    float a=pf(u,6.,60.),b=pf(u,28.,70.),g=pn(u,300.,20.);vec2 w=u+(vec2(pf(u,18.,3.),pf(u,18.,8.))-.5)*.03;vec3 k=pv(w,11.,90.),j=pv(w,27.,95.);
    float c=smoothstep(.0,.07,k.y-k.x),c2=mix(1.,smoothstep(0.,.08,j.y-j.x),smoothstep(.5,.62,a));float peb=smoothstep(.26,.1,pv(u,44.,99.).x)*step(.8,pv(u,44.,99.).z);
    float cup=k.x*k.x*.22;o_=vec4((.5+k.z*.12+cup)*mix(.45,1.,c)*mix(.75,1.,c2)+b*.14+g*.04+peb*.2,(.6+k.z*.3+(b-.5)*.5)*mix(.38,1.,c)*mix(.6,1.,c2)+peb*.2,.88-k.z*.1,clamp((a-.45)*2.+k.z*.4,0.,1.));`,
  ice: `
    float a=pf(u,5.,60.),b=pf(u,24.,70.),g=pn(u,256.,20.);vec2 w=u+(vec2(pf(u,9.,3.),pf(u,9.,8.))-.5)*.09;vec3 k=pv(w,5.,90.),j=pv(w,13.,95.);
    float c=1.-smoothstep(0.,.03,k.y-k.x),c2=(1.-smoothstep(0.,.02,j.y-j.x))*.6,snow=smoothstep(.5,.66,a+(b-.5)*.4);
    o_=vec4(.55+k.z*.05-c*.35*(1.-snow)-c2*.12*(1.-snow)+snow*(.2+b*.14+g*.05)+a*.06,mix(.5+k.z*.18+(b-.5)*.3+c*.5+c2*.4,.95+(b-.5)*.24,snow),mix(.14+b*.16,.85,snow),snow);`
};

const cache = new Map<string, any[]>();
const target = (size: number, half: boolean) => new THREE.WebGLRenderTarget(size, size, {
  depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: !half,
  type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: half ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter, anisotropy: half ? 1 : 8 });

export function synthesize(renderer, kind: string) {
  let maps = cache.get(kind);
  if (maps) return maps;
  const size = 1024, raw = target(size, true), tone = target(size, false), slope = target(size, false);
  const first = screenPass(periodic + 'void main(){vec2 u=vUv;vec4 o_;' + relief[kind] + 'gl_FragColor=o_;}', {});
  drawScreen(renderer, first, raw);
  const second = pass => screenPass(`uniform sampler2D tH;float at(ivec2 o){return texelFetch(tH,(ivec2(gl_FragCoord.xy)+o+${size})%${size},0).r;}
    void main(){vec4 s=texelFetch(tH,ivec2(gl_FragCoord.xy),0);
    ${pass ? `float dx=(at(ivec2(1,0))-at(ivec2(-1,0)))*9.5,dy=(at(ivec2(0,1))-at(ivec2(0,-1)))*9.5,l=length(vec3(dx,dy,1.));gl_FragColor=vec4(-dx/l*.5+.5,-dy/l*.5+.5,s.b,1.);`
      : `float c=max(0.,(at(ivec2(9,0))+at(ivec2(-9,0))+at(ivec2(0,9))+at(ivec2(0,-9)))*.25-s.r)*2.2+max(0.,.42-s.r)*${kind === 'marble' ? '1.4' : '.35'};gl_FragColor=vec4(s.g*.7,s.a,s.r,min(1.,c));`}}`,
    { tH: { value: raw.texture } });
  for (const [i, to] of [tone, slope].entries()) {
    const material = second(i);
    drawScreen(renderer, material, to);
    material.dispose();
  }
  first.dispose();
  raw.dispose();
  renderer.setRenderTarget(null);
  maps = [tone.texture, slope.texture];
  cache.set(kind, maps);
  return maps;
}

export function cloudTexture(renderer) {
  const out = target(512, false), material = screenPass(periodic + 'void main(){gl_FragColor=vec4(pf(vUv,8.,1.),pf(vUv,8.,21.),pn(vUv,64.,5.),1.);}', {});
  drawScreen(renderer, material, out);
  material.dispose();
  renderer.setRenderTarget(null);
  return out.texture;
}

/** Heaped puffs for the clouds: large banks in red, small ones in green. */
export function puffTexture(renderer) {
  const out = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const material = screenPass(periodic + `
    float puff(vec2 u,float f,float s){float d=pv(u,f,s).x;return sqrt(max(0.,1.-d*d*1.35));}
    void main(){vec2 w=vUv+(vec2(pf(vUv,6.,3.),pf(vUv,6.,8.))-.5)*.07,v=vUv+(vec2(pf(vUv,14.,5.),pf(vUv,14.,2.))-.5)*.03;
      float bank=smoothstep(.3,.68,pf(vUv,4.,11.));
      gl_FragColor=vec4(puff(w,5.,40.)*.42*(.4+.6*bank)+bank*.3+puff(w,12.,50.)*.2+puff(v,27.,60.)*.08,puff(w,9.,70.)*.55+puff(v,21.,80.)*.3+puff(v,46.,90.)*.15,0.,1.);}`, {});
  drawScreen(renderer, material, out);
  material.dispose();
  renderer.setRenderTarget(null);
  return out.texture;
}

export interface GroundLook { base: string; second: string; glow: string; sea: string; inlay: boolean; water: boolean; wet: number; veins?: number; seal?: any; edge?: EdgeLook;
  /** One grand seal at a place in pixels and its size, instead of small ones all over the floor.
   *  It has no sign in the middle, where the encounter stands. */
  sealAt?: [x: number, y: number, size: number] }
/** The look of everything outside the floor. The mask then holds distances to the floor and to dry land. */
export interface EdgeLook {
  /** Pixels the mask reaches beyond the grid, and the brightness of dry ground out there. */
  pad: number; shade: number; water?: Water;
  /** Leaves the outside open from this many tiles beyond the floor, draws only the water, or lets embers glow in the cracks. */
  cut?: number; lower?: boolean; ember?: boolean;
}
export function groundMaterial(renderer, kind: string, mask, width: number, height: number, look: GroundLook) {
  const { edge } = look;
  const [tone, slope] = synthesize(renderer, kind), color = (c: string) => new THREE.Color(c);
  const own = { tA: { value: tone }, tN: { value: slope }, tM: { value: mask }, tSeal: { value: look.seal ?? mask }, uSize: { value: new THREE.Vector2(width, height) },
    uC1: { value: color(look.base) }, uC2: { value: color(look.second) }, uGlow: { value: color(look.glow) }, uSea: { value: color(look.sea) }, uWet: { value: look.wet }, uVeins: { value: look.veins ?? 1 }, uSealAt: { value: new THREE.Vector3(...(look.sealAt ?? [0, 0, 1])) },
    uShade: { value: edge?.shade ?? 1 }, uShallow: { value: color(edge?.water?.shallow ?? '#000') }, uDeep: { value: color(edge?.water?.deep ?? '#000') }, uFlow: { value: new THREE.Vector2(edge?.water?.foam, edge?.water?.glow) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: .9 });
  mat.defines = { ...mat.defines, ...(look.inlay && { INLAY: '' }), ...(look.water && { WATER: '' }), ...(look.seal && { SEAL: '' }), ...(look.sealAt && { ONE_SEAL: '' }),
    ...(edge && { EDGE: '', EDGE_PAD: edge.pad.toFixed(1), ...(edge.water && { LIQUID: '' }), ...(edge.cut !== undefined && { CUT: edge.cut.toFixed(2) }), ...(edge.lower && { LOWER: '' }), ...(edge.ember && { EMBER: '' }) }) };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = 'varying vec3 vW;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = `varying vec3 vW;uniform sampler2D tA,tN,tM,tSeal;uniform vec2 uSize;uniform vec3 uC1,uC2,uGlow,uSea,uHero;uniform float uTime,uWet,uShade,uVeins;uniform vec3 uShallow,uDeep;uniform vec2 uFlow;uniform vec3 uSealAt;float gR,gM,gC;vec3 gN,gE;\n` + cloudGLSL + fieldGLSL + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 p=vW.xz; vec4 A=texture2D(tA,p/512.),Q=texture2D(tN,p/512.);
        float big=nf(p*.0042),mid=nf(p*.017+3.),mask=texture2D(tM,p/uSize).r;
        #ifdef EDGE
        vec2 gap2=(.5-texture2D(tM,(p+EDGE_PAD)/(uSize+2.*EDGE_PAD)).rg)*16.;float dEdge=gap2.x,dLand=gap2.y;
        #endif
        vec3 al=A.r*1.43*mix(uC1,uC2,clamp(A.g*.8+(big-.5)*1.1,0.,1.))*(.55+.9*mid);
        { float worn=smoothstep(.5,.72,nf(p*.0075+11.)),stain=smoothstep(.56,.74,ng(p*.0045+7.));al*=1.+.4*worn-.42*stain;al=mix(al,al*vec3(.8,1.02,.86),stain*.6); }
        gN=vec3((Q.xy*2.-1.)*1.35,0.);gR=Q.z;gC=A.a;gM=0.;gE=vec3(0.);
        float wet=smoothstep(.54,.7,nf(p*.0065+5.)+(.5-A.b)*.34)*uWet;
        al*=mix(1.,.4,wet);gR=mix(gR,.07+.12*mid,wet);gN.xy*=1.-.88*smoothstep(.35,.9,wet);
        #ifdef INLAY
        { // Brass astrolabes let into the flagstones; starlight pools in the grooves.
          #ifdef ONE_SEAL
            vec2 d=(p-uSealAt.xy)/uSealAt.z;
          #else
            vec2 d=p-(floor((p-288.)/1152.)+.5)*1152.-288.;
          #endif
          float r=length(d);
          if(r<206.){float an=atan(d.y,d.x),px=max(fwidth(r)*.7,.5);
            #if defined(SEAL)&&!defined(ONE_SEAL)
              float ln=min(min(abs(r-196.)-2.6,abs(r-184.)-.9),abs(r-132.)-1.4);vec4 mark=texture2D(tSeal,d/236.+.5);ln=min(ln,mix(4.,-1.,mark.a));
            #else
              float ln=min(min(abs(r-196.)-2.6,abs(r-184.)-.9),min(abs(r-96.)-2.,abs(r-60.)-1.));
              float s=abs(fract(an*12./6.28318)-.5)*2.;ln=min(ln,abs(max(abs(r-140.)-38.,(s*r*.26-(178.-r)*.24)))-1.1);
            #endif
            #ifdef ONE_SEAL
              ln+=.55;
            #endif
            float s2=abs(fract(an*48./6.28318)-.5)*r*.13;ln=min(ln,max(s2-.9,abs(r-190.)-5.));
            float g=(1.-smoothstep(-px,px,ln))*step(r,200.),worn=smoothstep(.34,.56,ng(p*.05)+.1*A.b),groove=smoothstep(3.6,.4,ln);
            al*=1.-.55*groove*(1.-g);al=mix(al,mix(vec3(.09,.06,.03),vec3(.8,.46,.13),worn),g*.94);gM=g*worn*.55;gR=mix(gR,.38+.25*mid,g*worn);
            gE+=uGlow*g*pow(.5+.5*sin(uTime*.9+an*2.-r*.03),2.)*(.12+.6*smoothstep(460.,60.,length(p-uHero.xz)));
          }
        }
        #endif
        gE+=uGlow*pow(gC,3.)*smoothstep(.6,.78,nf(p*.011-uTime*.012)+.03*(uVeins-1.))*.6*uVeins;
        float mk=smoothstep(.32,.62,mask+(mid-.5)*.5);
        #ifdef EDGE
        dEdge+=(nf(p*.05)-.5)*.3;dLand+=(nf(p*.05)-.5)*.3;float land=1.-smoothstep(-.06,.06,dLand),out_=smoothstep(-.3,.9,dEdge);
        #ifdef CUT
          if(dEdge>CUT)discard;
          // The floor ends in stone. Without this its last pixels flicker with the water below.
          #ifndef LOWER
            land=1.;
          #endif
        #endif
        #ifdef LOWER
          land=0.;
        #endif
        al*=mix(1.,uShade*(.75+.6*mid),out_);gM*=1.-out_;gE*=1.-out_;
        #ifdef EMBER
          gE+=vec3(1.,.2,.03)*pow(gC,1.6)*out_*(.35+1.5*smoothstep(.45,.75,nf(p*.008+uTime*.02)));
        #endif
        #ifdef LIQUID
        { float t=uTime*.5,w1=nf(p*.02+vec2(t*.12,-t*.08)),w2=ng(p*.045-vec2(t*.1,t*.07)),deep=smoothstep(0.,5.5,dLand+(w1-.5)*1.4);
          vec3 bed=al*.8;al*=mix(1.,.6,smoothstep(-.55,-.02,dLand)*uFlow.x);
          vec3 s=mix(uShallow,uDeep,deep);s=mix(bed*uShallow*1.3,s,smoothstep(0.,1.5,dLand));s*=.8+.4*w1;
          float roll=.38+.26*sin(uTime*.8+p.x*.006+w1*5.),foam=(smoothstep(.17,.02,abs(dLand-roll+(w2-.5)*.35))+smoothstep(.1,0.,abs(dLand-roll-.62+(w1-.5)*.7))*.45+smoothstep(.1,.02,abs(dLand-.03))*.6)*uFlow.x;
          float net=smoothstep(.035,0.,abs(w2-.5))*(1.-deep)*.3*uFlow.x;
          al=mix(s+foam*.75+net*uShallow,al,land);gR=mix(${edge?.water?.thick ? '.42' : '.16'}+foam*.6,mix(gR,.35,smoothstep(-.5,0.,dLand)*uFlow.x),land);gN.xy=mix((vec2(w1,w2)-.5)*.55,gN.xy,land);gC*=land;gM*=land;
          gE=gE*land+(1.-land)*uFlow.y*uShallow*(.25+1.6*smoothstep(.56,.75,w2)+.7*smoothstep(1.6,.1,dLand)); }
        #endif
        #elif defined(WATER)
        { // Shoreline: waves roll in and leave a line of foam.
          float t=uTime*.5,w1=nf(p*.012+vec2(t*.16,-t*.1)),w2=ng(p*.031-vec2(t*.2,t*.13)),sea=1.-mk;
          float shore=mask+(w1-.5)*.24+.05*sin(uTime*.8+p.x*.01),foam=smoothstep(.3,.36,shore)*smoothstep(.5,.4,shore)+smoothstep(.62,.74,w2)*.2*smoothstep(.06,.3,mask);
          vec3 deep=uSea*vec3(.3,1.,1.)*mix(.09,.4,smoothstep(0.,.42,mask));
          al=mix(al,deep+foam*.55,sea);gR=mix(gR,.24+foam*.6,sea);gN.xy=mix(gN.xy,(vec2(w1,w2)-.5)*.75,sea);gC*=mk;gM*=mk;gE=gE*mk+uGlow*sea*foam*.05;
        }
        #else
          al*=mk*mk*.97+.004;gR=mix(1.,gR,mk);gM*=mk;gE*=mk;
        #endif
        diffuseColor.rgb=al;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', 'vec3 gWN=normalize(vec3(gN.x,1.,gN.y));normal=normalize((viewMatrix*vec4(gWN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;')
      .replace('#include <aomap_fragment>', `float ao=1.-.8*gC;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.5);
        vec3 near=fieldAt(p),kl=vec3(.3,.6,.1);float w0=dot(near,kl),sx=dot(fieldAt(p+vec2(24.,0.)),kl)-w0,sz=dot(fieldAt(p+vec2(0.,24.)),kl)-w0;
        vec3 toward=normalize(vec3(sx,w0*.22+.01,sz)),half_=normalize(toward+normalize(cameraPosition-vW));
        reflectedLight.directDiffuse+=near*ao*material.diffuseColor*(.35+.95*saturate(dot(gWN,toward)));
        reflectedLight.directSpecular+=near*ao*mix(.05,.5,gM)*pow(saturate(dot(gWN,half_)),mix(90.,10.,gR))*mix(3.,.4,gR);`);
  };
  mat.customProgramCacheKey = () => 'ground' + [look.inlay, look.water, !!look.seal, !!look.sealAt, !!edge, !!edge?.water, !!edge?.water?.thick, edge?.cut, edge?.lower, edge?.ember].join();
  return mat;
}

/** Lights the painted sanctuary chart: brass reflects, stone stays matte. */
export function chartMaterial(map) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 1, envMapIntensity: 1.1 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = 'varying vec3 vW;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 vW;uniform float uTime;uniform vec3 uHero;\n' + cloudGLSL + fieldGLSL + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 paint=diffuseColor.rgb;float lum=dot(paint,vec3(.3,.6,.1)),brass=smoothstep(.05,.2,(paint.r-paint.b)/(lum+.05)*.5)*smoothstep(.03,.12,lum),blue=smoothstep(.12,.5,(paint.b-paint.r)/(lum+.04))*smoothstep(.06,.2,lum);
        float cloud=nf(vW.xz*.02);diffuseColor.rgb=paint*(1.25+.5*cloud);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.42+.4*cloud,.3,brass);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=brass*.8;')
      .replace('#include <normal_fragment_maps>', '{float g=dot(texture2D(map,vMapUv).rgb,vec3(1.)),e=.0009;vec2 s=vec2(dot(texture2D(map,vMapUv+vec2(e,0.)).rgb,vec3(1.))-g,g-dot(texture2D(map,vMapUv+vec2(0.,e)).rgb,vec3(1.)));normal=normalize((viewMatrix*vec4(normalize(vec3(-s.x*.4,1.,s.y*-.4)),0.)).xyz);}')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=paint*(blue*1.5*(.8+.2*sin(uTime*1.3+vW.x*.02))+brass*.12)+paint*fieldAt(vW.xz)*.9;');
  };
  mat.customProgramCacheKey = () => 'chart';
  return mat;
}

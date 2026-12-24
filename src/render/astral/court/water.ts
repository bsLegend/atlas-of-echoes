// Sea, sky, waterfalls and spray around the island.
import { cloudGLSL, noiseGLSL, shared } from '../shared';
import { SEA } from './rock';
import { min, noise, PI, rand, sin } from './kit';

/** Where the sea ends. The real horizon lies above the screen, so this edge stands in for it. */
export const END = -2330;
const waves = [
  [0.86, 0.5, 0.0062, 24, 0.75],
  [-0.42, 0.9, 0.0095, 14, 1.05],
  [0.97, -0.2, 0.0148, 8.5, 1.35],
  [0.3, 0.95, 0.0235, 3.6, 1.8],
];
/** Distance to the nearest shore, sampled for the surf. */
export function landMap(shapes) {
  const n = 256,
    span = 4600,
    d = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * span,
        z = (j / (n - 1) - 0.5) * span - 500;
      let v = 1e4;
      for (const f of shapes) v = min(v, f(x, z));
      d[j * n + i] = v;
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.FloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export function sea(land) {
  const f = v => v.toFixed(4),
    v2 = w => `vec2(${f(w[0])},${f(w[1])})`;
  const mat = new THREE.ShaderMaterial({
    toneMapped: false,
    transparent: true,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, uLand: { value: land } },
    vertexShader: `varying vec3 w;varying float up;uniform float uTime;void main(){vec4 q=modelMatrix*vec4(position,1.);float h=0.;vec2 s=vec2(0.);${waves.map(v => `{float a=dot(q.xz,${v2(v)})*${f(v[2])}+uTime*${f(v[4])};h+=${f(v[3])}*(pow(.5+.5*sin(a),1.7)*2.-1.);s+=${v2(v)}*cos(a)*${f(v[3] * 0.7)};}`).join('')}float calm=smoothstep(-2300.,-900.,q.z)*.75+.25;h*=calm;up=h;q.y+=h;q.xz+=s;w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader:
      `varying vec3 w;varying float up;uniform float uTime;uniform sampler2D uLand;` +
      cloudGLSL +
      `
    float land(vec2 p){return texture2D(uLand,vec2(p.x/4600.+.5,(p.y+500.)/4600.+.5)).r;}
    void main(){vec2 p=w.xz-736.;float t=uTime;vec2 g=vec2(0.);${waves.map(v => `g+=${v2(v)}*${f(v[2] * v[3] * 1.5)}*cos(dot(w.xz,${v2(v)})*${f(v[2])}+t*${f(v[4])});`).join('')}
     float e=.07;vec2 a=p*.014+vec2(t*.1,t*.07),b=p*.037-vec2(t*.15,-t*.1),c2=p*.095+vec2(-t*.2,t*.24);float n1=nf(a),n2=ng(b),n3_=nf(c2);
     vec2 chop=vec2(nf(a+vec2(e,0.))-n1,nf(a+vec2(0.,e))-n1)*1.7+vec2(ng(b+vec2(e,0.))-n2,ng(b+vec2(0.,e))-n2)*1.25+vec2(nf(c2+vec2(e,0.))-n3_,nf(c2+vec2(0.,e))-n3_)*.8;
     vec3 n=normalize(vec3(-g.x*1.6-chop.x,1.,-g.y*1.6-chop.y)),v=normalize(cameraPosition-w);float fres=.04+.96*pow(1.-clamp(dot(n,v),0.,1.),3.5),crest=smoothstep(4.,26.,up+(n1-.5)*22.);
     vec3 c=mix(vec3(.006,.02,.036),vec3(.016,.052,.068),n1);c+=vec3(.014,.085,.082)*crest*(.4+.8*n2);
     vec3 r=reflect(-v,n);c+=mix(vec3(.06,.1,.16),vec3(.13,.16,.25),smoothstep(.1,.9,r.y))*fres*1.1;c+=vec3(.6,.75,1.)*pow(clamp(dot(r,normalize(vec3(-.5,.62,-.6))),0.,1.),90.)*.3;
     // Foam: heavy surf at the rock, streaks trailing off it, torn caps on the swell.
     float d=land(p),lace=nf(p*.03+vec2(t*.05,-t*.03)),web=1.-abs(2.*nf(p*.052+(n1-.5)*1.1+vec2(-t*.04,t*.05))-1.),web2=1.-abs(2.*ng(p*.12+(n2-.5)*.9+vec2(t*.07,0.))-1.);web=smoothstep(.86,1.,web)*.8+smoothstep(.87,1.,web2)*.5;
     float roll=.5+.5*sin(d*.055-t*1.3+n1*8.),shore=exp(-max(d,0.)/185.),surf=smoothstep(.62,.98,shore*(.75+.45*roll)+lace*.35);
     float foam=clamp(surf*(.55+.6*web)+web*smoothstep(.06,.55,shore)*.95+web*smoothstep(12.,34.,up+(n1-.5)*26.)*1.05+smoothstep(26.,42.,up+(n2-.5)*18.)*smoothstep(.46,.62,lace)*.85,0.,1.);
     c=mix(c,vec3(.46,.56,.61)*(.5+.6*lace+.25*web2),foam*.92);
     float far_=smoothstep(-700.,${f(END)},p.y);c=mix(c,vec3(.06,.09,.15),far_*.85);
     gl_FragColor=vec4(c,smoothstep(${f(END)},${f(END + 90)},p.y));}`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13000, 5200, 900, 400).rotateX(-PI / 2), mat);
  m.position.set(0, SEA, END + 2600);
  m.renderOrder = -2;
  m.frustumCulled = false;
  return m;
}
/** The usual place of the camera, relative to the arrival point. The sky was composed for the view from here. */
const VIEWPOINT = [0, 873, 1473];
/** The sky lies at infinity: what it shows depends only on the direction of sight. Walking and zooming leave the stars
 *  where they are. Only the haze belongs to the horizon of the sea and moves with it. */
export function heavens(center: number) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    toneMapped: false,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, uFrom: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 w;varying float low;void main(){low=position.y;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader:
      'varying vec3 w;varying float low;uniform float uTime;uniform vec3 uFrom;' +
      noiseGLSL +
      cloudGLSL +
      `float seg(vec2 q,vec2 a,vec2 b){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
   float fbm(vec2 q){return nf(q)*.55+nf(q*2.1+3.)*.28+nf(q*4.3+8.)*.17;}
   void main(){vec3 ray=w-cameraPosition;vec2 p=uFrom.xy+ray.xy*uFrom.z/-ray.z;float y=p.y;vec3 c=mix(vec3(.075,.11,.2),vec3(.012,.016,.05),smoothstep(0.,620.,y));
    // Nebula: a broken band in crimson, violet, gold and turquoise.
    vec2 q=p*.0027;float wa=fbm(q+vec2(0.,uTime*.004)),wb=fbm(q*1.3+vec2(4.,2.)+wa*1.6),band=exp(-pow((y-430.-130.*sin(p.x*.0013+1.))/330.,2.));
    float mass=smoothstep(.3,.85,wb)*band,veil=smoothstep(.25,.8,fbm(q*2.6+wb*2.));float hue=fbm(p*.0011+7.);
    vec3 neb=mix(vec3(.45,.09,.2),vec3(.28,.12,.55),smoothstep(.38,.48,hue));neb=mix(neb,vec3(.05,.42,.52),smoothstep(.5,.6,hue));c+=neb*mass*(.35+.8*veil)*.8;
    float core=smoothstep(.62,.9,wb)*band;c+=vec3(1.,.7,.4)*core*veil*1.1;c*=1.-.35*smoothstep(.5,.72,fbm(q*1.9+21.))*band;
    for(int i=0;i<3;i++){float k=i==0?9.:i==1?19.:47.;vec2 s=(p+float(i)*311.)/k,o=floor(s);float a=h21(o),b=h21(o+7.7);float on=step(i==0?.93:i==1?.955:.95,a);vec2 f=fract(s)-.5-.3*vec2(b-.5,a-.97);float d=length(f);c+=on*(smoothstep(i==2?.05:.12,.0,d)+(i==2?.35*smoothstep(.016,.0,min(abs(f.x),abs(f.y)))*smoothstep(.34,.0,d):0.))*(.65+.35*sin(uTime*(1.+3.*b)+b*40.))*mix(vec3(.65,.8,1.),vec3(1.,.86,.68),b)*(i==0?.7:1.5);}
    vec2 s[14];s[0]=vec2(-1480.,330.);s[1]=vec2(-1400.,420.);s[2]=vec2(-1310.,455.);s[3]=vec2(-1210.,540.);s[4]=vec2(-1090.,460.);s[5]=vec2(-800.,430.);s[6]=vec2(-660.,350.);s[7]=vec2(480.,520.);s[8]=vec2(610.,440.);s[9]=vec2(700.,560.);s[10]=vec2(1290.,470.);s[11]=vec2(1420.,410.);s[12]=vec2(1500.,300.);s[13]=vec2(1390.,240.);
    for(int i=0;i<14;i++){float d=length(p-s[i]);c+=vec3(.55,.8,1.)*(exp(-d*.2)*2.2+exp(-d*.05)*.25);if(i<13&&i!=4&&i!=6&&i!=9)c+=vec3(.4,.62,.95)*smoothstep(2.2,.5,seg(p,s[i],s[i+1]))*.4;}
    for(int i=0;i<2;i++){float per=5.+float(i)*3.7,k=floor(uTime/per+float(i)*.5),f=fract(uTime/per+float(i)*.5)*per;vec2 a=vec2(h21(vec2(k,3.+float(i)))*2800.-1500.,420.+h21(vec2(k,8.))*280.),d=normalize(vec2(-1.,-.55)),h=p-a-d*f*620.;float al=dot(h,d);c+=vec3(.8,.92,1.)*step(al,0.)*exp(al*.011)*smoothstep(3.,.4,abs(h.x*d.y-h.y*d.x))*smoothstep(1.2,.4,f)*2.2;}
    // Sea haze along the horizon.
    float haze=exp(-max(low,0.)*.0045)*(.55+.7*fbm(vec2(p.x*.003+uTime*.01,low*.006)));c=mix(c,vec3(.085,.12,.19),clamp(haze,0.,1.)*.9);gl_FragColor=vec4(c,1.);}`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16000, 4200).translate(0, 2080, 0), mat);
  m.position.set(0, SEA - 8, END + 30);
  m.renderOrder = -4;
  m.frustumCulled = false;
  /** `start` is the place a shot of the idle camera was framed from, in world coordinates. */
  const look = (eye, start?: number[]) => {
    const [x, y, z] = start ? [start[0] - center, start[1], start[2] - center] : VIEWPOINT;
    mat.uniforms.uFrom.value.set(x, y - m.position.y, z - m.position.z);
    m.position.x = eye.x - center;
  };
  return { mesh: m, look };
}
/** Water over a lip: a curved sheet that leaves the edge and breaks up on its way down. */
export function fall(x, z, w, top, turn, out = 46) {
  const g = new THREE.PlaneGeometry(1, 1, 24, 60),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = 0.5 - p.getY(i);
    p.setXYZ(
      i,
      u * w * (1 + 0.35 * v),
      top + (v < 0.1 ? -v * 60 : -6 - ((v - 0.1) / 0.9) * (top - 6 - SEA)),
      (v < 0.1 ? (v / 0.1) * 26 : 26 + out * Math.sqrt((v - 0.1) / 0.9)) + sin(u * PI) * 7 + (noise(u * 9, v * 5) - 0.5) * 9,
    );
  }
  g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 u;uniform float uTime;' +
      cloudGLSL +
      `void main(){float v=1.-u.y;float n=nf(vec2(u.x*5.+${x.toFixed(1)},v*5.5-uTime*.6)),m=ng(vec2(u.x*15.,v*9.-uTime*1.05)),l=nf(vec2(u.x*34.,v*6.-uTime*1.3));float edge=smoothstep(1.02,.62,abs(u.x-.5)*2.+(n-.5)*.7);float body=.3+1.5*(n-.35)+1.5*(m-.42)+1.4*(l-.5);
    float a=edge*clamp(.45+body*.6,0.,1.)*smoothstep(0.,.03,v);vec3 c=mix(vec3(.05,.1,.14),vec3(.46,.56,.62),smoothstep(.45,1.15,body));gl_FragColor=vec4(c,a*.9);}`,
  });
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, 0, z);
  m.rotation.y = turn;
  m.renderOrder = 4;
  return m;
}
export function mist(list) {
  const g = new THREE.PlaneGeometry(1, 1),
    mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
      vertexShader:
        'attribute vec4 at;attribute vec3 how;varying vec2 u;varying vec3 h;void main(){u=uv;h=how;vec4 q=viewMatrix*vec4(at.xyz,1.);q.xy+=position.xy*vec2(at.w,at.w*how.x);gl_Position=projectionMatrix*q;}',
      fragmentShader:
        'varying vec2 u;varying vec3 h;uniform float uTime;' +
        cloudGLSL +
        `void main(){vec2 q=u-.5;float n=nf(u*vec2(3.2,2.)+vec2(h.z*7.+uTime*.05*(1.+h.z),h.z*3.-uTime*.07)),m=ng(u*4.6+vec2(-uTime*.05,h.z*9.));float a=smoothstep(.5,.08,length(q))*smoothstep(.25,.8,n*.7+m*.5)*h.y;gl_FragColor=vec4(vec3(.2,.26,.34)*(.6+.6*n),a);}`,
    });
  const I = new THREE.InstancedBufferGeometry();
  I.index = g.index;
  I.attributes.position = g.attributes.position;
  I.attributes.uv = g.attributes.uv;
  I.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(l => l.slice(0, 4))), 4));
  I.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(l => [l[4], l[5], rand()])), 3));
  I.instanceCount = list.length;
  const m = new THREE.Mesh(I, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

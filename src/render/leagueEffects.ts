import { leagueTime, tau, type Point } from './leagueGeometry';

export const leagueViewport = { value: 1 };

const noise = `
float hash(vec2 p) {
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p) {
  float v=0.;
  float a=.53;
  for(int i=0;i<4;i++){
    v+=a*noise2(p);
    p=mat2(1.6,1.2,-1.2,1.6)*p;
    a*=.5;
  }
  return v;
}`;

// A convex surface with view-dependent reflections and moving mist beneath the glass.
export function lens(at: Point, size: Point, mirror: boolean | 'mirage' = false) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1,64,40),new THREE.ShaderMaterial({
    uniforms:{ time:leagueTime },
    defines:mirror === 'mirage' ? { MIRAGE:1 } : mirror ? { MIRROR:1 } : {},
    vertexShader:`
      varying vec3 local, eyeNormal, eye;
      void main() {
        local=position;
        eyeNormal=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 local, eyeNormal, eye;
      ${noise}
      void main() {
        vec2 p=local.xy;
        float r=length(p);
        float a=atan(p.y,p.x);
        vec2 reflection=reflect(-normalize(eye),normalize(eyeNormal)).xy;
        float phase=time*.34;
        float n=clouds(p*2.7+vec2(phase,-phase));
        float w=clouds(p*4.+n*1.7+reflection*.8+vec2(0.,-phase));
        #ifdef MIRAGE
          float spiral=a+1.4*r-phase*2.+n;
          float wisps=clouds(vec2(cos(spiral),sin(spiral))*(2.+r*3.)+w);
          float rays=pow(abs(cos(spiral*5.+w*3.)),5.)*.46;
          float glow=pow(1.-min(r,1.),5.)+pow(r,6.)*.6;
          vec3 color=vec3(.18,.14,.24)+vec3(.92,.9,1.)*(wisps*.52+rays*.72+glow);
        #elif defined(MIRROR)
          float mist=smoothstep(.22,.91,r*.69+w*.59-.19);
          float streak=smoothstep(.84,.97,cos(dot(reflection,vec2(7.,-7.))+n*.4));
          vec3 color=mix(vec3(.065,.086,.14),vec3(.57,.72,.84),mist);
          color+=vec3(.8,.92,1.)*(.34*streak+.26*pow(r,7.)+.18*w);
        #else
          float corona=pow(max(0.,1.-abs(r-.84+n*.13)*3.),2.);
          float rays=pow(abs(sin(a*6.+n*3.+phase)),12.);
          vec3 color=vec3(.085,.012,.16)+vec3(.68,.16,1.)*(corona+w*.3+rays*r*.45);
        #endif
        gl_FragColor=vec4(color,1.);
      }`
  }));
  mesh.scale.set(...size);
  mesh.position.set(...at);
  return mesh;
}

// Soft particles move in local 3D space. Scale the points with perspective and
// the parent transform so the same effect fits a miniature Clasped Hand.
export function wisps(tint: number, sources: Point[], width: number, rise: number, count = 20) {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [], seeds: number[] = [];
  sources.forEach((source,j) => {
    for (let i=0;i<count;i++) {
      positions.push(...source);
      seeds.push((i+.5)/count,j*2.4+i*1.37);
    }
  });
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,2));
  const points = new THREE.Points(geo,new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{ time:leagueTime, tint:{value:new THREE.Color(tint).convertLinearToSRGB()},
      width:{value:width}, rise:{value:rise}, viewport:leagueViewport },
    vertexShader:`
      attribute vec2 seed;
      uniform float time, width, rise, viewport;
      varying float strength, phase;
      void main() {
        float age=fract(seed.x+time*.29);
        phase=seed.y;
        vec3 p=position;
        p.y+=rise*age;
        p.x+=width*age*(.32*sin(time*2.+7.*age+position.x)+.23*sin(phase));
        p.z+=width*.17*cos(phase);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=width*(.58+age*.64)*viewport*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)/(-2.*mv.z);
        strength=(1.-age)*smoothstep(0.,.16,age);
      }`,
    fragmentShader:`
      varying float strength, phase;
      uniform vec3 tint;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        float falloff=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(tint,falloff*falloff*strength*.087*(.9+.1*sin(phase)));
      }`
  }));
  points.frustumCulled=false;
  return points;
}

export function riftFloor(portal: boolean) {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(portal ? 66 : 56,64),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{time:leagueTime}, defines:portal ? { PORTAL:1 } : {},
    vertexShader:`
      varying vec2 p;
      void main() {
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 p;
      ${noise}
      void main() {
        float r=length(p), a=atan(p.y,p.x);
        float s=a*12./${tau}+noise2(p*9.)*.45+noise2(p*23.)*.21;
        float crack=1.-smoothstep(.0,.06,abs(fract(s)-.5));
        float glow=exp(-6.*r*r)*(.84+.16*sin(time*4.));
        float rune=0.;
        #ifdef PORTAL
          float marks=abs(fract((a+time*.13)*18./${tau})-.5);
          rune=1.-smoothstep(.006,.021,min(abs(r-.62),abs(r-.48)));
          rune+=1.-smoothstep(.004,.016,abs(r-.5-marks*.17));
        #endif
        vec3 col=mix(vec3(.055,.024,.075),vec3(.78,.28,1.),glow+crack*glow*2.);
        col+=rune*vec3(.81,.39,1.);
        gl_FragColor=vec4(col,(1.-smoothstep(.58,1.,r))*min(1.,.62+crack+rune));
      }`
  }));
  ground.rotation.x=-Math.PI/2;
  ground.position.y=1;
  return ground;
}

// A recessed, broken rim with green light rising from beneath the stones.
export function abyssMouth() {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(54,56),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{time:leagueTime},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 p;
      ${noise}
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float rubble=noise2(p*11.)*.12+noise2(p*29.)*.038;
        float ring=r+rubble;
        float gas=clouds(p*5.+vec2(0.,-.7*time));
        float light=exp(-abs(ring-.71)*11.)*(.54+.81*gas);
        float seam=abs(fract(a*2.7+noise2(p*9.)*.65)-.5);
        light+=smoothstep(.59,.82,ring)*(1.-smoothstep(.0,.032,seam));
        vec3 color=vec3(.02,.04,.045)+vec3(.27,1.,.12)*light;
        gl_FragColor=vec4(color,1.-smoothstep(.84,1.,ring));
      }`
  }));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=2;
  return mesh;
}

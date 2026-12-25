import { SKILLS } from '../data/skills';
import type { Projectile } from '../types';
import { ELEM_META } from '../data/statsMeta';

// The annulus follows the simulation radius. Expand only the narrow strip
// carrying the glow, so even a map-sized boundary shades very little ground.
export function boundaryGeometry() {
  return new THREE.RingGeometry(0.5, 1, 160);
}

function boundaryShader(shader) {
  shader.vertexShader = 'varying float edge;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    float radius = length(modelMatrix[0].xyz);
    #ifdef USE_INSTANCING
      radius *= length(instanceMatrix[0].xyz);
    #endif
    edge = (length(position.xy)*4.0-3.0)*min(9.0,radius*0.36);
    vec3 transformed = normalize(position)*(1.0+edge/max(radius,0.001));
  `);
  shader.fragmentShader = 'varying float edge;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float d = abs(edge);
    float aa = clamp(fwidth(edge)*0.55,0.35,2.4);
    float core = 1.0-smoothstep(0.0,1.35+aa,d);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.0),0.32*core);
    diffuseColor.a *= min(1.0,core+0.38*exp(-d*d/14.0));
  `);
}

export const boundaryStyle = {
  transparent:true, depthWrite:false, toneMapped:false, onBeforeCompile:boundaryShader
};

export function shieldMaterial() {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{ time:{value:0}, strength:{value:1} },
    vertexShader:`
      varying vec3 n, eye;
      void main(){
        vec4 v = modelViewMatrix*vec4(position,1.);
        eye = -v.xyz;
        n = normalMatrix*normal;
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float time, strength;
      varying vec3 n, eye;
      void main(){
        vec3 N = normalize(n);
        float rim = 1.-max(0.,dot(N,normalize(eye)));
        float glint = pow(.5+.5*cos(3.*atan(N.y,N.x)+time*1.6),4.);
        float arc = exp(-800.*pow(abs(rim-.52),2.))*glint;
        float light = .018+pow(rim,3.)*(.58+.42*glint)+arc*.4;
        gl_FragColor = vec4(mix(vec3(.015,.29,1.),vec3(.62,1.,1.),rim*rim),light*strength);
        #include <colorspace_fragment>
      }`
  });
}

// A single camera-facing quad gives each mote a pearl core, tinted rim
// and short falloff. The same shader handles instanced enemy volleys.
export function moteMaterial() {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ tint:{value:new THREE.Color()} },
    vertexShader:`
      uniform vec3 tint;
      varying vec3 hue;
      varying vec2 point;
      void main(){
        mat4 mv = modelViewMatrix;
        hue = tint;
        #ifdef USE_INSTANCING
          mv *= instanceMatrix;
          hue = instanceColor;
        #endif
        point = uv*2.-1.;
        vec4 center = mv[3];
        center.xy += position.xy*length(mv[0].xyz);
        gl_Position = projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec3 hue;
      varying vec2 point;
      void main(){
        float d = length(point);
        float core = 1.-smoothstep(.06,.32,length(point-vec2(-.045,.06)));
        float rim = exp(-560.*(d-.4)*(d-.4));
        float a = 1.-smoothstep(.36,.47,d)+.52*(1.-smoothstep(.26,1.,d));
        gl_FragColor = vec4(mix(hue*(.65+rim),vec3(1.),core),min(1.,a));
        #include <colorspace_fragment>
      }`
  });
}

// Local +Z is forward. Put the point just ahead of the collision center.
export function arrowGeometry() {
  const vertices:number[] = [], colors:number[] = [];
  function section(z, width, end, tip, color, sides=6) {
    const ring = (i,w,h) => [w*Math.cos(i*2*Math.PI/sides),w*Math.sin(i*2*Math.PI/sides),h];
    for (let i=0;i<sides;i++) {
      const a=ring(i,width,z), b=ring(i+1,width,z);
      const c=ring(i,tip,end), d=ring(i+1,tip,end);
      vertices.push(...a,...b,...c,...b,...d,...c);
      const shade = .72+.28*Math.sin((i+.5)*2*Math.PI/sides);
      for(let j=0;j<6;j++) colors.push(color*shade,color*shade,color*shade);
    }
  }
  section(-23,.85,-2,.85,.85);
  section(-24,.9,-22,3.2,1,4);
  section(-22,3.2,-16,.8,1,4);
  section(-7,1.3,-5,1.3,1.5);
  section(-5,1.5,-3,3.8,1,4);
  section(-3,3.8,6,0,1.4,4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geo;
}

// Keep the attack tint on the vanes and add a bright bevel to the steel.
export function arrowMaterial() {
  const mat = new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,transparent:true});
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      if (position.z >= -3.) vColor.rgb += color.rgb * (position.z > 0. ? .62 : .16);
      else if (position.z > -16.) vColor.rgb += vec3(.12,.06,.025);
    `);
  };
  return mat;
}

export function bowShot(pr:Projectile) {
  return !pr.isEchoTwister && (pr.isTornadoPrimary || pr.isTornadoSecondary || SKILLS[pr.skillId]?.tags.includes('Bow'));
}

/** Physical twisters are midnight blue. Any other main damage type shows its own colour. */
export function twisterColor(pr:Projectile) {
  return pr.ignited ? '#ffb327' : pr.elem==='phys' ? '#2b48c8' : ELEM_META[pr.elem].color;
}

/** True once a twister has turned around. */
export const twisterEchoes = (pr:Projectile) => pr.returning || pr.twister.age>pr.twister.turnAt;

export function paintArrow(ctx:CanvasRenderingContext2D, color:string) {
  ctx.fillStyle = color;
  ctx.fillRect(-23,-.95,21,1.9);
  ctx.beginPath();
  ctx.moveTo(-24,-3); ctx.lineTo(-16,0); ctx.lineTo(-24,3); ctx.closePath();
  ctx.moveTo(6,0); ctx.lineTo(-4,-4); ctx.lineTo(-3,0); ctx.lineTo(-4,4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffffaa';
  ctx.beginPath(); ctx.moveTo(6,0); ctx.lineTo(-4,-4); ctx.lineTo(-3,0); ctx.fill();
}

export function paintMote(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string) {
  const g=ctx.createRadialGradient(x-r*.1,y-r*.12,0,x,y,r*2.35);
  g.addColorStop(0,'white'); g.addColorStop(.31,color);
  g.addColorStop(.42,color); g.addColorStop(.46,color+'60'); g.addColorStop(1,color+'00');
  ctx.fillStyle=g;
  ctx.fillRect(x-r*2.35,y-r*2.35,r*4.7,r*4.7);
}

// Stable, branching fissures in the unit impact disc. Both renderers use
// these same endpoints so cracks spread with the shockwave without jitter.
export const fractures:number[][] = [];
for (let i=0;i<9;i++) {
  const angle=i*2*Math.PI/9+.18*Math.sin(i*17);
  let x=0, y=0;
  for (let j=1;j<=5;j++) {
    const r=j*(.15+.04*Math.cos(i*4));
    const a=angle+.13*Math.sin(i*31+j*4);
    const u=r*Math.cos(a), v=r*Math.sin(a);
    fractures.push([x,y,u,v]);
    if (j===3) {
      const branch=angle+(i%2 ? .82 : -.82);
      fractures.push([u,v,u+.19*Math.cos(branch),v+.19*Math.sin(branch)]);
    }
    x=u; y=v;
  }
}

export function pulseGeometry() {
  const geo = new THREE.RingGeometry(.8,1,36,1,-1.25,2.5);
  geo.translate(-.85,0,0);
  geo.rotateY(-Math.PI/2);
  geo.rotateZ(Math.PI/2);
  return geo;
}

// A rotating field sampled in Cartesian coordinates keeps the vortex seam-free.
const field = `
uniform float clock;
uniform vec3 tint;
varying vec2 v;
float hash(vec2 p) {return fract(sin(dot(mod(p,289.),vec2(41.3,289.1)))*43758.54);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float mist(vec2 p){
  float n=0.;
  for(int i=0;i<5;i++){
    n+=noise(p)*(.5/exp2(float(i)));
    p=mat2(1.6,-1.2,1.2,1.6)*p+13.;
  }
  return n;
}
vec2 spin(vec2 p,float a){return mat2(cos(a),-sin(a),sin(a),cos(a))*p;}
void main(){
  float t=clock, r=length(v);
  vec2 q=spin(v,4.*r-t*.82);
  float fog=mist(q*4.8+vec2(t*.3,0.));
  float lace=mist(spin(v,-r*2.+t*.42)*8.+fog*2.);
  float d=r-.68+.14*(fog-.5)+.07*(lace-.5);
  float edge=abs(d);
  float flame=exp(-edge*(5.+12.*lace))*fog*3.;
  float thread=exp(-abs(d+.06*sin(17.*fog+t*2.))*110.);
  float flash=exp(-edge*105.)+thread*.75;
  float spiral=pow(max(0.,fog+lace*.5-.36),3.)*smoothstep(.04,.64,r);
  vec3 col=vec3(.003,.004,.026)+tint*(spiral*3.+flame*1.6+flash*3.);
  col+=vec3(.84,.95,1.)*(flash*1.65+pow(flame,3.)*.25);
  col+=vec3(.31,.1,.76)*spiral*(1.-r);
  float alpha=max(1.-smoothstep(.66,.7,r),min(1.,flame+flash))*(1.-smoothstep(.87,1.,r));
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
}`;

function makeGate(parent) {
  const root=new THREE.Group(), arch=new THREE.Group();
  parent.add(root); root.add(arch);
  arch.position.y=59; arch.rotation.x=-.28;
  const tint=new THREE.Color(), white=new THREE.Color(0xffffff);
  const uniforms={clock:{value:0},tint:{value:tint}};
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(124,176),new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,fragmentShader:field,
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  }));
  arch.add(veil);
  const gold=new THREE.MeshStandardMaterial({color:'#e4ae61',metalness:.71,roughness:.31,emissive:'#512908'});
  const enamel=new THREE.MeshBasicMaterial();
  const rim=new THREE.Group();
  arch.add(rim); rim.scale.set(46,66,1);
  const wire=new THREE.TorusGeometry(1,.018,8,36,Math.PI*.414);
  const jewel=new THREE.OctahedronGeometry(1);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const arc=new THREE.Mesh(wire,gold);
    arc.rotation.z=a+.13; arc.position.z=2;rim.add(arc);
    for(const side of [-1,0,1]){
      const tooth=new THREE.Mesh(jewel,side?gold:enamel);
      const b=a+side*.09;
      tooth.position.set(Math.cos(b)*47,Math.sin(b)*67,3);
      tooth.rotation.z=b; tooth.scale.set(side?6:9,side?1.8:3.2,3);
      arch.add(tooth);
    }
  }
  const scatter=new THREE.InstancedMesh(jewel,enamel,104);
  scatter.frustumCulled=false; arch.add(scatter);
  const ember=new THREE.Object3D();
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(168,124),new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:veil.material.vertexShader,
    fragmentShader:`varying vec2 v; uniform vec3 tint; uniform float clock;
      void main(){
        float r=length(v);
        float glow=pow(max(0.,1.-r),2.)+.15*exp(-abs(r-.55)*80.);
        gl_FragColor=vec4(tint,glow*(.85+.15*sin(clock*4.)));
        #include <colorspace_fragment>
      }`
  }));
  pool.rotation.x=-Math.PI/2; pool.position.y=1.6; root.add(pool);
  return {root,update(pt,color,t){
    root.visible=true;
    root.position.set(pt.x,0,pt.y);
    uniforms.clock.value=t; tint.set(color);
    enamel.color.copy(tint).lerp(white,.48);
    arch.scale.setScalar(1+Math.sin(t*3)*.016);
    for(let i=0;i<scatter.count;i++){
      const life=(i*.618+t*.44)%1,a=i*2.4+t*(i%2?1:-1)*1.75;
      const r=.93+life*.49;
      ember.position.set(Math.cos(a)*43*r,Math.sin(a)*61*r+life*16,Math.sin(i*53+t)*9);
      const size=Math.sin(life*Math.PI)*(.36+i%5*.18);
      ember.scale.set(size,size*(1+i%4),size);
      ember.rotation.z=a;ember.updateMatrix();scatter.setMatrixAt(i,ember.matrix);
    }
    scatter.instanceMatrix.needsUpdate=true;
  }};
}

export function gatePool(parent) {
  const gates:ReturnType<typeof makeGate>[]=[];
  let cursor=0;
  return {
    reset(){for(const gate of gates) gate.root.visible=false; cursor=0;},
    show(pt,color,t){
      if(cursor===gates.length) gates.push(makeGate(parent));
      gates[cursor++].update(pt,color,t);
    }
  };
}

export function paintGate(c:CanvasRenderingContext2D,pt,color:string,t:number) {
  c.save(); c.translate(pt.x,pt.y-46);
  c.scale(.78,1);
  const glow=c.createRadialGradient(0,0,4,0,0,78);
  glow.addColorStop(0,'#030316');glow.addColorStop(.51,'#101233');
  glow.addColorStop(.63,color);glow.addColorStop(1,color+'00');
  c.fillStyle=glow;c.fillRect(-78,-78,156,156);
  for(let i=0;i<58;i++){
    const a=i*2.4+t*(i%2?1:-1),r=48+Math.sin(i+t*2)*4;
    c.strokeStyle=i%6===0?'#fff9dc':color;
    c.lineWidth=i%5===0?2:1;
    c.globalAlpha=.5+.4*Math.sin(i+t*4);
    c.beginPath();c.arc(0,0,r,a,a+.9);c.stroke();
    c.fillStyle=c.strokeStyle;c.fillRect(Math.cos(a)*(r+9),Math.sin(a)*(r+10),2,2);
    c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    c.quadraticCurveTo(45*Math.cos(a+.7),45*Math.sin(a+.7),12*Math.cos(a+2),12*Math.sin(a+2));
    c.globalAlpha=.14;c.stroke();
  }
  c.globalAlpha=1;c.strokeStyle='#edbf75';c.lineWidth=1.6;
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);c.beginPath();c.arc(0,0,55,.12,1.45);c.stroke();
    c.beginPath();c.moveTo(47,0);c.lineTo(55,4);c.lineTo(65,0);c.lineTo(55,-4);c.closePath();c.stroke();
  }
  c.restore();
}

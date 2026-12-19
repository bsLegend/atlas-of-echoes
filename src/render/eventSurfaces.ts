import { leagueTime } from './leagueGeometry';
import { leagueViewport } from './leagueEffects';

// Object-space patina follows the lid through its swing. Darken recesses along the
// bands and masonry joints, leaving raised edges exposed to the scene lights.
export function weatherSurfaces(root,shrine:boolean) {
  const materials = new Set();
  root.traverse(node => {
    const m=node.material;
    if (!m?.isMeshStandardMaterial || materials.has(m)) return;
    materials.add(m);
    m.color.setScalar(shrine?1.32:1.55);
    m.roughness=shrine ? .62 : .39;
    m.defines={...m.defines, ...(shrine?{STONE:1}:{})};
    m.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 localPos;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;');
      shader.fragmentShader = `
        varying vec3 localPos;
        float fleck(vec3 v) {
          v=fract(v*vec3(.143,.117,.127));
          v+=dot(v,v.yzx+19.19);
          return fract((v.x+v.y)*v.z);
        }
        float patina(vec3 v) {
          vec3 a=floor(v), f=fract(v);
          f=f*f*(3.-2.*f);
          vec3 x=vec3(1,0,0), y=x.zxy,z=x.yzx;
          return mix(mix(mix(fleck(a),fleck(a+x),f.x),mix(fleck(a+y),fleck(a+x+y),f.x),f.y),
                     mix(mix(fleck(a+z),fleck(a+x+z),f.x),mix(fleck(a+y+z),fleck(a+1.),f.x),f.y),f.z);
        }
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 p=localPos;
        float grain=fleck(floor(p*2.));
        float cloud=patina(p*.18)*.62+patina(p*.63)*.38;
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float ao=1.;
        #ifdef STONE
          float joint=min(abs(p.y-17.),abs(p.y-65.));
          if(p.y>17. && p.y<65.) ao*=.38+.62*smoothstep(0.,8.,joint);
          if(p.y<8.) ao*=.48+.52*smoothstep(15.,26.,length(p.xz));
          float fissure=1.-smoothstep(.0,.032,abs(cloud-.39));
          ao*=1.-.36*fissure;
        #else
          float seam=min(abs(abs(p.x)-12.),abs(abs(p.x)-26.));
          if (seam>1.8) ao*=.4+.6*smoothstep(1.8,5.,seam);
          if(p.y>6. && p.y<23.) ao*=.5+.5*smoothstep(0.,4.,min(23.-p.y,p.y-6.));
          outgoingLight+=diffuseColor.rgb*(.18+.48*pow(abs(sin(p.x*.1+p.y*.14+p.z*.09)),8.));
        #endif
        outgoingLight=(outgoingLight+.075*diffuseColor.rgb)*ao*(.26+1.21*cloud+.22*grain);
        outgoingLight+=rim*(.52*diffuseColor.rgb+vec3(.05,.06,.085));
        #include <opaque_fragment>
      `);
    };
  });
}

// Soft light at the rune, floating flecks around the pedestal or chest lip.
export function radiance(tint:number,shrine:boolean,top:number) {
  const positions:number[]=[], widths:number[]=[];
  function add(x:number,y:number,z:number,width:number) {
    positions.push(x,y,z);
    widths.push(width);
  }
  if (shrine) {
    add(0,top,9,38);
    for(const s of [-1,1]) {
      add(0,42,s*18,32);
      add(s*18,42,0,32);
      add(s*21,10,9,26);
    }
  } else {
    add(0,14,25,24);
    for(const s of [-1,1]) add(s*12,28,23,16);
  }
  for(let i=0;i<30;i++) {
    const r=(shrine?24:33)+Math.sin(i*3.1)*5;
    add(r*Math.sin(i*2.4),i*1.7,r*Math.cos(i*2.4),2+i%4);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('width',new THREE.Float32BufferAttribute(widths,1));
  return new THREE.Points(geo,new THREE.ShaderMaterial({
    uniforms:{time:leagueTime,viewport:leagueViewport,height:{value:shrine?85:46},
      tint:{value:new THREE.Color(tint).convertLinearToSRGB()}},
    blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      attribute float width;
      uniform float time,viewport,height;
      varying float intensity,star;
      void main(){
        vec3 p=position;
        star=step(width,6.);
        intensity=.44+.11*sin(time*3.+position.x*.1);
        if(star>.5){
          float age=fract((p.y+time*11.)/height);
          p.y=age*height;
          p.x+=sin(time*2.+p.z)*4.;
          intensity=sin(age*3.14159)*(.65+.35*sin(time*4.+p.z));
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=width*viewport*projectionMatrix[1][1]*.5/gl_Position.w;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float intensity,star;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float f=max(0.,1.-length(p));
        float shine=max(0.,1.-sqrt(p.x)-sqrt(p.y));
        gl_FragColor=vec4(tint,intensity*(f*f+star*shine*2.));
      }`
  }));
}

// Surface shader for every sculpture: characters, monsters and architecture.
import { fieldGLSL, noiseGLSL, shared } from './shared';

const skinGLSL = `
uniform highp sampler2D uBones; attribute vec4 aJoint,aWeight; attribute float aUpper; attribute vec4 iAnim; attribute vec2 iStep;
mat4 boneAt(float joint,float row){int x=int(joint+.5)*3,y=int(row+.5);
 vec4 a=texelFetch(uBones,ivec2(x,y),0),b=texelFetch(uBones,ivec2(x+1,y),0),c=texelFetch(uBones,ivec2(x+2,y),0);
 return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 poseAt(float row){
 #ifdef FAR
  return aWeight.x>.8?boneAt(aJoint.x,row):(boneAt(aJoint.x,row)*aWeight.x+boneAt(aJoint.y,row)*aWeight.y)*(1./(aWeight.x+aWeight.y));
 #else
  return boneAt(aJoint.x,row)*aWeight.x+boneAt(aJoint.y,row)*aWeight.y+boneAt(aJoint.z,row)*aWeight.z+boneAt(aJoint.w,row)*aWeight.w;
 #endif
}
// Idle and run mix by speed. An action takes the whole body at rest, and only the upper body on the move.
mat4 posed(){
 float run=iStep.y,act=iAnim.z;
 mat4 m=poseAt(run>.99?iStep.x:iAnim.x);
 if(run>=.01&&run<=.99)m=m*(1.-run)+poseAt(iStep.x)*run;
 if(act<.01)return m;
 mat4 a=poseAt(iAnim.y);
 if(run<.01)return m*(1.-act)+a*act;
 float legs=act*(1.-run);
 mat4 low=m*(1.-legs)+a*legs;
 if(aUpper<.01)return low;
 // Carry the action's torso on the hips that are actually walking.
 mat4 hip=boneAt(0.,iAnim.y),seat=(boneAt(0.,iAnim.x)*(1.-run)+boneAt(0.,iStep.x)*run)*run+hip*(1.-run);
 mat3 turn=transpose(mat3(hip));
 mat4 back=mat4(turn);back[3]=vec4(-(turn*hip[3].xyz),1.);
 return low*(1.-aUpper)+(m*(1.-act)+seat*back*a*act)*aUpper;
}
`;

export function figureMaterial(options: { bones?: any; far?: boolean; crisp?: boolean } = {}) {
  // Crisp stone keeps the hard facets of split rock instead of rounding them off.
  const { bones, far, crisp } = options;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.25 });
  if (far) mat.defines = { ...mat.defines, FAR: '' };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, bones && { uBones: { value: bones } });
    let v = 'attribute vec4 aMat; varying vec4 vMat; varying vec3 vRest,vWorld; varying vec3 vNormalW;\n';
    if (bones) v += skinGLSL + 'attribute vec4 iGlow,iTint; varying vec4 vGlow,vTint; varying float vGone;\n';
    shader.vertexShader = v + shader.vertexShader
      .replace('#include <beginnormal_vertex>', (bones ? 'mat4 figure=posed();\n' : '') + 'vec3 objectNormal=' + (bones ? 'mat3(figure)*normal;' : 'normal;'))
      .replace('#include <begin_vertex>', 'vMat=aMat; vRest=position; vec3 transformed=' + (bones ? '(figure*vec4(position,1.)).xyz; vGlow=iGlow; vTint=iTint; vGone=iAnim.w;' : 'position;'))
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec4 vMat; varying vec3 vRest,vWorld; uniform float uTime; uniform vec3 uRune,uRim;\n' +
      (bones ? 'varying vec4 vGlow,vTint; varying float vGone;\n' : '') + noiseGLSL + fieldGLSL + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Multisampling extrapolates past thin edges. Out of range, colour and metal would flare up in the bloom.
        diffuseColor.rgb=clamp(diffuseColor.rgb,0.,2.); vec4 matter=clamp(vMat,0.,1.);
        ${bones ? `float dn=0.; if(vGone<0.&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<-vGone)discard; if(vGone>0.){dn=n3(vRest*.32)*.7+n3(vRest*1.3)*.3; if(dn<vGone)discard;}` : ''}
        ${bones ? '// Lift dark armor off dark floors, most of all when it is small on screen.\n        #ifdef FAR\n          diffuseColor.rgb=pow(max(diffuseColor.rgb,0.),vec3(.8))*1.2;\n        #else\n          diffuseColor.rgb=pow(max(diffuseColor.rgb,0.),vec3(.9))*1.1;\n        #endif' : ''}
        #ifndef FAR
          diffuseColor.rgb*=.8+.4*n3(vRest*vec3(.9,.35,.9)+2.*n3(vRest*.25));
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(matter.r,.08);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=matter.g*.88;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${crisp ? 'normal=normalize(mix(normal,normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),.72));' : ''}
        #ifndef FAR
        {vec3 q=vRest*2.6;float a=n3(q),b=n3(q+vec3(.35,0,0)),c=n3(q+vec3(0,.35,0)),d=n3(q+vec3(0,0,.35));
         normal=normalize(normal+(viewMatrix*vec4(b-a,c-a,d-a,0.)).xyz*.26);}
        #endif`)
      .replace('#include <emissivemap_fragment>', `
        float lit=matter.b;
        // Low emission marks veined stone: cracks glow, the face stays rock.
        if(lit>.1&&lit<.3){float a=abs(n3(vRest*.115+7.)-.5);lit=smoothstep(.03,.004,a)*smoothstep(.4,.62,n3(vRest*.09+31.))*.75;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.42,.12),lit);}
        ${bones ? `vec3 light=mix(diffuseColor.rgb,vTint.rgb,vTint.a*step(.05,lit));
        totalEmissiveRadiance+=light*lit*2.2*(.88+.12*sin(uTime*3.+vRest.y*.3))+vGlow.rgb;
        if(vGone>0.)totalEmissiveRadiance+=mix(vec3(1.,.5,.2),vTint.rgb*1.4,vTint.a)*5.*smoothstep(vGone+.08,vGone,dn);`
    : 'totalEmissiveRadiance+=diffuseColor.rgb*lit*3.1;'}`)
      .replace('#include <aomap_fragment>', `
        float ao=mix(1.,matter.a,${crisp ? '.62' : '.9'});
        vec3 wn=(vec4(normal,0.)*viewMatrix).xyz, near=fieldAt(vWorld.xz);
        #ifndef FAR
          // The slope of the light field gives its splats a direction.
          vec3 k=vec3(.3,.6,.1);float w=dot(near,k),sx=dot(fieldAt(vWorld.xz+vec2(26.,0.)),k)-w,sz=dot(fieldAt(vWorld.xz+vec2(0.,26.)),k)-w;
          near*=.42+.9*saturate(dot(wn,normalize(vec3(sx,w*.5+.02,sz)))*.7+.3);
        #endif
        near*=exp(-max(vWorld.y-10.,0.)*.012);
        reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao;
        reflectedLight.directDiffuse*=mix(1.,ao,.45); reflectedLight.directSpecular*=ao;
        reflectedLight.indirectDiffuse+=near*ao*material.diffuseColor+near*ao*material.specularColor*.35;
        float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6);
        totalEmissiveRadiance+=edge*ao*uRim*${bones ? '1.' : '.6'}*(.35+.65*saturate(wn.y*.7-wn.z*.8+.2))${bones ? '+edge*vGlow.a*vTint.rgb*.42' : ''};`);
  };
  mat.customProgramCacheKey = () => ['figure', !!bones, !!far, !!crisp].join();
  return mat;
}

/** Casts the posed silhouette into the sun's shadow map. */
export function figureDepth(bones?: any) {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  if (bones) {
    mat.defines = { ...mat.defines, FAR: '' };
    mat.onBeforeCompile = shader => {
      shader.uniforms.uBones = { value: bones };
      shader.vertexShader = skinGLSL + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(posed()*vec4(position,1.)).xyz;');
    };
    mat.customProgramCacheKey = () => 'figureDepth';
  }
  return mat;
}

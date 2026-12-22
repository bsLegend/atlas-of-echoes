// Uniforms and GLSL shared by every surface in the 3D scene.
export const noiseGLSL = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float f2(vec2 p){return n2(p)*.53+n2(p*2.03+7.1)*.27+n2(p*4.1+3.7)*.13+n2(p*8.2+1.3)*.07;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
`;

export const shared = {
  uTime: { value: 0 },
  // Light field: every torch, projectile and blast is splatted into one small
  // top-down texture, so the number of lights never changes the shading cost.
  uField: { value: null as any },
  uFieldAt: { value: null as any },
  uRune: { value: null as any },
  uRim: { value: null as any },
  uHero: { value: null as any },
  uNoise: { value: null as any }
};
export const fieldSpan = 2800;

export function initShared() {
  shared.uFieldAt.value = new THREE.Vector3(0, 0, 1 / fieldSpan);
  shared.uRune.value = new THREE.Vector3(.16, .6, 1.3);
  shared.uRim.value = new THREE.Color();
  shared.uHero.value = new THREE.Vector3();
}

export const fieldGLSL = `
uniform sampler2D uField; uniform vec3 uFieldAt;
// Overlapping splats saturate instead of burning out.
vec3 fieldAt(vec2 p){vec3 c=texture2D(uField,(p-uFieldAt.xy)*uFieldAt.z+.5).rgb;return c/(1.+max(c.r,max(c.g,c.b))*.2);}
`;

// Tileable cloud noise, one lookup in place of four octaves of hashing.
export const cloudGLSL = `uniform sampler2D uNoise; float nf(vec2 p){return texture2D(uNoise,p*.125).r;} float ng(vec2 p){return texture2D(uNoise,p*.125).g;}
`;

export const screenVertex = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
export function screenPass(fragmentShader: string, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: screenVertex, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader,
    uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}
let screen;
export function drawScreen(renderer, material, target) {
  if (!screen) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene();
    mesh.frustumCulled = false;
    scene.add(mesh);
    screen = { mesh, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }
  screen.mesh.material = material;
  renderer.setRenderTarget(target);
  renderer.render(screen.scene, screen.cam);
}

const parsed = new Map<string, [number, number, number]>();
let scratch;
/** Linear RGB for a CSS colour. Cached because effects reuse a small palette. */
export function rgb(color: string): [number, number, number] {
  let c = parsed.get(color);
  if (!c) {
    scratch ??= new THREE.Color();
    scratch.set(color || '#ffb060');
    c = [scratch.r, scratch.g, scratch.b];
    parsed.set(color, c);
  }
  return c;
}

/** Colour-pass stand-in for shadow-only meshes. They draw nothing there, and a
 *  material of their own keeps the visible one from switching programs. */
let silent;
export const shadowOnlyMaterial = () => silent ??= new THREE.MeshBasicMaterial();

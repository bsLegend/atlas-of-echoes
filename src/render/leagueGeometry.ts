export type Point = [number, number, number];
export const tau = Math.PI * 2;
export const leagueTime = { value: 0 };

// Keep smooth normals and indexed vertices when batching the small sculpted parts.
// All instances of the same model share the resulting buffers and materials.
export function detailKit() {
  const batches = [0, 1].map(() => ({
    positions: [] as number[], colors: [] as number[], normals: [] as number[], indices: [] as number[]
  }));
  function part(geometry, tint: number, glow = false) {
    const { positions, colors, normals, indices } = batches[Number(glow)];
    const base = positions.length / 3;
    const { position, normal } = geometry.attributes;
    const c = new THREE.Color(tint);
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(c.r, c.g, c.b);
    }
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? position.count); i++) indices.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
  }

  // Parallel-transport the cross section along the curve, including its taper.
  function strand(c: number, path: Point[], width: number | number[], glow = false, sides = 9) {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    curve.arcLengthDivisions = path.length * 8;
    const segments = (path.length - 1) * 5;
    const tube = new THREE.TubeGeometry(curve, segments, 1, sides);
    const p = tube.attributes.position, n = tube.attributes.normal;
    for (let i = 0; i <= segments; i++) {
      const t = curve.getUtoTmapping(i / segments) * (path.length - 1);
      const j = Math.min(Math.floor(t), path.length - 2);
      const r = typeof width === 'number' ? width : width[j] + (width[j+1] - width[j]) * (t - j);
      const center = curve.getPointAt(i / segments);
      for (let k = 0; k <= sides; k++) {
        const a = i * (sides+1) + k;
        p.setXYZ(a, center.x + n.getX(a)*r, center.y + n.getY(a)*r, center.z + n.getZ(a)*r);
      }
    }
    tube.computeVertexNormals();
    // Average the normal across the duplicated UV seam before dropping UVs.
    for (let a = 0; a < p.count; a += sides+1) {
      const b = a + sides;
      const v = new THREE.Vector3().fromBufferAttribute(n,a).add(new THREE.Vector3().fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,v.x,v.y,v.z);
      n.setXYZ(b,v.x,v.y,v.z);
    }
    part(tube,c,glow);
  }

  function oval(c: number, at: Point, radii: Point, glow = false) {
    part(new THREE.SphereGeometry(1,20,14).scale(...radii).translate(...at), c, glow);
  }
  function ring(c: number, at: Point, w: number, h: number, thickness: number, glow = false) {
    part(new THREE.TorusGeometry(w,thickness,10,80).scale(1,h/w,1).translate(...at), c, glow);
  }

  // Swept horizontal sections for the wrist, palm and flowing robes.
  // Rows specify height, center X/Z and the two radii.
  function loft(c: number, rows: number[][], folds = 0) {
    const slices = 40;
    const points: number[] = [], indices: number[] = [];
    rows.forEach(([y,x,z,rx,rz], j) => {
      for (let k=0;k<slices;k++) {
        const a=tau*k/slices, wave=1+folds*Math.sin(8*a+.07*y);
        points.push(x+wave*rx*Math.sin(a),y,z+wave*rz*Math.cos(a));
        if (j === 0) continue;
        const i=(j-1)*slices+k, next=(j-1)*slices+(k+1)%slices;
        indices.push(i,next,i+slices, next,next+slices,i+slices);
      }
    });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    part(geo,c);
  }

  function finish(metalness = .38) {
    const group = new THREE.Group();
    batches.forEach(({positions,colors,normals,indices}, i) => {
      if (!indices.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setIndex(indices);
      for (const [name, data] of Object.entries({position:positions, normal:normals, color:colors})) {
        geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
      }
      const material = i
        ? new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})
        : new THREE.MeshStandardMaterial({vertexColors:true,metalness,roughness:.36});
      if (!i) {
        material.color.setScalar(1.85);
        // Fine surface variation and a cool grazing reflection in the dark map lighting.
        material.onBeforeCompile = shader => {
          shader.vertexShader = 'varying vec3 localPos;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;');
          shader.fragmentShader = 'varying vec3 localPos;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
            float grazing = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
            vec3 grain = fract(localPos * vec3(13.13,5.17,8.31));
            outgoingLight *= .94 + .12 * fract(dot(grain,grain.yzx+19.19));
            outgoingLight += (.11 + grazing * .8) * diffuseColor.rgb + grazing * vec3(.09,.09,.16);
            #include <opaque_fragment>
          `);
        };
      }
      const mesh = new THREE.Mesh(geo,material);
      mesh.castShadow = mesh.receiveShadow = !i;
      group.add(mesh);
    });
    return group;
  }
  return {part, strand, oval, ring, loft, finish};
}

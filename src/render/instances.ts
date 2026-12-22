// Reusable fixed-size chunks. finish() publishes the current frame and
// resets the cursor; unused chunks stay allocated but hidden.
export function instances(group, geometry, material, options: {
  fade?:boolean; order?:number; source?:any; culled?:boolean; capacity?:number;
} = {}) {
  const size = options.capacity ?? 128;
  const chunks = [];
  let count = 0;
  if (options.fade) {
    // Preserve custom shaders (notably the glowing boundary) and their cache keys.
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey() + '/instanceFade';
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader,renderer) => {
      compile.call(material,shader,renderer);
      shader.vertexShader = 'attribute float instanceFade; varying float fade;\n' +
        shader.vertexShader.replace('#include <project_vertex>', 'fade = instanceFade;\n#include <project_vertex>');
      shader.fragmentShader = 'varying float fade;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= fade;\n#include <opaque_fragment>');
    };
  }
  return {
    add(matrix, color?, opacity=1) {
      const index = count % size, slot = Math.floor(count++/size);
      let mesh = chunks[slot];
      if (!mesh) {
        let geo = geometry;
        if (options.fade) {
          // Share vertex data. Only the opacity attribute belongs to the chunk.
          geo = new THREE.BufferGeometry();
          geo.setIndex(geometry.index);
          for (const name in geometry.attributes) geo.setAttribute(name,geometry.attributes[name]);
          geo.setAttribute('instanceFade',new THREE.InstancedBufferAttribute(new Float32Array(size),1)
            .setUsage(THREE.DynamicDrawUsage));
        }
        mesh = new THREE.InstancedMesh(geo,material,size);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = options.culled ?? true;
        mesh.renderOrder = options.order ?? 0;
        if (options.source) {
          mesh.castShadow = options.source.castShadow;
          mesh.receiveShadow = options.source.receiveShadow;
        }
        group.add(mesh);
        chunks.push(mesh);
      }
      mesh.setMatrixAt(index,matrix);
      if (color) {
        mesh.setColorAt(index,color);
        if (!index) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      if (options.fade) mesh.geometry.attributes.instanceFade.setX(index,opacity);
    },
    finish() {
      for (const mesh of chunks) {
        mesh.visible = count>0;
        if (!mesh.visible) continue;
        mesh.count = Math.min(count,size);
        count -= mesh.count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        if (options.fade) mesh.geometry.attributes.instanceFade.needsUpdate = true;
        if (mesh.frustumCulled) mesh.computeBoundingSphere();
      }
    }
  };
}

// Group identical parts after posing. Geometry and material identity both
// matter: e.g. buried Expedition flags share their shape but vary by tier.
export function modelInstances(group,frustum) {
  const batches = new Map<string,ReturnType<typeof instances>>();
  let everywhere = false;
  function addPart(mesh) {
    if (!mesh.isMesh || !everywhere && !frustum.intersectsObject(mesh)) return;
    const key = mesh.geometry.id + '/' + mesh.material.id;
    let batch = batches.get(key);
    if (!batch) {
      batch = instances(group,mesh.geometry,mesh.material,{source:mesh,capacity:16});
      batches.set(key,batch);
    }
    batch.add(mesh.matrixWorld);
  }
  return {
    submit(items, used, all = false) {
      if (used < 2) return;
      everywhere = all;
      for (let i=0;i<used;i++) {
        const item = items[i];
        item.updateMatrixWorld(true);
        item.traverseVisible(addPart);
        item.visible = false;
      }
    },
    finish() {
      for (const batch of batches.values()) batch.finish();
    }
  };
}

export function effectBatch(group, geometry, materialOptions, createMaterial = null, order = 0) {
  const material = createMaterial ? createMaterial() :
    new THREE.MeshBasicMaterial({transparent:true, ...materialOptions});
  const batch = instances(group,geometry,material,{fade:material.transparent && !createMaterial,order});
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  return {
    add(x,y,z,rx,ry,sx,sy,sz,color,opacity) {
      transform.position.set(x,y,z);
      transform.rotation.set(rx,ry,0);
      transform.scale.set(sx,sy,sz);
      transform.updateMatrix();
      batch.add(transform.matrix,tint.set(color),opacity);
    },
    finish:batch.finish
  };
}

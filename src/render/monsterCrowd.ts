import { instances } from './instances';
import type { Enemy } from '../types';
import { monsterLook, monsterScale, variation, type MonsterLook } from '../data/monsterLooks';
import { makeMonster } from './monsterModels';
import { lightInlays, sculptureGeometry } from './monsterRig';

// Bake the existing coarse sculpture in its rest pose once per appearance.
// Joint coordinates are relative to the pivot in the articulated version.
function bake(look:MonsterLook) {
  const [body,...parts] = makeMonster(look,false,true);
  for (const part of parts) {
    const base = body.colors.length;
    for (let i=0;i<part.xyz.length;i++) body.xyz.push(part.xyz[i]+part.pivot[i%3]);
    for (const index of part.indices) body.indices.push(base+index);
    for (const color of part.colors) body.colors.push(color);
  }
  return sculptureGeometry(body);
}

function crowdMaterial(fine=false) {
  const mat = fine ? new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.22})
    : new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile = shader => {
    lightInlays(shader);
    // Keep vertex paint independent of each instance's additive status glow.
    shader.vertexShader = 'varying vec3 glow;\n'+shader.vertexShader.replace(
      '#include <color_vertex>', 'vColor.xyz = color.xyz; glow = instanceColor;');
    shader.fragmentShader = 'varying vec3 glow;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += glow;');
  };
  return mat;
}

export function monsterCrowd(group) {
  const material = crowdMaterial(), detailed = crowdMaterial(true);
  const parts = new Map<number,ReturnType<typeof instances>>();
  const glow = new THREE.Color();
  const batches = new Map<string,ReturnType<typeof instances>>();
  const shadows = instances(group,new THREE.CircleGeometry(1,16),
    new THREE.MeshBasicMaterial({color:0x100b1a,transparent:true,opacity:.44,depthWrite:false}));
  const rings = instances(group,new THREE.RingGeometry(.93,1,32),
    new THREE.MeshBasicMaterial({color:0x3b82f6,side:THREE.DoubleSide}));
  const transform = new THREE.Object3D();
  const view = new THREE.Matrix4(), frustum = new THREE.Frustum(), bounds = new THREE.Sphere();
  let focal = 0, frame = 0, dense = false;
  const actors = new Map<Enemy,{
    batch:ReturnType<typeof instances>; floating:boolean; phase:number; facing:number;
    seen:number; fellAt?:number; cd:number; impact:number;
  }>();
  const flash = {emissive:new THREE.Color(),emissiveIntensity:0};

  function draw(e:Enemy, actor:ReturnType<typeof actors.get>, t:number, fall=0) {
    const wave = e.inStasis ? 0 : Math.sin(t*3+actor.phase);
    const scale = monsterScale(e)*(e.shrineBuffId==='shrine_massive'?1.2:1);
    const wind = e.aiState==='attack' ? Math.max(0,1-Math.max(0,e.atkCd)/.25) : 0;
    const strike = Math.max(0,1-(t-actor.impact)/.29);
    transform.position.set(e.x,actor.floating?3+2*wave:0,e.y);
    transform.rotation.set(-fall*1.4-wind*.12+strike*.16-(e.hitFlash>0 ? .09 : 0),actor.facing,0,'YXZ');
    transform.scale.set(scale,scale*(1-fall),scale);
    transform.updateMatrix();
    actor.batch.add(transform.matrix,flash.emissive.multiplyScalar(flash.emissiveIntensity));
    ground(e);
  }

  function ground(e:Enemy) {
    transform.position.set(e.x,1,e.y);
    transform.rotation.set(-Math.PI/2,0,0);
    transform.scale.setScalar(e.r);
    transform.updateMatrix();
    shadows.add(transform.matrix);
    if (e.rarity==='magic') {
      transform.position.y = 1.8;
      transform.scale.setScalar(e.r+4.5);
      transform.updateMatrix();
      rings.add(transform.matrix);
    }
  }

  return {
    flash, frustum,
    reset() { actors.clear(); dense = false; },
    begin(camera,height:number) {
      frame++;
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
      focal = Math.min(height,1080)*camera.projectionMatrix.elements[5]/2;
    },
    setDensity(nearby:number) {
      dense = nearby >= (dense ? 32 : 48);
    },
    visible(e:Enemy) {
      bounds.center.set(e.x,25,e.y);
      // Include overhead bars and the ground auras of rare monsters.
      bounds.radius = Math.max(e.mods?.length ? 150 : 60,e.r*3)*monsterScale(e)
        *(e.shrineBuffId==='shrine_massive'?1.2:1)*(1+.3*(e.rogueExile?.giantStage||0));
      return frustum.intersectsSphere(bounds);
    },
    use(e:Enemy,distanceSq:number) {
      if (e.isBoss || e.isLeagueBoss || e.rogueExile || e.isLegionHoard || e.isLegionGeneral ||
          e.rarity==='rare' || e.rarity==='unique' ||
          e.aiState==='lunge_windup' || e.aiState==='lunge_dash') return false;
      const m = view.elements;
      const depth = m[3]*e.x + m[7]*25 + m[11]*e.y + m[15];
      const pixels = 40*monsterScale(e)*focal/depth;
      // Separate enter and exit thresholds avoid rebuilding at the boundary.
      const batched = actors.has(e);
      const range = dense ? (batched ? 70 : 100) : (batched ? 310 : 350);
      return pixels < (batched ? 54 : 48) ||
        distanceSq > range*range && pixels < (batched ? 99 : 91);
    },
    // Nearby actors retain the full pose hierarchy. Submit each visible
    // joint with its own world matrix, including bow draw and death poses.
    addRig(rig) {
      rig.grp.updateMatrixWorld(true);
      glow.copy(rig.mat.emissive).multiplyScalar(rig.mat.emissiveIntensity);
      for (const mesh of rig.root.children) {
        if (!mesh.visible) continue;
        let batch = parts.get(mesh.geometry.id);
        if (!batch) {
          batch = instances(group,mesh.geometry,rig.fine ? detailed : material,{capacity:32,culled:false});
          parts.set(mesh.geometry.id,batch);
        }
        batch.add(mesh.matrixWorld,glow);
      }
      ground(rig.enemy);
    },
    add(e:Enemy,facing:number,t:number) {
      let actor = actors.get(e);
      if (!actor) {
        const look = monsterLook(e);
        let batch = batches.get(look.key);
        if (!batch) {
          batch = instances(group,bake(look),material,{culled:false});
          batches.set(look.key,batch);
        }
        actor = {batch,floating:look.floating,phase:variation(e.id)%628*.01,
          facing,seen:frame,cd:e.atkCd,impact:-1};
        actors.set(e,actor);
      }
      actor.seen = frame;
      actor.facing = facing;
      if (e.atkCd>actor.cd) actor.impact = t;
      actor.cd = e.atkCd;
      draw(e,actor,t);
    },
    finish(t:number) {
      flash.emissiveIntensity = 0;
      for (const [e,actor] of actors) {
        if (actor.seen===frame) continue;
        if (e.dead) {
          actor.fellAt ??= t;
          const fall = (t-actor.fellAt)/.22;
          if (fall<1) { draw(e,actor,t,fall); continue; }
        }
        actors.delete(e);
      }
      for (const batch of batches.values()) batch.finish();
      for (const part of parts.values()) part.finish();
      shadows.finish();
      rings.finish();
    }
  };
}

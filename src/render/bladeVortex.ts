import { graphics } from './astral/quality';
import { instances } from './instances';
import type { RuntimeState } from '../types';

type Player = RuntimeState['player'];

function orbitRadius(p: Player, i: number) {
  return p.bvRadius * (p.bvBlades.length >= 6 && i % 2 ? 0.79 : 0.95);
}

export function drawBladeVortex(ctx: CanvasRenderingContext2D, p: Player) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = '#c4b5fd';
  ctx.globalAlpha = graphics.attacks * (0.28 + 0.5 * p.bvPulse);
  ctx.lineWidth = 1.5 + 3 * p.bvPulse;
  ctx.beginPath();
  ctx.arc(0,0,p.bvRadius,0,Math.PI*2);
  ctx.stroke();
  const n = p.bvBlades.length;
  for (let i=0; i<n; i++) {
    const r = orbitRadius(p,i);
    ctx.save();
    ctx.rotate(p.bvSpinAngle + i * Math.PI*2 / n);
    ctx.globalAlpha = graphics.attacks * 0.32;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0,0,r,-0.52,0);
    ctx.stroke();
    ctx.translate(r,0);
    ctx.globalAlpha = graphics.attacks * 0.95;
    ctx.fillStyle = '#ede9fe';
    ctx.beginPath();
    ctx.moveTo(-2,-12);
    ctx.lineTo(5,-9);
    ctx.quadraticCurveTo(6,7,-4,20);
    ctx.lineTo(0,-6);
    ctx.fill();
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.moveTo(-2,-12);
    ctx.lineTo(-5,-6);
    ctx.lineTo(-4,20);
    ctx.lineTo(0,-6);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function createBladeVortex() {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.984,1,128),
    new THREE.MeshBasicMaterial({color:0xc4b5fd,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x = -Math.PI/2;
  group.add(ring);

  // Local +Z points along the orbit. A raised spine divides the two bevels.
  const steel = new THREE.BufferGeometry();
  steel.setAttribute('position',new THREE.Float32BufferAttribute([
    -3,0,-12, 5,0,-9, 4,0,5, -4,0,20, -5,0,-6, 0,3,-6, 0,1.5,6
  ],3));
  steel.setIndex([0,5,1, 1,5,2, 2,5,6, 2,6,3, 3,6,4, 4,6,5, 4,5,0]);
  steel.computeVertexNormals();
  const bladeMaterial = new THREE.MeshStandardMaterial({
    transparent:true, color:0xf5f3ff, emissive:0x8b77c9, roughness:0.22, metalness:0.35, side:THREE.DoubleSide, flatShading:true
  });
  const blades = instances(group,steel,bladeMaterial,{capacity:10});
  const trailMaterial = new THREE.MeshBasicMaterial({color:0xb794ff,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const trails = instances(group,new THREE.RingGeometry(0.976,1.024,24,1,0,0.52),trailMaterial,{capacity:10});
  const pivot = new THREE.Group(), knife = new THREE.Object3D(), arc = new THREE.Object3D();
  knife.rotation.z = 0.44;
  arc.rotation.x = -Math.PI/2;
  pivot.add(knife,arc);
  return {group, update(p: Player) {
    const n = p.bvBlades.length;
    const fade = graphics.attacks;
    group.visible = n > 0 && fade > 0;
    if (!group.visible) return;
    bladeMaterial.opacity = fade;
    trailMaterial.opacity = 0.32 * fade;
    group.position.set(p.x,2,p.y);
    ring.scale.setScalar(p.bvRadius);
    ring.material.opacity = fade * (0.28 + 0.55 * p.bvPulse);
    for (let i=0;i<n;i++) {
      pivot.rotation.y = -p.bvSpinAngle - i * Math.PI*2 / n;
      pivot.position.y = 17 + 5*Math.sin(p.bvSpinAngle + 2*i);
      const r = orbitRadius(p,i);
      knife.position.x = r;
      arc.scale.setScalar(r);
      pivot.updateMatrixWorld(true);
      blades.add(knife.matrixWorld);
      trails.add(arc.matrixWorld);
    }
    blades.finish();
    trails.finish();
  }};
}

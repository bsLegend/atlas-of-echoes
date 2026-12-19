import { detailKit, type Point } from './leagueGeometry';

export const bronze = 0xb18a50, gold = 0xe9bf70, steel = 0x757983, iron = 0x363441;
export const black = 0x181724, ivory = 0xe5ccac;

export function hardware() {
  const kit = detailKit();
  const { part } = kit;

  // Chamfers catch the scene lights on the small metalwork and masonry.
  function box(color: number, at: Point, size: Point, bevel = 0, yaw = 0, lit = false) {
    const [w,h,d] = size;
    const r = Math.min(bevel,w*.45,h*.45,d*.45);
    let geo;
    if (r) {
      const x = w/2-r, y = h/2-r;
      const shape = new THREE.Shape();
      shape.moveTo(-x,-y);
      shape.lineTo(x,-y);
      shape.lineTo(x,y);
      shape.lineTo(-x,y);
      shape.closePath();
      geo = new THREE.ExtrudeGeometry(shape, {depth:d-2*r,bevelSize:r,bevelThickness:r,bevelSegments:1});
      geo.translate(0,0,r-d/2);
    } else geo = new THREE.BoxGeometry(w,h,d);
    part(geo.rotateY(yaw).translate(...at), color, lit);
  }

  function pin(c: number, a: Point, b: Point, radius: number, end = radius, lit = false, n = 12) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
    const rod = new THREE.CylinderGeometry(end,radius,q.distanceTo(p),n);
    rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize()));
    part(rod.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),c,lit);
  }

  function stud(c: number, at: Point, radius: number, lit = false) {
    part(new THREE.IcosahedronGeometry(radius,0).translate(...at),c,lit);
  }

  function skull(at: Point, scale: number, tilt = 0, c = ivory, eyes = 0xff493d) {
    const piece = (geo, tint: number, lit = false) =>
      part(geo.scale(scale,scale,scale).rotateX(tilt).translate(...at),tint,lit);
    const ball = (color:number, p: Point, radii: Point, glow = false) =>
      piece(new THREE.SphereGeometry(1,14,10).scale(...radii).translate(...p),color,glow);
    ball(c,[0,.15,0],[1,.96,.8]);
    ball(c,[0,-.34,.28],[.82,.53,.6]);
    for (const s of [-1,1]) {
      ball(black,[s*.41,-.09,.73],[.32,.34,.19]);
      ball(eyes,[s*.41,-.1,.9],[.13,.09,.04],true);
      ball(c,[s*.46,.23,.69],[.45,.14,.12]);
    }
    piece(new THREE.ConeGeometry(.16,.39,4).translate(0,-.44,.88),black);
    for(let i=-2;i<=2;i++) piece(new THREE.BoxGeometry(.185,.39,.33).translate(i*.215,-.85,.56),c);
  }

  function shard(c: number, p: Point, size: Point, lean = 0, glow = false) {
    part(new THREE.OctahedronGeometry(1).scale(...size).rotateZ(lean).translate(...p),c,glow);
  }

  return { ...kit, box, pin, stud, skull, shard };
}
export type Hardware = ReturnType<typeof hardware>;

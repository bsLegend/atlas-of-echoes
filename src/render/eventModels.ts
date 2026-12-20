import { weatherSurfaces, radiance } from './eventSurfaces';
import { finishes } from './eventArt';
import { buildShrine } from './shrineModels';
import { buildStrongbox } from './strongboxModels';
import { STRONGBOX_RARITY_META } from '../data/mapEvents';

const templates = new Map<string,any>();

// Clones share buffers and materials. Only transforms and visibility change per encounter.
export function createEventModel(id:string, rarity?:string): {root:any,update:(t:number,state:any,rarity?:string)=>void} {
  const shrine = id.startsWith('shrine_');
  if (!templates.has(id)) {
    const template=shrine ? buildShrine(id) : buildStrongbox(id);
    weatherSurfaces(template,shrine);
    const glow=radiance(finishes[id][2],shrine,template.getObjectByName('crown')?.children.length ? 88 : 72);
    glow.name='radiance';
    template.add(glow);
    templates.set(id,template);
  }
  const root = templates.get(id).clone();
  const aura = root.getObjectByName('aura');
  const lights = [root.getObjectByName('radiance')];
  root.traverse(node => { if (node.material?.isMeshBasicMaterial && !node.material.map) lights.push(node); });
  if (shrine) {
    const crown = root.getObjectByName('crown');
    return {root, update(t:number, claimed:boolean) {
      for (const mesh of lights) mesh.visible = !claimed;
      crown.visible = aura.visible = !claimed;
      crown.position.y = Math.sin(t*2.7)*1.6;
      aura.rotation.y = t*(id==='shrine_accel'?2.4:.65);
      if (id==='shrine_echo') aura.scale.setScalar(.94+.1*Math.sin(t*3));
      if (id==='shrine_divine') aura.position.y = 4*Math.sin(t*2);
      if (id==='shrine_accel') aura.visible &&= Math.sin(t*18)+Math.cos(t*31)>-.95;
    }};
  }
  const hinge = root.getObjectByName('hinge'), guard = root.getObjectByName('guard');
  const rings = new Map<string, any>();
  const ensureRing = (rar?: string) => {
    const color = STRONGBOX_RARITY_META[rar || 'normal']?.border ?? '#e2e8f0';
    let mesh = rings.get(color);
    if (!mesh) {
      mesh = rarityRing(color);
      rings.set(color, mesh);
      root.add(mesh);
    }
    return mesh;
  };
  let activeRarity = rarity || 'normal';
  let rim = ensureRing(activeRarity);
  const alert = rarityRing('#ef4444');
  root.add(alert);
  let openedAt:number;
  return {root, update(t:number,state:string,nextRarity?:string) {
    if (nextRarity && nextRarity !== activeRarity) {
      rim.visible = false;
      activeRarity = nextRarity;
      rim = ensureRing(activeRarity);
    }
    const opened = state==='opened', locked = state==='ambush';
    for (const mesh of lights) mesh.visible = !opened;
    aura.visible = !opened;
    for (const [col, mesh] of rings) mesh.visible = state==='closed' && mesh === rim && !!col;
    guard.visible = alert.visible = locked;
    guard.position.y = Math.sin(t*5)*2;
    guard.rotation.y = -.57;
    if (!opened) openedAt = undefined;
    else openedAt ??= t;
    const progress = opened ? Math.min(1,(t-openedAt)*2.5) : 0;
    hinge.rotation.x = -1.84*(1-(1-progress)**3);
  }};
}

function rarityRing(color:string) {
  const key = 'ring'+color;
  if (!templates.has(key)) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(36,37.4,80),
      new THREE.MeshBasicMaterial({color,toneMapped:false,transparent:true,opacity:.8}));
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=1.8;
    templates.set(key,mesh);
  }
  return templates.get(key).clone();
}

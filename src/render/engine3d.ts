import { BIOMES, biomeTheme } from '../data/biomes';
import { CLASSES } from '../data/classes';

import { TILE_SIZE } from '../data/constants';

import { CURRENCIES } from '../data/currencies';

import { ABYSS_CHEST_TYPES, AFTERLIGHT_COFFIN_TYPES, EXPEDITION_CHEST_TIERS, OUTLAW_CHEST_TYPES, OVERREALM_MARKERS } from '../data/leagues';

import { SHRINES, SHRINE_AURA_RADIUS, STRONGBOX_RARITY_META, STRONGBOX_TYPES } from '../data/mapEvents';

import { PACTSPIRITS } from '../data/pactspirits';

import { AURAS } from '../data/skills';

import { UNIQUE_TIERS } from '../data/uniques';

import { passesLootFilter } from '../engine/loot';

import { SpriteBank } from './sprites';

import { LOOT_TIERS } from '../state/items';

import { getPlayerStats } from '../state/stats';

import { runtime, state } from '../state/store';



// Group simultaneous cosmetic effects by opacity. Reuse fixed-size chunks
// across frames so a large burst needs no resizing or per-effect materials.
function effectBatch(group, geometry, materialOptions) {
  const capacity = 128;
  const pool = [];
  const active = new Map<number, any>();
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  let used = 0;
  return {
    begin() {
      for (let i = 0; i < used; i++) pool[i].visible = false;
      active.clear();
      used = 0;
    },
    add(x, y, z, rx, ry, sx, sy, sz, color, opacity) {
      let mesh = active.get(opacity);
      if (!mesh || mesh.count === capacity) {
        mesh = pool[used++];
        if (!mesh) {
          const material = new THREE.MeshBasicMaterial({ transparent:true, ...materialOptions });
          mesh = new THREE.InstancedMesh(geometry,material,capacity);
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          group.add(mesh);
          pool.push(mesh);
        }
        mesh.visible = true;
        mesh.count = 0;
        mesh.material.opacity = opacity;
        active.set(opacity,mesh);
      }
      transform.position.set(x,y,z);
      transform.rotation.set(rx,ry,0);
      transform.scale.set(sx,sy,sz);
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count,transform.matrix);
      mesh.setColorAt(mesh.count++,tint.set(color));
    },
    finish() {
      for (let i = 0; i < used; i++) {
        const mesh = pool[i];
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
  };
}

export const Engine3D = {
  effectBatches: null,
  active: false,
  scene: null,
  cam: null,
  renderer: null,
  worldGroup: null,
  dynGroup: null,
  heroRig: null,
  heroClassId: null,
  heroPets: [],
  chargeOrbs: [],
  winterOrbMesh: null,
  dirLight: null,
  rimLight: null,
  playerLight: null,
  vfxLights: [],
  enemyPool: new Map(),
  projMeshes: [],
  beamMeshes: [],
  vfxMeshes: [],
  groundDiscMeshes: [],
  leagueObjMeshes: [],
  beamVfxMeshes: [],
  wallVfxMeshes: [],
  particleMeshes: [],
  breachMeshes: [],
  abyssMeshes: [],
  ritualMeshes: [],
  propObjs: [],
  shrineObjs: [],
  strongboxObjs: [],
  _tmpVec: null,
  _rayVec: null,
  _rayDir: null,
  _geoCache: {},
  _matCache: {},

  _geo(key, maker) {
    if (!this._geoCache[key]) this._geoCache[key] = maker();
    return this._geoCache[key];
  },

  _mat(key, maker) {
    if (!this._matCache[key]) {
      const m = maker();
      m._shared = true;
      this._matCache[key] = m;
    }
    return this._matCache[key];
  },

  _lathe(key, profilePairs, segs = 12, fallbackRTop = 8, fallbackRBot = 8, fallbackH = 20) {
    return this._geo(key, () => {
      if (typeof THREE.LatheGeometry === 'function' && typeof THREE.Vector2 === 'function') {
        return new THREE.LatheGeometry(profilePairs.map(([x, y]) => new THREE.Vector2(x, y)), segs);
      }
      return new THREE.CylinderGeometry(fallbackRTop, fallbackRBot, fallbackH, segs);
    });
  },

  _clearGroup(g) {
    if (!g) return;
    while (g.children.length) {
      const ch = g.children[g.children.length - 1];
      g.remove(ch);
      if (ch.material && typeof ch.material.dispose === 'function' && !ch.material._shared) ch.material.dispose();
    }
  },

  init() {
    if (typeof THREE === 'undefined') return false;
    const glCanvas = document.getElementById('glCanvas');
    if (!glCanvas) return false;
    try {
      this._tmpVec = new THREE.Vector3();
      this._rayVec = new THREE.Vector3();
      this._rayDir = new THREE.Vector3();
      const cw = window.innerWidth || 1280, ch = window.innerHeight || 720;
      this.renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(cw, ch, false);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      if (this.renderer.shadowMap) {
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      if (THREE.ACESFilmicToneMapping !== undefined) {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
      }

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#070910');
      this.scene.fog = new THREE.FogExp2('#070910', 0.00055);
      this.cam = new THREE.PerspectiveCamera(34, cw / Math.max(1, ch), 20, 4400);

      const hemi = new THREE.HemisphereLight(0x8bb8ff, 0x1a1426, 0.85);
      this.scene.add(hemi);
      this.hemi = hemi;

      this.dirLight = new THREE.DirectionalLight(0xffe7c2, 1.45);
      this.dirLight.castShadow = true;
      if (this.dirLight.shadow) {
        this.dirLight.shadow.mapSize.set(1024, 1024);
        const sCam = this.dirLight.shadow.camera;
        if (sCam) { sCam.left = -760; sCam.right = 760; sCam.top = 760; sCam.bottom = -760; sCam.near = 50; sCam.far = 2200; }
      }
      this.scene.add(this.dirLight);
      if (this.dirLight.target) this.scene.add(this.dirLight.target);

      this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.78);
      this.scene.add(this.rimLight);
      if (this.rimLight.target) this.scene.add(this.rimLight.target);

      this.playerLight = new THREE.PointLight(0xffb454, 1.6, 520, 1.4);
      this.scene.add(this.playerLight);

      for (let i = 0; i < 6; i++) {
        const vl = new THREE.PointLight(0x38bdf8, 0, 280, 1.8);
        this.scene.add(vl);
        this.vfxLights.push(vl);
      }

      this.worldGroup = new THREE.Group();
      this.dynGroup = new THREE.Group();
      this.scene.add(this.worldGroup);
      this.scene.add(this.dynGroup);
      this._buildHeroRig();
      this.active = true;
      return true;
    } catch (err) {
      this.active = false;
      return false;
    }
  },

  resize() {
    if (!this.active || !this.renderer || !this.cam) return;
    const cw = window.innerWidth || 1280, ch = window.innerHeight || 720;
    this.cam.aspect = cw / Math.max(1, ch);
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(cw, ch, false);
  },

  _makeFloorTexture(biomeId) {
    const tiles = SpriteBank.getBiomeTiles(biomeId);
    const tile = tiles?.floors?.[0];
    const tex = new THREE.CanvasTexture(tile);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(runtime.mapW, runtime.mapH);
    return tex;
  },

  _buildHeroRig(classId = (typeof state !== 'undefined' && state?.classId) ? state.classId : 'berserker') {
    if (this.heroRig && this.heroRig.root) {
      this.dynGroup.remove(this.heroRig.root);
    }
    this.heroClassId = classId;
    const cls = CLASSES[classId] || CLASSES.berserker;
    const g = new THREE.Group();

    const bodyMat = this._mat(`hero_body_${classId}`, () => new THREE.MeshStandardMaterial({ color: cls.color || '#f97316', roughness: 0.34, metalness: 0.32, emissive: cls.color || '#7c2d12', emissiveIntensity: 0.14 }));
    const armorMat = this._mat(`hero_armor_${classId}`, () => new THREE.MeshStandardMaterial({ color: classId==='ranger'?'#134e4a':classId==='elementalist'?'#1e1b4b':classId==='assassin'?'#271738':classId==='druid'?'#78350f':classId==='witch'?'#1a102b':'#1f2937', roughness: 0.38, metalness: 0.65 }));
    const trimMat = this._mat('hero_gold_trim', () => new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.24, metalness: 0.85, emissive: '#78350f', emissiveIntensity: 0.25 }));
    const steelMat = this._mat('hero_steel', () => new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.88 }));
    const skinMat = this._mat('hero_skin', () => new THREE.MeshStandardMaterial({ color: '#f1c7ad', roughness: 0.58 }));
    const glowMat = this._mat(`hero_glow_${classId}`, () => new THREE.MeshBasicMaterial({ color: cls.color || '#f97316' }));

    const modelGrp = new THREE.Group();
    g.add(modelGrp);

    // Sculpted articulated legs + boots
    const legGeo = this._lathe('hero_leg', [[3.8,0],[4.6,3],[3.6,9],[4.3,14],[3.6,17]], 10, 4, 4.5, 17);
    const bootGeo = this._geo('hero_boot', () => new THREE.BoxGeometry(5.5, 4.5, 8));
    const makeLeg = (sx) => {
      const piv = new THREE.Group();
      piv.position.set(sx * 5.2, 17, 0);
      const mesh = new THREE.Mesh(legGeo, armorMat);
      mesh.position.y = -17; mesh.castShadow = true; piv.add(mesh);
      const boot = new THREE.Mesh(bootGeo, trimMat);
      boot.position.set(0, -15, 1.5); boot.castShadow = true; piv.add(boot);
      modelGrp.add(piv);
      return piv;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    // Sculpted Lathe armored torso + waist belt + chest core
    const torsoGeo = this._lathe('hero_torso', [[7.2,0],[9.2,4],[7.8,10],[10.6,18],[8.5,24]], 12, 10.5, 8.5, 24);
    const torsoMesh = new THREE.Mesh(torsoGeo, armorMat);
    torsoMesh.position.y = 16; torsoMesh.castShadow = true; modelGrp.add(torsoMesh);

    const belt = new THREE.Mesh(this._geo('hero_belt', () => new THREE.CylinderGeometry(8.8, 9.4, 3.8, 12)), trimMat);
    belt.position.y = 19; modelGrp.add(belt);
    const core = new THREE.Mesh(this._geo('hero_core', () => new THREE.OctahedronGeometry(4.2, 0)), glowMat);
    core.position.set(0, 30, 8.6); modelGrp.add(core);

    // Sculpted shoulder pauldrons
    const pauldGeo = this._lathe('hero_pauldron', [[0.5,0],[7.2,2],[8.0,6],[4.5,9]], 10, 7, 4, 9);
    [-1, 1].forEach(d => {
      const paul = new THREE.Mesh(pauldGeo, d === 0 ? bodyMat : trimMat);
      paul.position.set(d * 11.5, 34, 0); paul.rotation.z = -d * 0.45;
      paul.castShadow = true; modelGrp.add(paul);
    });

    // Articulated arms & gauntlets
    const armGeo = this._lathe('hero_arm', [[2.6,0],[3.2,6],[3.8,12],[3.0,15]], 8, 3.2, 3.2, 15);
    const leftArm = new THREE.Group(); leftArm.position.set(-12, 34, 0);
    const lArmMesh = new THREE.Mesh(armGeo, armorMat); lArmMesh.position.y = -13; leftArm.add(lArmMesh);
    modelGrp.add(leftArm);

    const rightArm = new THREE.Group(); rightArm.position.set(12, 34, 0);
    const rArmMesh = new THREE.Mesh(armGeo, armorMat); rArmMesh.position.y = -13; rightArm.add(rArmMesh);
    modelGrp.add(rightArm);

    // Sculpted Head + Glowing eyes + Class Headgear
    const head = new THREE.Mesh(this._geo('hero_head', () => new THREE.SphereGeometry(7.2, 12, 10)), skinMat);
    head.position.y = 46; head.castShadow = true; modelGrp.add(head);
    [-1, 1].forEach(d => {
      const eye = new THREE.Mesh(this._geo('eye_dot', () => new THREE.SphereGeometry(1.15, 6, 6)), glowMat);
      eye.position.set(d * 2.5, 46.5, 6.2); modelGrp.add(eye);
    });

    let haloSpin = null;
    if (classId === 'berserker') {
      const helm = new THREE.Mesh(this._lathe('bers_helm', [[7.8,0],[8.2,4],[6.0,9],[1.5,12]], 10, 8, 5, 12), armorMat);
      helm.position.y = 44; modelGrp.add(helm);
      const hornGeo = this._lathe('horn', [[2.2,0],[1.8,5],[0.9,10],[0.15,15]], 7, 2, 0.4, 15);
      [-1, 1].forEach(d => {
        const h = new THREE.Mesh(hornGeo, trimMat);
        h.position.set(d * 6.5, 50, 0); h.rotation.z = -d * 0.72; h.rotation.x = 0.25; modelGrp.add(h);
      });
    } else if (classId === 'ranger') {
      const hood = new THREE.Mesh(this._geo('rang_hood', () => new THREE.ConeGeometry(9.6, 13, 10)), bodyMat);
      hood.position.set(0, 50, -1.5); hood.rotation.x = -0.25; modelGrp.add(hood);
      const quiver = new THREE.Mesh(this._geo('rang_quiv', () => new THREE.CylinderGeometry(3.2, 2.4, 18, 8)), trimMat);
      quiver.position.set(-4, 30, -9); quiver.rotation.z = 0.38; quiver.rotation.x = 0.2; modelGrp.add(quiver);
    } else if (classId === 'elementalist') {
      const crown = new THREE.Mesh(this._geo('elem_crown', () => new THREE.CylinderGeometry(7.2, 6.5, 5, 8, 1, true)), trimMat);
      crown.position.y = 51.5; modelGrp.add(crown);
      haloSpin = new THREE.Mesh(this._geo('elem_halo', () => new THREE.TorusGeometry(13.5, 1.1, 8, 24)), glowMat);
      haloSpin.position.set(0, 44, -7); modelGrp.add(haloSpin);
    } else if (classId === 'druid') {
      const helm = new THREE.Mesh(this._lathe('pala_helm', [[7.8,0],[8.4,4],[6.5,10],[1.5,13]], 10, 8, 5, 13), trimMat);
      helm.position.y = 44; modelGrp.add(helm);
      haloSpin = new THREE.Mesh(this._geo('pala_halo', () => new THREE.TorusGeometry(13.5, 1.2, 8, 24)), glowMat);
      haloSpin.position.set(0, 46, -6); modelGrp.add(haloSpin);
    } else if (classId === 'witch') {
      const crown = new THREE.Mesh(this._geo('necro_cowl', () => new THREE.ConeGeometry(9.6, 14, 8)), armorMat);
      crown.position.set(0, 50, -1); crown.rotation.x = -0.18; modelGrp.add(crown);
      const hornGeo = this._lathe('necro_horn', [[2.0,0],[1.5,5],[0.4,14]], 6, 2, 0.4, 14);
      [-1, 1].forEach(d => {
        const h = new THREE.Mesh(hornGeo, steelMat);
        h.position.set(d * 6.5, 51, 0); h.rotation.z = -d * 0.65; modelGrp.add(h);
      });
    } else {
      const cowl = new THREE.Mesh(this._geo('assa_cowl', () => new THREE.ConeGeometry(9.2, 13, 8)), armorMat);
      cowl.position.set(0, 49.5, -1); cowl.rotation.x = -0.22; modelGrp.add(cowl);
      [-1, 1].forEach(d => {
        const fin = new THREE.Mesh(this._geo('assa_fin', () => new THREE.ConeGeometry(2.2, 12, 5)), trimMat);
        fin.position.set(d * 10, 38, -5); fin.rotation.z = -d * 0.55; fin.rotation.x = -0.4; modelGrp.add(fin);
      });
    }

    // Two-segment flowing cape
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 36, -8.5);
    const capeTop = new THREE.Mesh(this._geo('cape_top', () => new THREE.BoxGeometry(17, 15, 2)), bodyMat);
    capeTop.position.set(0, -7, -2); capeTop.rotation.x = 0.22; capePivot.add(capeTop);
    const capeBot = new THREE.Mesh(this._geo('cape_bot', () => new THREE.CylinderGeometry(8.5, 11.5, 14, 4)), bodyMat);
    capeBot.position.set(0, -19, -5.5); capeBot.rotation.x = 0.34; capeBot.rotation.y = Math.PI / 4; capePivot.add(capeBot);
    modelGrp.add(capePivot);

    // Sculpted Class Weapons on weaponPivot
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 26, 0);
    if (classId === 'berserker') {
      const hilt = new THREE.Mesh(this._geo('gs_hilt', () => new THREE.CylinderGeometry(1.5, 1.5, 11, 8)), trimMat);
      hilt.position.set(13, 1, 10); hilt.rotation.x = Math.PI * 0.42; weaponPivot.add(hilt);
      const guard = new THREE.Mesh(this._geo('gs_guard', () => new THREE.BoxGeometry(11, 2.6, 3.2)), trimMat);
      guard.position.set(13, 4, 15); weaponPivot.add(guard);
      const blade = new THREE.Mesh(this._lathe('gs_blade', [[4.2,0],[4.8,10],[3.2,24],[0.2,32]], 4, 3.5, 4.5, 32), steelMat);
      blade.position.set(13, 5, 17); blade.rotation.x = Math.PI * 0.42; blade.castShadow = true; weaponPivot.add(blade);
    } else if (classId === 'ranger') {
      const bow = new THREE.Mesh(this._geo('bow_arc', () => new THREE.TorusGeometry(14, 1.6, 8, 18, Math.PI * 1.15)), trimMat);
      bow.position.set(12, 2, 16); bow.rotation.z = -Math.PI * 0.58; bow.rotation.y = Math.PI * 0.5; weaponPivot.add(bow);
      const arrow = new THREE.Mesh(this._geo('bow_arr', () => new THREE.CylinderGeometry(0.9, 0.9, 24, 6)), glowMat);
      arrow.position.set(12, 2, 18); arrow.rotation.x = Math.PI * 0.5; weaponPivot.add(arrow);
    } else if (classId === 'elementalist') {
      const shaft = new THREE.Mesh(this._geo('stf_shaft', () => new THREE.CylinderGeometry(1.4, 1.8, 42, 8)), trimMat);
      shaft.position.set(14, 4, 12); shaft.rotation.x = Math.PI * 0.18; weaponPivot.add(shaft);
      const orb = new THREE.Mesh(this._geo('stf_orb', () => new THREE.OctahedronGeometry(5.5, 0)), glowMat);
      orb.position.set(14, 24, 23); weaponPivot.add(orb);
    } else if (classId === 'druid') {
      const haft = new THREE.Mesh(this._geo('ham_shaft', () => new THREE.CylinderGeometry(1.5, 1.5, 36, 8)), trimMat);
      haft.position.set(13, 2, 12); haft.rotation.x = Math.PI * 0.36; weaponPivot.add(haft);
      const headM = new THREE.Mesh(this._geo('ham_head', () => new THREE.BoxGeometry(11, 10, 18)), trimMat);
      headM.position.set(13, 14, 24); headM.castShadow = true; weaponPivot.add(headM);
      const shield = new THREE.Mesh(this._geo('pala_shield', () => new THREE.BoxGeometry(4, 20, 16)), glowMat);
      shield.position.set(-14, 2, 10); weaponPivot.add(shield);
    } else if (classId === 'witch') {
      const shaft = new THREE.Mesh(this._geo('scy_shaft', () => new THREE.CylinderGeometry(1.3, 1.6, 44, 8)), armorMat);
      shaft.position.set(14, 4, 12); shaft.rotation.x = Math.PI * 0.22; weaponPivot.add(shaft);
      const blade = new THREE.Mesh(this._geo('scy_blade', () => new THREE.BoxGeometry(3, 5, 22)), steelMat);
      blade.position.set(14, 22, 24); blade.rotation.x = -0.35; weaponPivot.add(blade);
      const soulOrb = new THREE.Mesh(this._geo('scy_orb', () => new THREE.OctahedronGeometry(4.5, 0)), glowMat);
      soulOrb.position.set(-13, 10, 14); weaponPivot.add(soulOrb);
    } else {
      [-1, 1].forEach(side => {
        const dag = new THREE.Mesh(this._lathe('dag_blade', [[2.4,0],[2.8,6],[0.15,18]], 4, 2.4, 0.4, 18), glowMat);
        dag.position.set(side * 13, 0, 14); dag.rotation.x = Math.PI * 0.45; dag.rotation.z = -side * 0.25; weaponPivot.add(dag);
      });
    }
    modelGrp.add(weaponPivot);

    const auraRing = new THREE.Mesh(this._geo('hero_aura_ring', () => new THREE.RingGeometry(24, 30, 32)), new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.45 }));
    auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 1.5; g.add(auraRing);

    const esDome = new THREE.Mesh(this._geo('hero_es_dome', () => new THREE.SphereGeometry(26, 16, 12)), new THREE.MeshBasicMaterial({ color: '#22d3ee', wireframe: true, transparent: true, opacity: 0.16 }));
    esDome.position.y = 26; esDome.visible = false; g.add(esDome);

    this.heroRig = { root: g, modelGrp, bodyMat, torso: torsoMesh, leftLeg, rightLeg, leftArm, rightArm, cape: capePivot, weaponPivot, auraRing, esDome, haloSpin };
    this.dynGroup.add(g);

    if (!this.heroPets.length) {
      for (let i = 0; i < 6; i++) {
        const petGrp = new THREE.Group();
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(6.5, 1), new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#e879f9', emissiveIntensity: 0.9, roughness: 0.2 }));
        const halo = new THREE.Mesh(new THREE.TorusGeometry(9.5, 1.1, 6, 18), new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.75 }));
        halo.rotation.x = Math.PI / 2;
        petGrp.add(orb); petGrp.add(halo);
        petGrp.visible = false;
        this.dynGroup.add(petGrp);
        this.heroPets.push({ grp: petGrp, orb });
      }
    }
    if (!this.chargeOrbs.length) {
      for (let i = 0; i < 18; i++) {
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(4.2, 1),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        orb.visible = false;
        this.dynGroup.add(orb);
        this.chargeOrbs.push(orb);
      }
    }
    if (!this.winterOrbMesh) {
      const wGrp = new THREE.Group();
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(7.5, 0),
        new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 1.2, roughness: 0.15 })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(11.5, 1.2, 6, 20),
        new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.85 })
      );
      halo.rotation.x = Math.PI / 2;
      wGrp.add(crystal); wGrp.add(halo);
      wGrp.visible = false;
      this.dynGroup.add(wGrp);
      this.winterOrbMesh = wGrp;
    }
  },

  rebuildLevel() {
    if (!this.active) return;
    this._clearGroup(this.worldGroup);
    this.enemyPool.forEach(obj => this.dynGroup.remove(obj.grp));
    this.enemyPool.clear();
    this.propObjs = [];
    this.shrineObjs = [];
    this.strongboxObjs = [];

    const isHideout = runtime.mode === 'hideout';
    const bId = isHideout ? 'hideout' : (runtime.biome?.id || BIOMES[0].id);
    const accent = isHideout ? '#38bdf8' : (runtime.biome?.accent || '#38bdf8');
    const fogCol = isHideout ? '#0b101b' : (bId === 'breach_domain' ? '#13071d' : bId === 'legion_domain' ? '#191107' : runtime.biome?.fogColor || '#090b12');
    this.hemi.intensity = isHideout ? .85 : runtime.biome?.ambientLight ?? .85;
    this.scene.background = new THREE.Color(fogCol);
    this.scene.fog = new THREE.FogExp2(fogCol, isHideout ? 0.00042 : 0.00058);

    const worldW = runtime.mapW * TILE_SIZE, worldH = runtime.mapH * TILE_SIZE;
    const floorTex = this._makeFloorTexture(bId);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(worldW / 2, 0, worldH / 2);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    // Collect boundary wall tiles for fast InstancedMesh 3D walls
    const wallCoords = [];
    const mw = runtime.mapW, mh = runtime.mapH;
    for (let ty = 0; ty < mh; ty++) {
      for (let tx = 0; tx < mw; tx++) {
        if (runtime.grid[ty * mw + tx] !== 0) continue;
        const hasFloorAdj =
          (tx > 0 && runtime.grid[ty * mw + tx - 1] === 1) ||
          (tx + 1 < mw && runtime.grid[ty * mw + tx + 1] === 1) ||
          (ty > 0 && runtime.grid[(ty - 1) * mw + tx] === 1) ||
          (ty + 1 < mh && runtime.grid[(ty + 1) * mw + tx] === 1);
        if (hasFloorAdj) wallCoords.push([tx, ty]);
      }
    }
    if (wallCoords.length) {
      const wallCol = isHideout ? '#334155' : (runtime.biome?.wall || '#334155');
      const wallGeo = new THREE.BoxGeometry(TILE_SIZE, 58, TILE_SIZE);
      const wallMat = new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.72, metalness: 0.18 });
      const inst = new THREE.InstancedMesh(wallGeo, wallMat, wallCoords.length);
      inst.castShadow = true; inst.receiveShadow = true;
      const mat4 = new THREE.Matrix4();
      wallCoords.forEach(([tx, ty], i) => {
        mat4.makeTranslation(tx * TILE_SIZE + TILE_SIZE / 2, 29, ty * TILE_SIZE + TILE_SIZE / 2);
        inst.setMatrixAt(i, mat4);
      });
      this.worldGroup.add(inst);
    }

    // 3D Props (Map Device, Vendor, Dummy, Chests, Shrines, Braziers)
    runtime.props.forEach(pr => {
      const grp = new THREE.Group();
      grp.position.set(pr.x, 0, pr.y);
      if (pr.type === 'map_device') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(36, 44, 14, 16), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 }));
        base.position.y = 7; base.receiveShadow = true; grp.add(base);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 3, 10, 28), new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#38bdf8', emissiveIntensity: 0.9 }));
        ring.position.y = 32; grp.add(ring);
        this.propObjs.push({ pr, grp, spin: ring });
      } else if (pr.type === 'vendor') {
        const stall = new THREE.Mesh(new THREE.BoxGeometry(44, 24, 28), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.65 }));
        stall.position.y = 12; stall.castShadow = true; grp.add(stall);
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(34, 18, 4), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 }));
        canopy.position.y = 36; canopy.rotation.y = Math.PI / 4; grp.add(canopy);
        this.propObjs.push({ pr, grp });
      } else if (pr.type === 'well_of_souls') {
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 16, 12), new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.65, roughness: 0.35 }));
        basin.position.y = 8; basin.castShadow = true; grp.add(basin);
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 2, 16), new THREE.MeshBasicMaterial({ color: '#4ade80' }));
        pool.position.y = 16; grp.add(pool);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(20, 2.2, 8, 24), new THREE.MeshStandardMaterial({ color: '#a3e635', emissive: '#22c55e', emissiveIntensity: 1.0 }));
        ring.position.y = 30; grp.add(ring);
        this.propObjs.push({ pr, grp, spin: ring });
      } else if (pr.type === 'expedition_camp') {
        const table = new THREE.Mesh(new THREE.BoxGeometry(44, 18, 26), new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.65 }));
        table.position.y = 9; table.castShadow = true; grp.add(table);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 16), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.4 }));
        crate.position.set(-14, 24, 0); grp.add(crate);
        const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.1 }));
        lantern.position.set(12, 28, 0); grp.add(lantern);
        this.propObjs.push({ pr, grp, spin: lantern });
      } else if (pr.type === 'realm_altar') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 16, 14), new THREE.MeshStandardMaterial({ color: '#1e1b4b', metalness: 0.7, roughness: 0.3 }));
        base.position.y = 8; base.castShadow = true; grp.add(base);
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(24, 2.5, 8, 24), new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 1.0 }));
        ring1.position.y = 28; grp.add(ring1);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(17, 2.2, 8, 24), new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 1.0 }));
        ring2.position.y = 32; grp.add(ring2);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#fbbf24', emissiveIntensity: 0.9 }));
        core.position.y = 34; grp.add(core);
        this.propObjs.push({ pr, grp, spin: ring1, spin2: ring2 });
      } else if (pr.type === 'realm_chest') {
        const isBreach = pr.realmId === 'breach';
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(26, 18, 20),
          new THREE.MeshStandardMaterial({
            color: isBreach ? '#581c87' : '#78350f',
            emissive: isBreach ? '#a855f7' : '#f59e0b',
            emissiveIntensity: 0.55,
            metalness: 0.6,
            roughness: 0.3
          })
        );
        box.position.y = 9; box.castShadow = true; grp.add(box);
        this.propObjs.push({ pr, grp, box });
      } else if (pr.type === 'outlaw_fixer') {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(46, 18, 28), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.5 }));
        desk.position.y = 9; desk.castShadow = true; grp.add(desk);
        const term = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#d97706', emissiveIntensity: 1.15 }));
        term.position.set(0, 28, 0); grp.add(term);
        this.propObjs.push({ pr, grp, spin: term });
      } else if (pr.type === 'vault_chest') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 18), new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#b45309', emissiveIntensity: 0.45, metalness: 0.7, roughness: 0.3 }));
        box.position.y = 8; box.castShadow = true; grp.add(box);
        this.propObjs.push({ pr, grp, box });
      } else if (pr.type === 'abyss_chest') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 18), new THREE.MeshStandardMaterial({ color: '#14532d', emissive: '#166534', emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.35 }));
        box.position.y = 8; box.castShadow = true; grp.add(box);
        this.propObjs.push({ pr, grp, box });
      } else if (pr.type === 'dummy') {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 40, 8), new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.6 }));
        post.position.y = 20; post.castShadow = true; grp.add(post);
        const head = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 10), new THREE.MeshStandardMaterial({ color: '#fdba74', roughness: 0.5 }));
        head.position.y = 44; grp.add(head);
        this.propObjs.push({ pr, grp });
      } else if (pr.type === 'brazier') {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(12, 8, 22, 8), new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.6 }));
        bowl.position.y = 11; grp.add(bowl);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(8, 20, 7), new THREE.MeshBasicMaterial({ color: pr.color || accent }));
        flame.position.y = 28; grp.add(flame);
        this.propObjs.push({ pr, grp, spin: flame });
      } else if (pr.type === 'shrine') {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, 34, 6), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }));
        pillar.position.y = 17; grp.add(pillar);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(11, 0), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 1.1 }));
        crystal.position.y = 44; grp.add(crystal);
        this.propObjs.push({ pr, grp, crystal });
      } else if (pr.type === 'chest') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 18), new THREE.MeshStandardMaterial({ color: '#92400e', metalness: 0.5, roughness: 0.4 }));
        box.position.y = 8; box.castShadow = true; grp.add(box);
        this.propObjs.push({ pr, grp, box });
      }
      this.worldGroup.add(grp);
    });

    if (runtime.portalPos) {
      const pGrp = new THREE.Group();
      pGrp.position.set(runtime.portalPos.x, 28, runtime.portalPos.y);
      const t1 = new THREE.Mesh(new THREE.TorusGeometry(26, 2.8, 10, 32), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      const t2 = new THREE.Mesh(new THREE.TorusGeometry(18, 2.2, 10, 26), new THREE.MeshBasicMaterial({ color: '#e0f2fe' }));
      pGrp.add(t1); pGrp.add(t2);
      this.worldGroup.add(pGrp);
      this.propObjs.push({ pr: { type: 'portal' }, grp: pGrp, spin: t1, spin2: t2 });
    }

    // 3D Reworked Shrines & Strongboxes
    if (runtime.mode === 'map') {
      (runtime.shrines || []).forEach(sh => {
        const sDef = SHRINES[sh.shrineId];
        const col = sDef?.color || '#38bdf8';
        const grp = new THREE.Group();
        grp.position.set(sh.x, 0, sh.y);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(10, 16, 40, 6), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42 }));
        pillar.position.y = 20; pillar.castShadow = true; grp.add(pillar);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(12, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.25 }));
        crystal.position.y = 52; grp.add(crystal);
        this.worldGroup.add(grp);
        this.shrineObjs.push({ sh, grp, crystal, col });
      });
      (runtime.strongboxes || []).forEach(box => {
        const tDef = STRONGBOX_TYPES[box.boxType];
        const rMeta = STRONGBOX_RARITY_META[box.rarity];
        const grp = new THREE.Group();
        grp.position.set(box.x, 0, box.y);
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(28, 16, 22),
          new THREE.MeshStandardMaterial({ color: '#334155', emissive: tDef?.color || '#facc15', emissiveIntensity: 0.25, metalness: 0.65, roughness: 0.35 })
        );
        body.position.y = 8; body.castShadow = true; grp.add(body);
        const trimMat = new THREE.MeshBasicMaterial({ color: rMeta?.border || '#e2e8f0' });
        const trim = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 24), trimMat);
        trim.position.y = 16.5; grp.add(trim);
        const lockMesh = new THREE.Mesh(new THREE.OctahedronGeometry(6, 0), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
        lockMesh.position.y = 28; lockMesh.visible = false; grp.add(lockMesh);
        this.worldGroup.add(grp);
        this.strongboxObjs.push({ box, grp, body, trimMat, lockMesh });
      });
    }
  },

  _syncHero(t, stC) {
    if (this.heroClassId !== state.classId) this._buildHeroRig(state.classId);
    const p = runtime.player;
    const heroBob = Math.sin(p.walkT || 0) * 2.2;
    this.heroRig.root.position.set(p.x, heroBob * 0.5, p.y);
    const yaw = Math.PI / 2 - (p.aimAng || 0);
    this.heroRig.modelGrp.rotation.y = yaw;
    const heroScale3D = (1 + (p.eternityBuffs?.reign || 0) * 0.05) * (stC.shrineMassiveScale || 1);
    this.heroRig.modelGrp.scale.setScalar(heroScale3D);

    const stride = (p.walkT > 0) ? Math.sin(p.walkT) * 0.55 : 0;
    this.heroRig.leftLeg.rotation.x = stride;
    this.heroRig.rightLeg.rotation.x = -stride;
    this.heroRig.leftArm.rotation.x = -stride * 0.65;
    const swing = p.swingT > 0 ? Math.sin(p.swingT * 30) * 0.95 : 0;
    this.heroRig.weaponPivot.rotation.x = swing;
    this.heroRig.rightArm.rotation.x = stride * 0.55 + swing;
    this.heroRig.cape.rotation.x = 0.16 + Math.abs(stride) * 0.28 + Math.sin(t * 6) * 0.08;
    if (this.heroRig.haloSpin) this.heroRig.haloSpin.rotation.z = t * 1.8;

    this.heroRig.esDome.visible = p.maxEs > 0 && p.es > 0;
    const auras = Array.from(stC.activeAuras || []) as string[];
    if (auras.length && AURAS[auras[0]]) {
      this.heroRig.auraRing.visible = true;
      this.heroRig.auraRing.material.color.set(AURAS[auras[0]].color);
    } else this.heroRig.auraRing.visible = false;

    if (this.winterOrbMesh) {
      if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) {
        this.winterOrbMesh.visible = true;
        const wSc = 0.75 + (runtime.winterOrbStages || 1) * 0.08;
        this.winterOrbMesh.scale.setScalar(wSc);
        this.winterOrbMesh.position.set(p.x + Math.cos(t * 2.2) * 14, 62 + Math.sin(t * 4.2) * 4, p.y + Math.sin(t * 2.2) * 14);
        this.winterOrbMesh.rotation.y = t * 2.8;
      } else {
        this.winterOrbMesh.visible = false;
      }
    }

    const activePets = Array.from(new Set([...(state.equippedLeaguePets || []), ...(state.equippedStandardPets || [])].filter(Boolean)));
    this.heroPets.forEach((slot, idx) => {
      const pid = activePets[idx];
      if (!pid) { slot.grp.visible = false; return; }
      slot.grp.visible = true;
      const pet = PACTSPIRITS[pid];
      if (pet) { slot.orb.material.color.set(pet.pal.accent); slot.orb.material.emissive.set(pet.pal.hair); }
      const ang = t * 1.45 + (idx / Math.max(1, activePets.length)) * Math.PI * 2;
      slot.grp.position.set(p.x + Math.cos(ang) * 44, 34 + Math.sin(t * 4 + idx) * 4, p.y + Math.sin(ang) * 44);
      slot.grp.rotation.y = t * 2.2;
    });

    const cColors = [];
    for (let i = 0; i < (stC.effEnd || 0); i++) cColors.push('#ef4444');
    for (let i = 0; i < (stC.effFrenzy || 0); i++) cColors.push('#22c55e');
    for (let i = 0; i < (stC.effPower || 0); i++) cColors.push('#38bdf8');
    this.chargeOrbs.forEach((orb, idx) => {
      const col = cColors[idx];
      if (!col) { orb.visible = false; return; }
      orb.visible = true;
      orb.material.color.set(col);
      const ang = t * 2.6 + (idx / Math.max(1, cColors.length)) * Math.PI * 2;
      orb.position.set(p.x + Math.cos(ang) * 28, 28 + Math.sin(t * 4.5 + idx) * 3.5, p.y + Math.sin(ang) * 28);
      orb.rotation.y = t * 3.1;
    });
  },

  _createEnemyRig(e) {
    const grp = new THREE.Group();
    const model = new THREE.Group();
    grp.add(model);
    const col = e.isDelirium ? (e.deliriumBoss==='kosis'?'#6b21a8':'#cbd5e1') : e.rogueExile ? e.rogueExile.color : e.isLegionHoard ? '#f59e0b' : e.isGoldenWraith ? '#fde047' : e.isBoss ? '#f97316' : e.isAfterlight ? (e.isAfterlightBoss ? '#f472b6' : '#2dd4bf') : e.isExpedition ? (e.isRunic ? '#38bdf8' : '#7dd3fc') : e.isLegion ? (e.legionFaction === 'karui' ? '#ef4444' : '#38bdf8') : e.isBreach ? '#c084fc' : e.isAbyss ? '#4ade80' : e.rarity === 'rare' ? '#facc15' : e.rarity === 'magic' ? '#60a5fa' : '#94a3b8';
    const sc = (e.deliriumBoss==='kosis'?2.15:e.isBoss ? 2.15 : e.isLeagueBoss ? 1.55 : e.rarity === 'rare' ? 1.28 : 1.0) * (e.mods?.some(m=>m.id==='gargantuan') ? 1.28 : 1.0);
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.35, emissive: e.isGoldenWraith ? '#ca8a04' : '#000000', emissiveIntensity: e.isGoldenWraith ? 0.45 : 0 });
    if (e.isDelirium) { mat.transparent=true; mat.opacity=e.deliriumBoss?0.92:0.68; }
    const boneMat = this._mat('mob_bone', () => new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 }));
    const darkMat = this._mat('mob_dark', () => new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.5, metalness: 0.5 }));
    const eyeCol = e.isDelirium?'#c084fc':e.isBoss ? '#fde047' : e.isGoldenWraith ? '#fef08a' : e.isAfterlight ? '#5eead4' : e.isExpedition ? '#67e8f9' : e.isLegion ? '#fbbf24' : e.isBreach ? '#f0abfc' : e.isAbyss ? '#86efac' : '#f43f5e';
    const eyeMat = this._mat(`mob_eye_${eyeCol}`, () => new THREE.MeshBasicMaterial({ color: eyeCol }));

    const legs = [], wings = [];
    let floater = null;

    if (e.deliriumBoss) {
      const halo=new THREE.Mesh(this._geo('nightmare_halo',()=>new THREE.TorusGeometry(24,1.3,6,36)),eyeMat);
      halo.position.set(0,51,-13);
      halo.rotation.x=e.deliriumBoss==='kosis'?0:1.1;
      model.add(halo);
    }
    if (e.isBoss || e.deliriumBoss) {
      const bId = biomeTheme(e.biomeId || runtime.biome?.id);
      const torso = new THREE.Mesh(this._lathe('boss_torso', [[9,0],[13,6],[10,16],[15,28],[10,36]], 12, 13, 10, 36), mat);
      torso.position.y = 22; torso.scale.set(1.2, 1.2, 1.2); torso.castShadow = true; model.add(torso);
      [-1, 1].forEach(d => {
        const leg = new THREE.Mesh(this._geo('boss_leg', () => new THREE.CylinderGeometry(5, 6, 22, 8)), darkMat);
        leg.position.set(d * 8, 11, 0); leg.castShadow = true; model.add(leg); legs.push(leg);
        const paul = new THREE.Mesh(this._lathe('boss_paul', [[1,0],[9,4],[7,12]], 8, 8, 3, 12), darkMat);
        paul.position.set(d * 18, 52, 0); paul.rotation.z = -d * 0.55; model.add(paul);
      });
      const head = new THREE.Mesh(this._geo('boss_head', () => new THREE.DodecahedronGeometry(10, 0)), boneMat);
      head.position.y = 66; model.add(head);
      [-1, 1].forEach(d => {
        const eye = new THREE.Mesh(this._geo('eye_dot', () => new THREE.SphereGeometry(1.8, 6, 6)), eyeMat);
        eye.position.set(d * 3.8, 66, 8.5); model.add(eye);
      });
      if (bId === 'frost' || bId === 'void') {
        [-1, 1].forEach(d => {
          const w = new THREE.Mesh(this._geo('boss_wing', () => new THREE.ConeGeometry(12, 34, 4)), mat);
          w.position.set(d * 20, 48, -10); w.rotation.z = -d * 0.8; model.add(w); wings.push(w);
        });
      }
      if (bId === 'magma' || bId === 'runes') {
        [-1, 1].forEach(d => {
          const h = new THREE.Mesh(this._lathe('boss_horn', [[3,0],[2,8],[0.4,18]], 6, 3, 0.5, 18), eyeMat);
          h.position.set(d * 7, 73, 0); h.rotation.z = -d * 0.6; model.add(h);
        });
      }
      floater = new THREE.Mesh(this._geo('boss_halo', () => new THREE.TorusGeometry(22, 2.0, 8, 24)), eyeMat);
      floater.position.set(0, 56, -8); model.add(floater);
    } else if (e.type === 'bats') {
      const torso = new THREE.Mesh(this._geo('bat_body', () => new THREE.SphereGeometry(7 * sc, 10, 8)), mat);
      torso.position.y = 28 * sc; torso.scale.set(0.85, 1.15, 1.3); torso.castShadow = true; model.add(torso);
      const earGeo = this._geo('bat_ear', () => new THREE.ConeGeometry(2 * sc, 6 * sc, 5));
      [-1, 1].forEach(d => {
        const ear = new THREE.Mesh(earGeo, darkMat); ear.position.set(d * 3.5 * sc, 35 * sc, 2 * sc); model.add(ear);
        const eye = new THREE.Mesh(this._geo('eye_sm', () => new THREE.SphereGeometry(1.1, 6, 6)), eyeMat);
        eye.position.set(d * 2.5 * sc, 29 * sc, 7 * sc); model.add(eye);
        const wPivot = new THREE.Group();
        wPivot.position.set(d * 4 * sc, 30 * sc, 0);
        const wing = new THREE.Mesh(this._geo('bat_wing', () => new THREE.BoxGeometry(16 * sc, 1.4, 9 * sc)), darkMat);
        wing.position.set(d * 8 * sc, 0, -2); wing.castShadow = true; wPivot.add(wing);
        model.add(wPivot); wings.push(wPivot);
      });
    } else if (e.type === 'stalker' || e.type === 'weaver') {
      const abd = new THREE.Mesh(this._geo('sp_abd', () => new THREE.SphereGeometry(8.5 * sc, 10, 8)), mat);
      abd.position.set(0, 14 * sc, -8 * sc); abd.scale.set(1, 0.85, 1.35); abd.castShadow = true; model.add(abd);
      const ceph = new THREE.Mesh(this._geo('sp_ceph', () => new THREE.DodecahedronGeometry(6.5 * sc, 0)), darkMat);
      ceph.position.set(0, 14 * sc, 5 * sc); model.add(ceph);
      const legGeo = this._geo('sp_leg', () => new THREE.CylinderGeometry(1.1 * sc, 0.8 * sc, 15 * sc, 6));
      for (let k = 0; k < 3; k++) {
        [-1, 1].forEach(d => {
          const lp = new THREE.Group();
          lp.position.set(d * 6 * sc, 13 * sc, (k - 1) * 6 * sc);
          const l = new THREE.Mesh(legGeo, darkMat);
          l.position.set(d * 5.5 * sc, -5 * sc, 0); l.rotation.z = d * 0.55; lp.add(l);
          model.add(lp); legs.push(lp);
        });
      }
      if (e.type === 'weaver') {
        floater = new THREE.Mesh(this._geo('wv_orb', () => new THREE.OctahedronGeometry(4 * sc, 0)), eyeMat);
        floater.position.set(0, 26 * sc, 0); model.add(floater);
      }
      [-1, 1].forEach(d => {
        const eye = new THREE.Mesh(this._geo('eye_sm', () => new THREE.SphereGeometry(1.2, 6, 6)), eyeMat);
        eye.position.set(d * 2.4 * sc, 16 * sc, 10 * sc); model.add(eye);
      });
    } else if (e.type === 'cultist' || e.type === 'revenant') {
      const robe = new THREE.Mesh(this._lathe('cult_robe', [[9*sc,0],[7.5*sc,8*sc],[5*sc,18*sc],[7*sc,25*sc]], 10, 7*sc, 9*sc, 25*sc), mat);
      robe.position.y = 4 * sc; robe.castShadow = true; model.add(robe);
      const head = new THREE.Mesh(this._geo('cult_head', () => new THREE.SphereGeometry(5.5 * sc, 8, 8)), boneMat);
      head.position.y = 33 * sc; model.add(head);
      const cowl = new THREE.Mesh(this._geo('cult_hood', () => new THREE.ConeGeometry(7.2 * sc, 10 * sc, 8)), darkMat);
      cowl.position.y = 36 * sc; model.add(cowl);
      floater = new THREE.Mesh(this._geo('cult_sigil', () => new THREE.TorusGeometry(9 * sc, 1.0, 6, 16)), eyeMat);
      floater.rotation.x = Math.PI / 2; floater.position.y = 26 * sc; model.add(floater);
      [-1, 1].forEach(d => {
        const eye = new THREE.Mesh(this._geo('eye_sm', () => new THREE.SphereGeometry(1.1, 6, 6)), eyeMat);
        eye.position.set(d * 2 * sc, 33 * sc, 5 * sc); model.add(eye);
      });
    } else {
      // Humanoid warriors (vanguard, archer, golem, juggernaut) with articulated legs, sculpted chest, skull/helm & weapon!
      const isHeavy = e.type === 'golem' || e.type === 'juggernaut';
      const legGeo = this._geo('mob_leg', () => new THREE.CylinderGeometry(2.6 * sc, 2.2 * sc, 12 * sc, 7));
      [-1, 1].forEach(d => {
        const lp = new THREE.Group(); lp.position.set(d * 4.5 * sc, 12 * sc, 0);
        const l = new THREE.Mesh(legGeo, darkMat); l.position.y = -6 * sc; lp.add(l);
        model.add(lp); legs.push(lp);
      });
      const chest = new THREE.Mesh(
        this._lathe('mob_chest', [[5.2*sc,0],[6.8*sc,6*sc],[8.5*sc,13*sc],[6.0*sc,16*sc]], 9, 7.5*sc, 5.5*sc, 16*sc),
        mat
      );
      chest.position.y = 12 * sc; chest.scale.set(isHeavy ? 1.28 : 1.0, 1.0, isHeavy ? 1.18 : 0.9);
      chest.castShadow = true; model.add(chest);
      const head = new THREE.Mesh(this._geo('mob_head', () => new THREE.DodecahedronGeometry(5.8 * sc, 0)), isHeavy ? mat : boneMat);
      head.position.y = 32 * sc; model.add(head);
      [-1, 1].forEach(d => {
        const eye = new THREE.Mesh(this._geo('eye_sm', () => new THREE.SphereGeometry(1.1, 6, 6)), eyeMat);
        eye.position.set(d * 2.2 * sc, 32.5 * sc, 4.8 * sc); model.add(eye);
        if (isHeavy) {
          const sh = new THREE.Mesh(this._geo('mob_paul', () => new THREE.SphereGeometry(5.5 * sc, 8, 6)), darkMat);
          sh.position.set(d * 10 * sc, 26 * sc, 0); model.add(sh);
        }
      });
      if (e.type === 'archer') {
        const bow = new THREE.Mesh(this._geo('mob_bow', () => new THREE.TorusGeometry(9 * sc, 1.2, 6, 14, Math.PI)), darkMat);
        bow.position.set(8 * sc, 22 * sc, 6 * sc); bow.rotation.z = -Math.PI / 2; model.add(bow);
      } else {
        const wpn = new THREE.Mesh(this._geo('mob_wpn', () => new THREE.BoxGeometry(2.4 * sc, 18 * sc, 3.2 * sc)), darkMat);
        wpn.position.set(9.5 * sc, 20 * sc, 7 * sc); wpn.rotation.x = 0.75; model.add(wpn);
      }
      if (e.type === 'vanguard') {
        const shd = new THREE.Mesh(this._geo('mob_shd', () => new THREE.BoxGeometry(2, 14 * sc, 10 * sc)), mat);
        shd.position.set(-9.5 * sc, 20 * sc, 5 * sc); model.add(shd);
      }
    }

    if (e.rogueExile || e.isBoss || e.isLeagueBoss || e.rarity === 'rare') {
      const ringCol = e.rogueExile ? (e.rogueExile.isPossessed ? '#34ff99' : '#ff1744') : e.isBoss ? '#f97316' : '#facc15';
      const ringGeo = this._geo(`mob_ring_${e.r}`, () => new THREE.RingGeometry(e.r + 3, e.r + 7, 24));
      const ringMat = this._mat(`mob_ring_mat_${ringCol}`, () => new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide }));
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 1.8; grp.add(ring);
      if (e.rogueExile) {
        const glow = new THREE.Mesh(ringGeo, this._mat('exile_glow_'+ringCol, () =>
          new THREE.MeshBasicMaterial({color:ringCol, transparent:true, opacity:0.35, blending:THREE.AdditiveBlending, side:THREE.DoubleSide})));
        glow.rotation.x = -Math.PI/2;
        glow.position.y = 2;
        glow.scale.setScalar(1.16);
        grp.add(glow);
      }
    }
    this.dynGroup.add(grp);
    return { grp, model, mat, legs, wings, floater };
  },

  _ensurePoolMesh(arr, idx, makeFn) {
    if (!arr[idx]) {
      const m = makeFn();
      this.dynGroup.add(m);
      arr[idx] = m;
    }
    arr[idx].visible = true;
    return arr[idx];
  },

  syncAndRender(t) {
    if (!this.active) return;
    const p = runtime.player;
    const z = runtime.cam.zoom || 1;
    const zDist = 1 / z;
    const cullR = Math.max(950, Math.round(980 * zDist));
    const cullRSq = cullR * cullR;
    const shX = (runtime.cam.shake > 0.2 ? (Math.random() - 0.5) * runtime.cam.shake : 0);
    const shZ = (runtime.cam.shake > 0.2 ? (Math.random() - 0.5) * runtime.cam.shake : 0);
    this.cam.position.set(p.x + shX, 660 * zDist, p.y + 560 * zDist + shZ);
    this.cam.lookAt(p.x + shX, 12, p.y + shZ);

    this.dirLight.position.set(p.x + 280, 560, p.y + 220);
    if (this.dirLight.target) {
      this.dirLight.target.position.set(p.x, 0, p.y);
      this.dirLight.target.updateMatrixWorld();
    }
    if (this.rimLight) {
      this.rimLight.position.set(p.x - 240, 320, p.y - 280);
      if (this.rimLight.target) {
        this.rimLight.target.position.set(p.x, 20, p.y);
        this.rimLight.target.updateMatrixWorld();
      }
    }
    this.playerLight.position.set(p.x, 65, p.y);

    const heroStats = getPlayerStats();
    this._syncHero(t, heroStats);

    // Update props animations
    this.propObjs.forEach(po => {
      if (po.spin) po.spin.rotation.y = t * 1.8;
      if (po.spin2) po.spin2.rotation.z = -t * 2.4;
      if (po.pr.type === 'shrine' && po.crystal) po.crystal.visible = !po.pr.used;
      if ((po.pr.type === 'chest' || po.pr.type === 'abyss_chest' || po.pr.type === 'realm_chest' || po.pr.type === 'vault_chest') && po.box) po.box.scale.y = po.pr.opened ? 0.55 : 1.0;
    });
    this.shrineObjs.forEach(so => {
      if (so.crystal) {
        so.crystal.visible = !so.sh.claimed;
        if (!so.sh.claimed) {
          so.crystal.rotation.y = t * 2.2;
          so.crystal.position.y = 52 + Math.sin(t * 3.5) * 3.5;
        }
      }
    });
    this.strongboxObjs.forEach(bo => {
      const box = bo.box;
      const rMeta = STRONGBOX_RARITY_META[box.rarity];
      if (bo.trimMat) bo.trimMat.color.set(box.state === 'ambush' ? '#ef4444' : (rMeta?.border || '#e2e8f0'));
      if (bo.body) bo.body.scale.y = box.state === 'opened' ? 0.55 : 1.0;
      if (bo.lockMesh) {
        bo.lockMesh.visible = box.state === 'ambush';
        bo.lockMesh.rotation.y = t * 3.0;
        bo.lockMesh.position.y = 28 + Math.sin(t * 6) * 2.5;
      }
    });

    // Enemies (with facing, stride/wing/halo animation & status glows)
    const activeIds = new Set();
    for (let i = 0; i < runtime.enemies.length; i++) {
      const e = runtime.enemies[i];
      if (!e || e.dead) continue;
      const ex = e.x - p.x, ey = e.y - p.y;
      if (ex * ex + ey * ey > cullRSq) continue;
      activeIds.add(e.id);
      let rig = this.enemyPool.get(e.id);
      if (!rig) { rig = this._createEnemyRig(e); this.enemyPool.set(e.id, rig); }
      rig.grp.visible = true;
      rig.grp.position.set(e.x, e.inStasis ? 0 : (e.type === 'bats' ? Math.sin(t * 7 + Number(e.id || 0)) * 4 : (e.type==='cultist'||e.type==='revenant') ? Math.sin(t * 4 + Number(e.id || 0)) * 2.5 : 0), e.y);
      rig.model.rotation.y = Math.atan2(p.x - e.x, p.y - e.y);
      if (e.aiState === 'lunge_windup') rig.model.scale.set(1.12, 0.82, 1.12);
      else if (e.shrineBuffId === 'shrine_massive') rig.model.scale.set(1.2, 1.2, 1.2);
      else rig.model.scale.set(1, 1, 1);
      if (e.rogueExile) rig.model.scale.multiplyScalar(1 + 0.3*e.rogueExile.giantStage);
      if (!e.inStasis) {
        if (rig.legs && rig.legs.length) {
          const s = Math.sin(t * 9 + Number(e.id || 0)) * 0.45;
          rig.legs.forEach((lg, li) => { lg.rotation.x = li % 2 === 0 ? s : -s; });
        }
        if (rig.wings && rig.wings.length) {
          const fl = Math.sin(t * 14 + Number(e.id || 0)) * 0.52;
          rig.wings.forEach((wg, wi) => { wg.rotation.z = wi % 2 === 0 ? fl : -fl; });
        }
        if (rig.floater) rig.floater.rotation.z = t * 2.2;
      }
      if (e.hitFlash > 0) { rig.mat.emissive.set('#ffffff'); rig.mat.emissiveIntensity = 0.9; }
      else if (e.aiState === 'lunge_windup') { rig.mat.emissive.set('#d97706'); rig.mat.emissiveIntensity = 0.55; }
      else if (e.mods?.some(m=>m.id==='consecrator')) { rig.mat.emissive.set('#fef08a'); rig.mat.emissiveIntensity = 0.35; }
      else if (e.magmaBarrierActive) { rig.mat.emissive.set('#ea580c'); rig.mat.emissiveIntensity = 0.50; }
      else if (e.inStasis && e.brokenOut) { rig.mat.emissive.set('#fbbf24'); rig.mat.emissiveIntensity = 0.85; }
      else if (e.inStasis) { rig.mat.emissive.set('#9333ea'); rig.mat.emissiveIntensity = 0.48; }
      else if (e.ailments?.isIgnited || e.ashBurn > 0) { rig.mat.emissive.set(e.ashBurn > 0 ? '#ea580c' : '#f97316'); rig.mat.emissiveIntensity = e.ashBurn > 0 ? 0.65 : 0.55; }
      else if (e.ailments?.chillEffect > 0) { rig.mat.emissive.set('#38bdf8'); rig.mat.emissiveIntensity = 0.55; }
      else if (e.ailments?.shockEffect > 0) { rig.mat.emissive.set('#fde047'); rig.mat.emissiveIntensity = 0.55; }
      else if (e.shrineBuffId && SHRINES[e.shrineBuffId]) { rig.mat.emissive.set(SHRINES[e.shrineBuffId].color); rig.mat.emissiveIntensity = 0.42; }
      else { rig.mat.emissiveIntensity = 0; }
    }
    for (const [id, rig] of this.enemyPool.entries()) {
      if (!activeIds.has(id)) { this.dynGroup.remove(rig.grp); rig.mat.dispose(); this.enemyPool.delete(id); }
    }

    // Elemental & stylized 3D Projectiles (oriented along travel direction)
    this.projMeshes.forEach(m => m.visible = false);
    const orbGeo = this._geo('proj_orb', () => new THREE.SphereGeometry(6.5, 10, 8));
    const spearGeo = this._geo('proj_spear', () => new THREE.OctahedronGeometry(5.5, 0));
    let pCursor = 0;
    runtime.projectiles.forEach(pr => {
      if (Math.hypot(pr.x - p.x, pr.y - p.y) > cullR + 100) return;
      const isElongated = pr.elem === 'cold' || pr.elem === 'light' || pr.elem === 'phys';
      const m = this._ensurePoolMesh(this.projMeshes, pCursor++, () => new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: '#fb923c' })));
      m.geometry = isElongated ? spearGeo : orbGeo;
      const angY = Math.atan2(pr.vx || 0.001, pr.vy || 0.001);
      m.rotation.set(0, angY, 0);
      if (pr.isOrb) {
        m.geometry = orbGeo;
        const sc = 2.4 + Math.sin(t * 12) * 0.25;
        m.scale.set(sc, sc, sc);
        m.material.color.set('#bae6fd');
      } else if (pr.isBallLightning) {
        m.geometry = orbGeo;
        const sc = 2.1 + Math.sin(t * 24) * 0.25;
        m.scale.set(sc, sc, sc);
        m.material.color.set('#60a5fa');
      } else if (pr.isFreezingPulse) {
        m.geometry = spearGeo;
        const ratio = Math.max(0, Math.min(1, (pr.distTraveled || 0) / Math.max(1, pr.maxDist || 480)));
        const wSc = 3.8 * (1 - ratio * 0.35);
        m.scale.set(wSc, 0.75, 1.35);
        m.material.color.set('#7dd3fc');
      } else if (pr.isFrostbolt) {
        m.geometry = orbGeo;
        const sc = 2.0 + Math.sin(t * 14) * 0.18;
        m.scale.set(sc, sc, sc);
        m.material.color.set('#0ea5e9');
      } else if (pr.isEtherealKnife) {
        m.geometry = spearGeo;
        m.scale.set(0.55, 0.55, 2.35);
        m.material.color.set('#e2e8f0');
      } else if (pr.isWinterOrbProj) {
        m.geometry = orbGeo;
        m.scale.set(1.35, 1.35, 1.35);
        m.material.color.set('#38bdf8');
      } else if (pr.elem === 'fire' || pr.ignited) {
        const sc = pr.ignited ? 1.55 : 1.18 + Math.sin(t * 22) * 0.14;
        m.scale.set(sc * 0.9, sc * 0.9, sc * 1.45);
        m.material.color.set(pr.ignited ? '#fde047' : (pr.color || '#f97316'));
      } else if (pr.elem === 'cold') {
        m.scale.set(0.75, 0.75, 2.35);
        m.material.color.set('#7dd3fc');
      } else if (pr.elem === 'light') {
        m.scale.set(0.65, 0.65, 2.65);
        m.material.color.set('#fde047');
      } else if (pr.elem === 'chaos') {
        const sc = 1.2 + Math.sin(t * 18) * 0.15;
        m.scale.set(sc, sc, sc);
        m.material.color.set('#c084fc');
      } else {
        m.scale.set(0.6, 0.6, 2.2);
        m.material.color.set(pr.color || '#f8fafc');
      }
      m.position.set(pr.x, 20, pr.y);
    });
    runtime.enemyProjs.forEach(ep => {
      if (Math.hypot(ep.x - p.x, ep.y - p.y) > cullR + 100) return;
      const m = this._ensurePoolMesh(this.projMeshes, pCursor++, () => new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: '#ef4444' })));
      m.geometry = orbGeo;
      m.rotation.set(0, 0, 0);
      const rSc = ((ep.r || 8) / 6.5) * (1 + Math.sin(t * 16) * 0.12);
      m.scale.set(rSc, rSc, rSc);
      m.position.set(ep.x, 20, ep.y);
      m.material.color.set(ep.color || '#ef4444');
    });

    // Loot Pillars (3D vertical skybeams for T2+, Divines, T0 Uniques, CoC)
    this.beamMeshes.forEach(m => m.visible = false);
    let bCursor = 0;
    const pillarGeo = this._geo('skybeam', () => new THREE.CylinderGeometry(5, 8, 1, 8, 1, true));
    runtime.groundLoot.forEach(l => {
      if (Math.hypot(l.x - p.x, l.y - p.y) > cullR) return;
      if (!passesLootFilter(l)) return;
      const medium = l.kind === 'medium';
      const isItem = l.kind === 'item';
      const ut = isItem && l.item.rarity === 'unique' ? UNIQUE_TIERS[l.item.utier ?? 2] : null;
      const lt = isItem && l.item.rarity !== 'unique' ? (l.item.lootTier || 1) : 1;
      const tier = medium ? 6 : !isItem ? CURRENCIES[l.curId].tier : (ut ? (ut.id===0?6:ut.id===1?5:ut.id===2?4:3) : lt>=5?5 : lt>=4?4 : l.item.rarity==='rare'?3:0);
      if (tier < 2) return;
      const col = medium ? '#67e8f9' : !isItem ? CURRENCIES[l.curId].beam : (ut ? ut.beam : (lt>=4 ? LOOT_TIERS[lt].color : '#facc15'));
      const h = tier >= 5 ? 240 : tier === 4 ? 155 : 95;
      const m = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.45, side: THREE.DoubleSide })));
      m.scale.set(tier >= 5 ? 1.5 : 0.9, h, tier >= 5 ? 1.5 : 0.9);
      m.position.set(l.x, h / 2, l.y);
      m.material.color.set(col);
    });

    // Shared flat disc & ring geometries for League Zones, Hazards, Shockwaves & Telegraphs
    const discGeo = this._geo('fx_disc', () => typeof THREE.CircleGeometry === 'function' ? new THREE.CircleGeometry(1, 36) : new THREE.RingGeometry(0.01, 1, 36));
    const ringGeo = this._geo('fx_ring', () => new THREE.RingGeometry(0.88, 1.0, 44));
    const unitBoxGeo = this._geo('fx_box', () => new THREE.BoxGeometry(1, 1, 1));
    const obeliskGeo = this._geo('league_obelisk', () => new THREE.CylinderGeometry(3.5, 9, 38, 6));
    const crystalGeo = this._geo('league_crystal', () => new THREE.OctahedronGeometry(10, 0));
    const sparkGeo = this._geo('fx_spark', () => new THREE.OctahedronGeometry(3.2, 0));

    this.vfxMeshes.forEach(m => m.visible = false);
    this.groundDiscMeshes.forEach(m => m.visible = false);
    this.leagueObjMeshes.forEach(m => m.visible = false);
    this.beamVfxMeshes.forEach(m => m.visible = false);
    this.wallVfxMeshes.forEach(m => m.visible = false);
    this.particleMeshes.forEach(m => m.visible = false);

    let vCursor = 0, dCursor = 0, lCursor = 0, bvCursor = 0, wCursor = 0, ptCursor = 0;

    const placeDisc = (x, y, z, rad, color, opacity) => {
      const m = this._ensurePoolMesh(this.groundDiscMeshes, dCursor++, () => new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false })));
      m.rotation.set(-Math.PI / 2, 0, 0);
      m.position.set(x, y, z);
      m.scale.set(rad, rad, 1);
      m.material.color.set(color);
      m.material.opacity = opacity;
      return m;
    };
    const placeRing = (x, y, z, rad, color, opacity) => {
      const m = this._ensurePoolMesh(this.vfxMeshes, vCursor++, () => new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity })));
      m.rotation.set(-Math.PI / 2, 0, 0);
      m.position.set(x, y, z);
      m.scale.set(rad, rad, 1);
      m.material.color.set(color);
      m.material.opacity = opacity;
      return m;
    };
    const placeBeam3D = (x1, z1, x2, z2, y, w, color, opacity) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.max(4, Math.hypot(dx, dz));
      const m = this._ensurePoolMesh(this.beamVfxMeshes, bvCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity })));
      m.position.set((x1 + x2) / 2, y, (z1 + z1 + dz) / 2);
      m.rotation.set(0, Math.atan2(dx, dz), 0);
      m.scale.set(w, w * 0.7, len);
      m.material.color.set(color);
      m.material.opacity = opacity;
      return m;
    };

    // 1) Map Ground Hazards (Burning & Chilled Ground)
    if (runtime.mode === 'map' && Array.isArray(runtime.hazards)) {
      runtime.hazards.forEach(hz => {
        if (Math.hypot(hz.x - p.x, hz.y - p.y) > cullR) return;
        const isBurn = hz.type === 'burning';
        const col = isBurn ? '#f97316' : '#38bdf8';
        const edgeCol = isBurn ? '#fde047' : '#bae6fd';
        placeDisc(hz.x, 1.9, hz.y, hz.r, col, 0.28 + Math.sin(t * 6 + hz.x * 0.01) * 0.05);
        placeRing(hz.x, 2.3, hz.y, hz.r, edgeCol, 0.65);
      });
    }

    // 2) Full 3D Overworld League Mechanics (Breach, Abyss, Ritual)
    if (runtime.mode === 'map' && runtime.leagues) {
      // BREACH: Closed Hand monoliths + Open purple filled ground zone + interior Clasped Hands
      runtime.leagues.breaches.forEach(br => {
        if (br.state === 'done') return;
        const distP = Math.hypot(br.x - p.x, br.y - p.y);
        if (br.state === 'closed' && distP < 1200) {
          const pulse = 1 + Math.sin(t * 4.5 + br.id) * 0.14;
          placeDisc(br.x, 2.0, br.y, 40 * pulse, '#9333ea', 0.42);
          placeRing(br.x, 2.4, br.y, 44 * pulse, '#e879f9', 0.90);
          const pillar = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(obeliskGeo, new THREE.MeshBasicMaterial({ color: '#7e22ce' })));
          pillar.geometry = obeliskGeo;
          pillar.rotation.set(0, t * 0.8, 0);
          pillar.scale.set(1.2, 1.25, 1.2);
          pillar.position.set(br.x, 22, br.y);
          pillar.material.color.set('#a855f7');
          const bBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#e879f9', transparent: true, opacity: 0.45, side: THREE.DoubleSide })));
          bBeam.scale.set(1.15, 120, 1.15);
          bBeam.position.set(br.x, 60, br.y);
          bBeam.material.color.set('#e879f9');
        } else if (br.state === 'open' || br.state === 'closing') {
          const rad = Math.max(12, br.radius);
          placeDisc(br.x, 1.6, br.y, rad, '#7e22ce', 0.24);
          placeRing(br.x, 2.2, br.y, rad * 0.56, '#c084fc', 0.36);
          placeRing(br.x, 2.8, br.y, rad, '#e879f9', 0.92);
          (br.hands || []).forEach(h => {
            if (h.opened || Math.hypot(h.x - p.x, h.y - p.y) > 950) return;
            placeDisc(h.x, 2.3, h.y, 22, '#a855f7', 0.45);
            placeRing(h.x, 2.7, h.y, 24, '#f0abfc', 0.92);
            const handM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#e879f9' })));
            handM.geometry = crystalGeo;
            handM.rotation.set(0, t * 2.5, 0);
            handM.scale.set(0.85, 1.6, 0.85);
            handM.position.set(h.x, 18 + Math.sin(t * 5) * 3, h.y);
            handM.material.color.set('#f0abfc');
          });
        }
      });

      // ABYSS: Dormant cracks + Glowing Green Fissure Trails + Pit Craters + Trove Chests
      runtime.leagues.abysses.forEach(ab => {
        if (ab.state === 'done') return;
        const distHead = Math.hypot(ab.headX - p.x, ab.headY - p.y);
        if (ab.state === 'dormant' && distHead < 1200) {
          const pulse = 1 + Math.sin(t * 5 + ab.id) * 0.12;
          placeDisc(ab.headX, 2.0, ab.headY, 38 * pulse, '#16a34a', 0.46);
          placeRing(ab.headX, 2.5, ab.headY, 44 * pulse, '#4ade80', 0.92);
          const beacon = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.45, side: THREE.DoubleSide })));
          beacon.scale.set(1.05, 110, 1.05);
          beacon.position.set(ab.headX, 55, ab.headY);
          beacon.material.color.set('#4ade80');
        }
        if (ab.state !== 'dormant' && Array.isArray(ab.trail) && ab.trail.length > 0) {
          for (let ti = 0; ti < ab.trail.length; ti++) {
            const ptA = ab.trail[ti];
            if (Math.hypot(ptA.x - p.x, ptA.y - p.y) > 980) continue;
            if (ti > 0) {
              const ptPrev = ab.trail[ti - 1];
              const dx = ptA.x - ptPrev.x, dz = ptA.y - ptPrev.y;
              const segLen = Math.hypot(dx, dz);
              if (segLen > 1) {
                const fMesh = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#22c55e' })));
                fMesh.geometry = unitBoxGeo;
                fMesh.position.set((ptPrev.x + ptA.x) / 2, 2.0, (ptPrev.y + ptA.y) / 2);
                fMesh.rotation.set(0, Math.atan2(dx, dz), 0);
                fMesh.scale.set(16, 2.6, segLen + 8);
                fMesh.material.color.set('#16a34a');
                const coreF = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#86efac' })));
                coreF.geometry = unitBoxGeo;
                coreF.position.set((ptPrev.x + ptA.x) / 2, 3.0, (ptPrev.y + ptA.y) / 2);
                coreF.rotation.set(0, Math.atan2(dx, dz), 0);
                coreF.scale.set(6, 2.8, segLen + 6);
                coreF.material.color.set('#86efac');
              }
            }
          }
          // Glowing green ground pit crater at the chasm head
          const headRad = ab.state === 'fighting' ? 74 : 42;
          placeDisc(ab.headX, 2.0, ab.headY, headRad, '#16a34a', 0.34);
          placeRing(ab.headX, 2.6, ab.headY, headRad + Math.sin(t * 6) * 4, '#86efac', 0.90);
        }
        if (ab.trove && !ab.trove.opened && Math.hypot(ab.trove.x - p.x, ab.trove.y - p.y) < 1100) {
          const cMeta = (ab.trove.chestType && ABYSS_CHEST_TYPES[ab.trove.chestType]) || ABYSS_CHEST_TYPES.trove;
          placeDisc(ab.trove.x, 2.2, ab.trove.y, 34, '#65a30d', 0.44);
          placeRing(ab.trove.x, 2.6, ab.trove.y, 38, cMeta.color, 0.95);
          const boxM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
          boxM.geometry = unitBoxGeo;
          boxM.rotation.set(0, 0.4, 0);
          boxM.scale.set(22, 16, 16);
          boxM.position.set(ab.trove.x, 10, ab.trove.y);
          boxM.material.color.set('#4d7c0f');
          const gemTop = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
          gemTop.geometry = crystalGeo;
          gemTop.rotation.set(0, t * 2.2, 0);
          gemTop.scale.set(0.8, 1.2, 0.8);
          gemTop.position.set(ab.trove.x, 28 + Math.sin(t * 4) * 3, ab.trove.y);
          gemTop.material.color.set(cMeta.color);
          const tBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: cMeta.color, transparent: true, opacity: 0.48, side: THREE.DoubleSide })));
          tBeam.scale.set(1.15, 130, 1.15);
          tBeam.position.set(ab.trove.x, 65, ab.trove.y);
          tBeam.material.color.set(cMeta.color);
        }
        if (ab.depthsPortal && !ab.depthsPortal.entered && Math.hypot(ab.depthsPortal.x - p.x, ab.depthsPortal.y - p.y) < cullR + 150) {
          const dp = ab.depthsPortal;
          const pulse = 1 + Math.sin(t * 5.2) * 0.14;
          placeDisc(dp.x, 2.2, dp.y, 44 * pulse, '#059669', 0.50);
          placeRing(dp.x, 2.8, dp.y, 48 * pulse, '#4ade80', 0.96);
          placeRing(dp.x, 3.3, dp.y, 30 * (1.2 - (t % 1) * 0.4), '#bef264', 0.85);
          const obM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#4ade80' })));
          obM.geometry = crystalGeo;
          obM.rotation.set(0, t * 2.4, 0);
          obM.scale.set(1.3, 2.2, 1.3);
          obM.position.set(dp.x, 32 + Math.sin(t * 4) * 4, dp.y);
          obM.material.color.set('#34d399');
          const dBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.55, side: THREE.DoubleSide })));
          dBeam.scale.set(1.6, 190, 1.6);
          dBeam.position.set(dp.x, 95, dp.y);
          dBeam.material.color.set('#4ade80');
        }
      });

      // RITUAL: Towering Crimson Blood Altar (all states) + Crimson Filled Blood Zone (active)
      runtime.leagues.rituals.forEach(rt => {
        if (Math.hypot(rt.x - p.x, rt.y - p.y) > 1200) return;
        const isReady = rt.state === 'ready', isActive = rt.state === 'active', isDone = rt.state === 'done';
        const altCol = isDone ? '#64748b' : isActive ? '#f43f5e' : isReady ? '#fb7185' : '#9f1239';
        placeDisc(rt.x, 2.0, rt.y, 44, isDone ? '#334155' : '#be123c', isDone ? 0.25 : 0.44);
        placeRing(rt.x, 2.5, rt.y, 48, altCol, 0.88);
        const plinth = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(obeliskGeo, new THREE.MeshBasicMaterial({ color: '#881337' })));
        plinth.geometry = obeliskGeo;
        plinth.rotation.set(0, 0, 0);
        plinth.scale.set(1.35, 1.05, 1.35);
        plinth.position.set(rt.x, 19, rt.y);
        plinth.material.color.set(isDone ? '#475569' : '#9f1239');
        const orbTop = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: '#fb7185' })));
        orbTop.geometry = orbGeo;
        orbTop.rotation.set(0, 0, 0);
        const oSc = isReady || isActive ? 1.5 + Math.sin(t * 6) * 0.2 : 1.05;
        orbTop.scale.set(oSc, oSc, oSc);
        orbTop.position.set(rt.x, 46 + Math.sin(t * 3.8 + rt.id) * 3.5, rt.y);
        orbTop.material.color.set(altCol);
        if (isReady || isActive) {
          const rBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.42, side: THREE.DoubleSide })));
          rBeam.scale.set(1.1, 130, 1.1);
          rBeam.position.set(rt.x, 65, rt.y);
          rBeam.material.color.set(isActive ? '#f43f5e' : '#fb7185');
        }
        if (isActive) {
          placeDisc(rt.x, 1.8, rt.y, rt.r, '#be123c', 0.22);
          placeRing(rt.x, 2.3, rt.y, rt.r * 0.65, '#fda4af', 0.35);
          placeRing(rt.x, 2.9, rt.y, rt.r, '#fb7185', 0.94);
        }
      });

      // LEGION: Timeless Monoliths, Stasis Breakout Arena & Released War Hoards
      (runtime.leagues.legions || []).forEach(lg => {
        const distP = Math.hypot(lg.x - p.x, lg.y - p.y);
        if (distP < (lg.radius || 720) + 950 && lg.state !== 'done') {
          const isStasis = lg.state === 'stasis';
          const pulse = 1 + Math.sin(t * 4.5 + lg.id) * 0.12;
          placeDisc(lg.x, 2.0, lg.y, 44 * pulse, isStasis ? '#7e22ce' : '#d97706', 0.42);
          placeRing(lg.x, 2.6, lg.y, 48 * pulse, isStasis ? '#c084fc' : '#fbbf24', 0.92);
          const monM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(obeliskGeo, new THREE.MeshBasicMaterial({ color: '#d97706' })));
          monM.geometry = obeliskGeo;
          monM.rotation.set(0, t * 0.7, 0);
          monM.scale.set(1.25, 1.45, 1.25);
          monM.position.set(lg.x, 26, lg.y);
          monM.material.color.set(lg.state === 'dormant' ? '#f59e0b' : '#a855f7');
          const monCr = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#fde047' })));
          monCr.geometry = crystalGeo;
          monCr.rotation.set(0, -t * 2.1, 0);
          monCr.scale.set(1.05, 1.45, 1.05);
          monCr.position.set(lg.x, 58 + Math.sin(t * 4) * 3, lg.y);
          monCr.material.color.set('#fde047');
          if (lg.state === 'dormant') {
            const lBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.46, side: THREE.DoubleSide })));
            lBeam.scale.set(1.25, 145, 1.25);
            lBeam.position.set(lg.x, 72, lg.y);
            lBeam.material.color.set('#fbbf24');
          }
          if (isStasis) {
            placeDisc(lg.x, 1.6, lg.y, lg.radius, '#6b21a8', 0.16);
            placeRing(lg.x, 2.2, lg.y, lg.radius, '#fbbf24', 0.84);
          }
        }
        (lg.hoards || []).forEach(h => {
          if (h.opened || Math.hypot(h.x - p.x, h.y - p.y) > 1100) return;
          placeDisc(h.x, 2.2, h.y, 26, '#d97706', 0.45);
          placeRing(h.x, 2.7, h.y, 30, '#fde047', 0.94);
          const hBox = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#b45309' })));
          hBox.geometry = unitBoxGeo;
          hBox.rotation.set(0, 0.35, 0);
          hBox.scale.set(22, 16, 16);
          hBox.position.set(h.x, 10, h.y);
          hBox.material.color.set('#f59e0b');
          const hBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.42, side: THREE.DoubleSide })));
          hBeam.scale.set(0.95, 105, 0.95);
          hBeam.position.set(h.x, 52, h.y);
          hBeam.material.color.set('#fde047');
        });
      });

      // EXPEDITION: Detonator Plinth, Fuse Chain, Blast Zones, Remnants, Runic Skulls & Chests
      (runtime.leagues.expeditions || []).forEach(ex => {
        if (Math.hypot(ex.x - p.x, ex.y - p.y) > 1350) return;
        if (ex.state !== 'done') {
          const isDorm = ex.state === 'dormant';
          const pulse = 1 + Math.sin(t * 4.2 + ex.id) * 0.1;
          placeDisc(ex.x, 2.0, ex.y, 34 * pulse, isDorm ? '#0284c7' : '#334155', 0.44);
          placeRing(ex.x, 2.5, ex.y, 38 * pulse, isDorm ? '#38bdf8' : '#64748b', 0.92);
          const detBox = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#fbbf24' })));
          detBox.geometry = unitBoxGeo;
          detBox.rotation.set(0, 0, 0);
          detBox.scale.set(22, 18, 18);
          detBox.position.set(ex.x, 10, ex.y);
          detBox.material.color.set(isDorm ? '#f59e0b' : '#475569');
          if (isDorm) {
            const eBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.46, side: THREE.DoubleSide })));
            eBeam.scale.set(1.15, 130, 1.15);
            eBeam.position.set(ex.x, 65, ex.y);
            eBeam.material.color.set('#38bdf8');
          }
          let fx0 = ex.x, fz0 = ex.y;
          (ex.explosives || []).forEach(ch => {
            if (!ch.detonated) {
              placeBeam3D(fx0, fz0, ch.x, ch.y, 4, 2.4, '#fbbf24', 0.68);
              placeDisc(ch.x, 1.8, ch.y, ch.r, '#0284c7', 0.10);
              placeRing(ch.x, 2.3, ch.y, ch.r, '#38bdf8', 0.55);
              const keg = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(obeliskGeo, new THREE.MeshBasicMaterial({ color: '#fbbf24' })));
              keg.geometry = obeliskGeo;
              keg.rotation.set(0, 0, 0);
              keg.scale.set(0.85, 0.45, 0.85);
              keg.position.set(ch.x, 9, ch.y);
              keg.material.color.set('#f59e0b');
            }
            fx0 = ch.x; fz0 = ch.y;
          });
        }
        (ex.remnants || []).forEach(rm => {
          if (rm.detonated) return;
          placeRing(rm.x, 2.4, rm.y, 26, rm.danger?.color || '#38bdf8', 0.88);
          const ob = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(obeliskGeo, new THREE.MeshBasicMaterial({ color: '#38bdf8' })));
          ob.geometry = obeliskGeo;
          ob.rotation.set(0, t * 0.6, 0);
          ob.scale.set(0.95, 1.15, 0.95);
          ob.position.set(rm.x, 22, rm.y);
          ob.material.color.set(rm.danger?.color || '#38bdf8');
        });
        (ex.runicMarkers || []).forEach(rk => {
          if (rk.unearthed) return;
          const sk = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#67e8f9' })));
          sk.geometry = crystalGeo;
          sk.rotation.set(0, t * 1.4, 0);
          sk.scale.set(0.75, 1.0, 0.75);
          sk.position.set(rk.x, 18, rk.y);
          sk.material.color.set('#67e8f9');
        });
        (ex.chests || []).forEach(ch => {
          if (ch.opened) return;
          const cMeta = EXPEDITION_CHEST_TIERS[ch.tier] || EXPEDITION_CHEST_TIERS.normal;
          if (ch.unearthed) {
            placeDisc(ch.x, 2.1, ch.y, 24, cMeta.color, 0.38);
            placeRing(ch.x, 2.6, ch.y, 28, cMeta.color, 0.94);
            const cBox = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
            cBox.geometry = unitBoxGeo;
            cBox.rotation.set(0, 0.3, 0);
            cBox.scale.set(20, 14, 15);
            cBox.position.set(ch.x, 8, ch.y);
            cBox.material.color.set(cMeta.color);
            const cBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: cMeta.color, transparent: true, opacity: 0.42, side: THREE.DoubleSide })));
            cBeam.scale.set(0.85, 95, 0.85);
            cBeam.position.set(ch.x, 48, ch.y);
            cBeam.material.color.set(cMeta.color);
          } else {
            const flag = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
            flag.geometry = crystalGeo;
            flag.rotation.set(0, 0, 0);
            flag.scale.set(0.55, 0.95, 0.55);
            flag.position.set(ch.x, 14, ch.y);
            flag.material.color.set(cMeta.color);
          }
        });
      });

      // AFTERLIGHT: Guiding Lantern, Spectral Waypoint Trail, Escort Aura Ring, Floating Noble Coffin & Reliquary
      (runtime.leagues.afterlights || []).forEach(al => {
        if (Math.hypot((al.curX ?? al.x) - p.x, (al.curY ?? al.y) - p.y) > 1350) return;
        const cMeta = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
        if (al.pts && al.pts.length > 1 && al.state !== 'done') {
          for (let k = 0; k < al.pts.length - 1; k++) {
            const p0 = al.pts[k], p1 = al.pts[k + 1];
            placeBeam3D(p0.x, p0.y, p1.x, p1.y, 4, 2.2, '#2dd4bf', al.state === 'escort' ? 0.55 : 0.30);
          }
          const endPt = al.pts[al.pts.length - 1];
          placeRing(endPt.x, 2.2, endPt.y, 26, '#5eead4', 0.65);
        }
        if (al.state === 'dormant') {
          const pulse = 1 + Math.sin(t * 4.2 + al.id) * 0.1;
          placeDisc(al.x, 2.0, al.y, 34 * pulse, '#0f766e', 0.42);
          placeRing(al.x, 2.5, al.y, 38 * pulse, '#2dd4bf', 0.92);
          const lant = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#5eead4' })));
          lant.geometry = crystalGeo;
          lant.rotation.set(0, t * 1.4, 0);
          lant.scale.set(0.95, 1.35, 0.95);
          lant.position.set(al.x, 26, al.y);
          lant.material.color.set('#5eead4');
          const lBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#2dd4bf', transparent: true, opacity: 0.44, side: THREE.DoubleSide })));
          lBeam.scale.set(1.1, 130, 1.1);
          lBeam.position.set(al.x, 65, al.y);
          lBeam.material.color.set('#2dd4bf');
        } else if (al.state === 'escort' || al.state === 'finale') {
          const auraCol = al.inAura ? '#2dd4bf' : '#94a3b8';
          placeDisc(al.curX, 1.8, al.curY, al.auraR || 700, auraCol, al.inAura ? 0.06 : 0.025);
          placeRing(al.curX, 2.4, al.curY, al.auraR || 700, auraCol, al.inAura ? 0.68 : 0.36);
          const cof = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
          cof.geometry = unitBoxGeo;
          cof.rotation.set(0, t * 0.4, 0);
          cof.scale.set(22, 12, 34);
          cof.position.set(al.curX, 20 + Math.sin(t * 3.5) * 3, al.curY);
          cof.material.color.set(cMeta.color);
          const lBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: cMeta.color, transparent: true, opacity: 0.34, side: THREE.DoubleSide })));
          lBeam.scale.set(0.9, 105, 0.9);
          lBeam.position.set(al.curX, 52, al.curY);
          lBeam.material.color.set(cMeta.color);
        }
        if (al.reliquary && !al.reliquary.opened) {
          const rx = al.reliquary.x, ry = al.reliquary.y;
          placeDisc(rx, 2.1, ry, 28, cMeta.color, 0.40);
          placeRing(rx, 2.6, ry, 32, cMeta.color, 0.94);
          const rel = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: cMeta.color })));
          rel.geometry = unitBoxGeo;
          rel.rotation.set(0, 0.35, 0);
          rel.scale.set(22, 16, 16);
          rel.position.set(rx, 9, ry);
          rel.material.color.set(cMeta.color);
          const rBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: cMeta.color, transparent: true, opacity: 0.48, side: THREE.DoubleSide })));
          rBeam.scale.set(0.95, 115, 0.95);
          rBeam.position.set(rx, 58, ry);
          rBeam.material.color.set(cMeta.color);
        }
      });

      // OUTLAW: Carjack Convoy Route, Wagon Beacon & Bounty Chests
      const mist=runtime.leagues.delirium;
      if (mist && (mist.state==='dormant' || mist.mode==='arena')) {
        placeRing(mist.x,2.4,mist.y,44+Math.sin(t*3)*4,'#e2e8f0',0.95);
        placeDisc(mist.x,2,mist.y,40,'#c084fc',0.4);
      }
      (runtime.leagues.outlaws || []).forEach(cv => {
        if (Math.hypot((cv.curX ?? cv.x) - p.x, (cv.curY ?? cv.y) - p.y) > 1350) return;
        if (cv.pts && cv.pts.length > 1 && cv.state !== 'done') {
          for (let k = 0; k < cv.pts.length - 1; k++) {
            const p0 = cv.pts[k], p1 = cv.pts[k + 1];
            placeBeam3D(p0.x, p0.y, p1.x, p1.y, 4, 2.2, '#fbbf24', cv.state === 'escort' ? 0.58 : 0.32);
          }
        }
        if (cv.state === 'dormant' || cv.state === 'escort' || cv.state === 'finale') {
          const cx = cv.state === 'dormant' ? cv.x : cv.curX;
          const cy = cv.state === 'dormant' ? cv.y : cv.curY;
          const col = cv.state === 'dormant' ? '#fbbf24' : '#f59e0b';
          if (cv.state === 'escort' || cv.state === 'finale') {
            const holding = cv.state === 'escort' && cv.inZone === false;
            const surging = cv.state === 'escort' && !holding && !!cv.overdriveMode;
            const zCol = holding ? '#94a3b8' : (surging ? '#fb923c' : '#fbbf24');
            placeDisc(cx, 1.75, cy, cv.auraR || 720, zCol, holding ? 0.02 : (surging ? 0.06 : 0.045));
            placeRing(cx, 2.35, cy, cv.auraR || 720, zCol, holding ? 0.34 : (surging ? 0.78 : 0.62));
          }
          placeDisc(cx, 2.1, cy, 34, '#78350f', 0.42);
          placeRing(cx, 2.6, cy, 38, col, 0.92);
          const wag = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: col })));
          wag.geometry = unitBoxGeo;
          wag.rotation.set(0, cv.state === 'dormant' ? t * 0.6 : -(cv.heading || 0), 0);
          wag.scale.set(28, 16, 18);
          wag.position.set(cx, 12, cy);
          wag.material.color.set(col);
          const lBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42, side: THREE.DoubleSide })));
          lBeam.scale.set(1.0, 125, 1.0);
          lBeam.position.set(cx, 62, cy);
          lBeam.material.color.set(col);
        }
        (cv.chests || []).forEach(ch => {
          if (ch.opened) return;
          const cm = OUTLAW_CHEST_TYPES[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
          placeDisc(ch.x, 2.1, ch.y, 26, cm.color, 0.38);
          placeRing(ch.x, 2.6, ch.y, 30, cm.color, 0.92);
          const bMesh = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: cm.color })));
          bMesh.geometry = unitBoxGeo;
          bMesh.rotation.set(0, 0.3, 0);
          bMesh.scale.set(20, 15, 15);
          bMesh.position.set(ch.x, 8.5, ch.y);
          bMesh.material.color.set(cm.color);
        });
      });
    }

    for (const { x, y, kind } of runtime.leagues.overrealm || []) {
      if (Math.hypot(x - p.x, y - p.y) > cullR + 150) continue;
      const { color } = OVERREALM_MARKERS[kind];
      const pulse = Math.sin(t * 3);
      const clock = kind === 'clock';
      placeDisc(x, 2, y, clock ? 24 : 46, '#4338ca', 0.45);
      placeRing(x, 3, y, (clock ? 25 : 48) + pulse * 4, color, 0.85);
      if (clock) {
        const face = placeRing(x, 32, y, 18, color, 1);
        face.rotation.set(0, 0, 0);
        const hand = placeDisc(x, 32, y, 14, color, 0.9);
        hand.scale.x = 2;
        hand.rotation.set(0, 0, t * 2);
      } else {
        const slab = (offset, elevation, width, height, tint) => {
          const mesh = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial()));
          mesh.geometry = unitBoxGeo;
          mesh.rotation.set(0, 0, 0);
          mesh.position.set(x + offset, elevation, y);
          mesh.scale.set(width, height, 7);
          mesh.material.color.set(tint);
        };
        slab(0, 40, 48, 80, '#312e81');
        slab(-27, 40, 6, 80, color);
        slab(27, 40, 6, 80, color);
        slab(0, 80, 68, 6, color);
        const iris = placeRing(x, 42, y + 5, 14 + pulse * 3, color, 1);
        iris.rotation.set(0, 0, 0);
        iris.scale.y *= 1.65;
      }
    }

    if (runtime.inOutlawVault && runtime.outlawVaultState) {
      [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
        if (Math.hypot(pt.x - p.x, pt.y - p.y) > cullR + 150) return;
        const pulse = 1 + Math.sin(t * 4.8) * 0.12;
        placeDisc(pt.x, 2.2, pt.y, 42 * pulse, '#b45309', 0.48);
        placeRing(pt.x, 2.8, pt.y, 46 * pulse, '#fbbf24', 0.96);
        const crM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#fbbf24' })));
        crM.geometry = crystalGeo;
        crM.rotation.set(0, -t * 2.2, 0);
        crM.scale.set(1.2, 2.0, 1.2);
        crM.position.set(pt.x, 30 + Math.sin(t * 3.5) * 4, pt.y);
        crM.material.color.set('#fde047');
        const pBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.52, side: THREE.DoubleSide })));
        pBeam.scale.set(1.4, 175, 1.4);
        pBeam.position.set(pt.x, 87, pt.y);
        pBeam.material.color.set('#fbbf24');
      });
    }

    // Abyssal Depths / Boss Realm Return Portals
    if (runtime.inAbyssDepths && runtime.depthsState) {
      [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
        if (Math.hypot(pt.x - p.x, pt.y - p.y) > cullR + 150) return;
        const pulse = 1 + Math.sin(t * 4.8) * 0.12;
        placeDisc(pt.x, 2.2, pt.y, 42 * pulse, '#0284c7', 0.48);
        placeRing(pt.x, 2.8, pt.y, 46 * pulse, '#38bdf8', 0.96);
        const crM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: '#38bdf8' })));
        crM.geometry = crystalGeo;
        crM.rotation.set(0, -t * 2.2, 0);
        crM.scale.set(1.2, 2.0, 1.2);
        crM.position.set(pt.x, 30 + Math.sin(t * 3.5) * 4, pt.y);
        crM.material.color.set('#7dd3fc');
        const pBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.52, side: THREE.DoubleSide })));
        pBeam.scale.set(1.4, 175, 1.4);
        pBeam.position.set(pt.x, 87, pt.y);
        pBeam.material.color.set('#38bdf8');
      });
    } else if (runtime.bossRealm) {
      const rCol = runtime.bossRealm.color || '#c084fc';
      const ar = runtime.bossRealm.bossArena;
      if (ar && Math.hypot(ar.x - p.x, ar.y - p.y) < cullR + ar.radiusPx) {
        placeDisc(ar.x, 1.2, ar.y, ar.radiusPx - 24, rCol, 0.08);
        placeRing(ar.x, 1.8, ar.y, ar.radiusPx - 24, rCol, 0.72);
        placeRing(ar.x, 2.0, ar.y, ar.radiusPx - 58, rCol, 0.36);
        placeRing(ar.x, 2.1, ar.y, 220, rCol, 0.42);
      }
      [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
        if (Math.hypot(pt.x - p.x, pt.y - p.y) > cullR + 150) return;
        const pulse = 1 + Math.sin(t * 4.8) * 0.12;
        placeDisc(pt.x, 2.2, pt.y, 42 * pulse, rCol, 0.42);
        placeRing(pt.x, 2.8, pt.y, 46 * pulse, rCol, 0.96);
        const crM = this._ensurePoolMesh(this.leagueObjMeshes, lCursor++, () => new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: rCol })));
        crM.geometry = crystalGeo;
        crM.rotation.set(0, -t * 2.2, 0);
        crM.scale.set(1.2, 2.0, 1.2);
        crM.position.set(pt.x, 30 + Math.sin(t * 3.5) * 4, pt.y);
        crM.material.color.set(rCol);
        const pBeam = this._ensurePoolMesh(this.beamMeshes, bCursor++, () => new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: rCol, transparent: true, opacity: 0.52, side: THREE.DoubleSide })));
        pBeam.scale.set(1.4, 175, 1.4);
        pBeam.position.set(pt.x, 87, pt.y);
        pBeam.material.color.set(rCol);
      });
    }

    // 3) Upgraded 3D Skill Effects (Beams, Blazing Flame Walls, Boss Telegraphs & Filled Shockwaves)
    const batches = this.effectBatches ??= {
      beams: effectBatch(this.dynGroup,unitBoxGeo,{}),
      discs: effectBatch(this.dynGroup,discGeo,{side:THREE.DoubleSide,depthWrite:false}),
      rings: effectBatch(this.dynGroup,ringGeo,{side:THREE.DoubleSide})
    };
    batches.beams.begin();
    batches.discs.begin();
    batches.rings.begin();
    runtime.effects.forEach(ef => {
      const a = Math.max(0.05, ef.life / ef.maxLife);
      if (ef.type === 'beam') {
        const col = ef.color || '#fde047';
        const dx = ef.x2 - ef.x1, dz = ef.y2 - ef.y1;
        const x = ef.x1 + dx/2, z = ef.y1 + dz/2;
        const len = Math.max(4, Math.hypot(dx,dz)), angle = Math.atan2(dx,dz);
        const outer = Math.max(2.5,8*a), inner = Math.max(1.2,3.2*a);
        batches.beams.add(x,22,z,0,angle,outer,outer*0.7,len,col,a*0.88);
        batches.beams.add(x,22,z,0,angle,inner,inner*0.7,len,'#ffffff',a*0.95);
      } else if (ef.type === 'wall') {
        const wLen = Math.max(40, ef.len || 160);
        const wH = 34 + Math.sin(t * 14) * 5;
        const wm = this._ensurePoolMesh(this.wallVfxMeshes, wCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.65 })));
        wm.position.set(ef.x, wH / 2 + 2, ef.y);
        wm.rotation.set(0, -(ef.ang || 0), 0);
        wm.scale.set(wLen, wH, 16);
        wm.material.color.set('#f97316');
        wm.material.opacity = Math.min(0.75, a * 0.85);
        const wCore = this._ensurePoolMesh(this.wallVfxMeshes, wCursor++, () => new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.78 })));
        wCore.position.set(ef.x, 8, ef.y);
        wCore.rotation.set(0, -(ef.ang || 0), 0);
        wCore.scale.set(wLen, 12, 6);
        wCore.material.color.set('#fde047');
        wCore.material.opacity = Math.min(0.85, a * 0.9);
      } else if (ef.type === 'telegraph') {
        const rad = Math.max(12, ef.r || 80);
        const col = ef.color || '#dc2626';
        placeDisc(ef.x, 2.2, ef.y, rad, col, 0.26);
        placeRing(ef.x, 3.0, ef.y, rad, col, 0.90);
        placeRing(ef.x, 3.6, ef.y, Math.max(4, rad * (1 - a)), '#f59e0b', 0.95);
      } else if (ef.type === 'lunge_line') {
        const x2 = ef.x2 ?? ef.x, y2 = ef.y2 ?? ef.y;
        const col = ef.color || '#b45309';
        placeBeam3D(ef.x, ef.y, x2, y2, 2.4, Math.max(12, (ef.r || 18) * 0.9), col, 0.26 + (1 - a) * 0.25);
        placeBeam3D(ef.x, ef.y, x2, y2, 2.9, 3.2, '#f59e0b', 0.78);
        placeRing(x2, 2.8, y2, ef.r || 22, '#d97706', 0.72);
      } else if (ef.type === 'toxic_pod') {
        const rad = Math.max(16, ef.r || 85);
        placeDisc(ef.x, 2.0, ef.y, rad, '#22c55e', Math.min(0.42, a * 0.45));
        placeRing(ef.x, 2.8, ef.y, rad * (0.85 + Math.sin(t * 7) * 0.1), '#4ade80', Math.min(0.9, a));
        placeRing(ef.x, 3.6, ef.y, rad * 0.55, '#a855f7', Math.min(0.85, a));
      } else if (ef.type === 'god_hammer') {
        const rad = Math.max(18, ef.r || 180);
        placeDisc(ef.x, 2.2, ef.y, rad, '#f59e0b', 0.24);
        placeRing(ef.x, 3.0, ef.y, rad, '#fbbf24', 0.94);
        placeRing(ef.x, 4.0, ef.y, Math.max(8, rad * a), '#fef08a', 0.95);
      } else if (ef.type === 'consecrated') {
        const rad = Math.max(24, ef.r || 175);
        placeDisc(ef.x, 1.8, ef.y, rad, '#f59e0b', Math.min(0.26, a * 0.34));
        placeRing(ef.x, 2.4, ef.y, rad, '#fcd34d', Math.min(0.88, a * 1.1));
        placeRing(ef.x, 3.0, ef.y, rad * 0.62, '#fef08a', Math.min(0.65, a * 0.9));
      } else if (ef.type === 'tornado_vortex') {
        const rad = Math.max(12, ef.r || 42);
        placeRing(ef.x, 4.0, ef.y, rad * (1.2 - a * 0.4), '#e2e8f0', a * 0.9);
        placeRing(ef.x, 5.2, ef.y, rad * 0.65, '#f8fafc', a * 0.85);
      } else if (ef.type === 'siphon') {
        const rad = Math.max(16, (ef.r || 200) * (1.05 - a * 0.72));
        placeDisc(ef.x ?? p.x, 2.4, ef.y ?? p.y, rad, '#0284c7', a * 0.28);
        placeRing(ef.x ?? p.x, 5.2, ef.y ?? p.y, rad, '#38bdf8', a * 0.96);
        placeRing(ef.x ?? p.x, 6.2, ef.y ?? p.y, rad * 0.72, '#e0f2fe', a * 0.85);
      } else {
        const rad = Math.max(8, (ef.r || 45) * (1.14 - a * 0.32));
        const col = ef.color || '#38bdf8';
        if (ef.type === 'nova') {
          batches.discs.add(ef.x ?? p.x,2.8,ef.y ?? p.y,-Math.PI/2,0,rad,rad,1,col,a*0.34);
          batches.rings.add(ef.x ?? p.x,5.5,ef.y ?? p.y,-Math.PI/2,0,rad,rad,1,col,a*0.92);
        } else {
          placeDisc(ef.x ?? p.x, 2.8, ef.y ?? p.y, rad, col, a * 0.34);
          placeRing(ef.x ?? p.x, 5.5, ef.y ?? p.y, rad, col, a * 0.92);
        }
      }
    });
    batches.beams.finish();
    batches.discs.finish();
    batches.rings.finish();

    if (Array.isArray(runtime.consecratedZones)) {
      runtime.consecratedZones.forEach(cz => {
        if (Math.hypot(cz.x - p.x, cz.y - p.y) > cullR) return;
        const a = Math.max(0.15, Math.min(1, cz.t / Math.max(0.1, cz.maxT || 4.0)));
        placeDisc(cz.x, 1.8, cz.y, cz.r, '#facc15', Math.min(0.28, a * 0.34));
        placeRing(cz.x, 2.5, cz.y, cz.r, '#fef08a', Math.min(0.92, a * 1.1));
      });
    }

    if (runtime.mode === 'map' && Array.isArray(runtime.shrines)) {
      runtime.shrines.forEach(sh => {
        if (sh.claimed || Math.hypot(sh.x - p.x, sh.y - p.y) > cullR + SHRINE_AURA_RADIUS) return;
        const col = SHRINES[sh.shrineId]?.color || '#38bdf8';
        placeDisc(sh.x, 1.6, sh.y, SHRINE_AURA_RADIUS, col, 0.08 + Math.sin(t * 4) * 0.02);
        placeRing(sh.x, 2.4, sh.y, SHRINE_AURA_RADIUS, col, 0.72);
      });
    }

    if (heroStats.prideRadius) {
      const prRad = heroStats.prideRadius;
      placeDisc(p.x, 1.7, p.y, prRad, '#dc2626', 0.12 + Math.sin(t * 7) * 0.04);
      placeRing(p.x, 3.0, p.y, prRad, '#dc2626', 0.85);
      placeRing(p.x, 3.6, p.y, prRad * 0.92, '#facc15', 0.55);
    }

    if (p.rfActive) {
      const rfRad = 195 * (1 + (heroStats.aoe || 0) / 100);
      placeDisc(p.x, 1.9, p.y, rfRad, '#ea580c', 0.18 + Math.sin(t * 9) * 0.05);
      placeRing(p.x, 3.2, p.y, rfRad, '#fb923c', 0.92);
      placeRing(p.x, 3.8, p.y, rfRad * 0.82, '#fde047', 0.65);
    }

    // 4) 3D Flying Sparks (runtime.particles)
    const maxPts = Math.min(90, runtime.particles.length);
    for (let i = 0; i < maxPts; i++) {
      const pt = runtime.particles[i];
      if (!pt || Math.hypot(pt.x - p.x, pt.y - p.y) > cullR) continue;
      const a = Math.max(0.1, pt.life / (pt.maxLife || 0.35));
      const m = this._ensurePoolMesh(this.particleMeshes, ptCursor++, () => new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#fb923c' })));
      m.position.set(pt.x, 12 + (1 - a) * 22, pt.y);
      const sc = Math.max(0.35, ((pt.sz || 4) / 3.5) * a);
      m.scale.set(sc, sc, sc);
      m.rotation.set(t * 6 + i, t * 4, 0);
      m.material.color.set(pt.color || '#fb923c');
    }

    // Dynamic lights pool from first 6 player projectiles
    this.vfxLights.forEach((vl, idx) => {
      const pr = runtime.projectiles[idx];
      if (pr) { vl.intensity = 1.4; vl.position.set(pr.x, 24, pr.y); vl.color.set(pr.color || '#fb923c'); }
      else vl.intensity = 0;
    });

    this.renderer.render(this.scene, this.cam);
  }
};

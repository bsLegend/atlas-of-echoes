import { attackCycle } from './attackCycle';
import { destinyCourt } from './destinyCourt';
import { arcanaScene } from './arcanaScene';
import { hiddenTarot } from '../engine/leagues/arcana';
import { effectBatch, modelInstances } from './instances';
import { arrowGeometry, arrowMaterial, boundaryGeometry, boundaryStyle, bowShot, moteMaterial, pulseGeometry, shieldMaterial, twisterColor, twisterEchoes } from './combatArt';
import { center } from '../data/hideout';
import { createBladeVortex } from './bladeVortex';
import { fuseStacks } from '../engine/activeSkills';
import { wispOffset } from '../engine/sacredWisps';
import { createPinnacleArena } from './pinnacleArena';
import { createCrucible, showAltar } from './crucible';
import { weather } from './astral/campaign';
import { surroundings } from '../data/surroundings';
import { syncBrandsTotems, warmEruptions } from './brandsTotems';
import { eventColor } from './eventArt';
import { createEventModel } from './eventModels';
import { poseAfterlight } from './leagueSpirits';
import { animateOverrealm } from './leaguePortals';
import { leagueTime } from './leagueGeometry';
import { leagueViewport } from './leagueEffects';
import { buildLeagueModel, modelSizes, type LeagueModel } from './leagueModels';
import { animateClock } from './leagueRelics';
import { poseTruck } from './leagueConvoy';
import { buildFissure, updateFissure } from './abyssFissure';
import { buildStation, stationColors, stationStep } from './sanctuary';
import { idleView, wakeLight } from '../ui/idleCam';
import { actorStage, newActor } from './astral/actors';
import { Chip, Fire, Glow, Orb, Smoke, Spark, Star, Trail, effects, element, glow } from './astral/fx';
import { cloudTexture } from './astral/ground';
import { court, type Court } from './astral/court';
import { moodOf } from './astral/moods';
import { awakeningDarkness, awakeningShake } from '../engine/leagues/deepEchoes';
import { gazeView } from '../engine/leagues/pinnacleBoss';
import { postPipeline, skylight } from './astral/pipeline';
import { governor, graphics } from './astral/quality';
import { heroModel, heroNames, loadSculpture, mobNames, propNames } from './astral/sculptures';
import { fieldSpan, initShared, rgb, shared } from './astral/shared';
import { buildWorld, disposeWorld } from './astral/world';



import { CURRENCIES } from '../data/currencies';

import { ABYSS_CHEST_TYPES, AFTERLIGHT_COFFIN_TYPES, EXPEDITION_CHEST_TIERS, OUTLAW_CHEST_TYPES, OVERREALM_MARKERS } from '../data/leagues';

import { SHRINES, SHRINE_AURA_RADIUS } from '../data/mapEvents';

import { PACTSPIRITS } from '../data/pactspirits';

import { AURAS } from '../data/skills';

import { uniqueDropStyle } from './uniqueStyle';

import { passesLootFilter } from '../engine/loot';

import { landscapeId, landscapes } from './terrain';
import { gatePool } from './waygate';

import { dropTier, LOOT_TIERS } from '../data/lootTiers';

import { renderStats } from './renderStats';

import { runtime, state } from '../state/store';



const GOLD: [number, number, number] = [1, .74, .26];

// Status light, kept dim enough that the sculpt stays readable underneath.
function enemyGlow(e, actor) {
  let color = '', power = 0;
  if (e.hitFlash > 0) { color = '#ffffff'; power = .75; }
  else if (e.aiState === 'lunge_windup') { color = '#d97706'; power = .5; }
  else if (e.mods?.some(m=>m.id==='consecrator')) { color = '#fef08a'; power = .12; }
  else if (e.magmaBarrierActive) { color = '#ea580c'; power = .3; }
  else if (e.inStasis) { color = e.brokenOut ? '#fbbf24' : '#9333ea'; power = e.brokenOut ? .4 : .3; }
  else if (e.ashBurn > 0) { color = '#ea580c'; power = .28; }
  else if (e.ailments?.isIgnited) { color = '#f97316'; power = .24; }
  else if (e.ailments?.chillEffect > 0) { color = '#38bdf8'; power = .2; }
  else if (e.ailments?.shockEffect > 0) { color = '#fde047'; power = .18; }
  else if (e.shrineBuffId && SHRINES[e.shrineBuffId]) { color = SHRINES[e.shrineBuffId].color; power = .16; }
  if (!color) { actor.glow[0] = actor.glow[1] = actor.glow[2] = 0; return; }
  const c = rgb(color);
  for (let i = 0; i < 3; i++) actor.glow[i] = c[i] * power;
}

const instancedProps = ['hoard','charge','remnant','runic','cache','digSite','vault'] as const;
const slashColors = {
  shadow: '#b98cff', templar: '#ffd87a', juggernaut: '#ff7a3c', chieftain: '#ff8a3c', warden: '#a8f0c0', assassin: '#8dff5a', trickster: '#6ff0ff',
  slayer: '#ff6a5c', champion: '#ff8a7a', inquisitor: '#ffb04a', guardian: '#ffe08a', occultist: '#c07aff', elementalist: '#8fc8ff', necromancer: '#6affb4'
};

export const Engine3D = {
  actors: null as ReturnType<typeof actorStage>,
  fx: null as ReturnType<typeof effects>,
  post: null as ReturnType<typeof postPipeline>,
  quality: null as ReturnType<typeof governor>,
  destiny: null as ReturnType<typeof destinyCourt>,
  world: null as ReturnType<typeof buildWorld>,
  air: null,
  hero: null,
  frustum: null,
  shown: new WeakSet<object>(),
  lastDraw: 0,
  frameAt: undefined as number | undefined,
  _projView: null,
  _sphere: null,
  detailZoom: 1,
  propsReady: false,
  effectBatches: null,
  active: false,
  scene: null,
  cam: null,
  renderer: null,
  worldGroup: null,
  dynGroup: null,
  heroRig: null,
  heroPets: [],
  chargeOrbs: [],
  shots: null,
  winterOrbMesh: null,
  bladeVortex: null,
  mood: null,
  dirLight: null,
  playerLight: null,
  enemyPool: new Map(),
  visibleEnemies: [] as typeof runtime.enemies,
  models: null,
  gates: null,
  leagueModels: new Map(),
  fissures: [],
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

  _clearGroup(g) {
    if (!g) return;
    const released=new Set();
    while (g.children.length) {
      const ch = g.children[g.children.length - 1];
      g.remove(ch);
      if (ch.isInstancedMesh) ch.dispose();
      if (released.has(ch.material)) continue;
      if (ch.isMesh && !ch.material?._shared) {
        released.add(ch.material);
        ch.geometry.dispose();
        ch.material.map?.dispose();
      }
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
      // The pipeline renders off screen, so the canvas itself needs no smoothing.
      this.renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: 'high-performance' });
      this.renderer.setSize(cw, ch, false);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.NoToneMapping;
      initShared();
      shared.uNoise.value = cloudTexture(this.renderer);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x010103);
      this.cam = new THREE.PerspectiveCamera(34, cw / Math.max(1, ch), 20, 4400);
      this.frustum = new THREE.Frustum();
      this.air = { fog: new THREE.Color(), mist: new THREE.Color(), shade: new THREE.Color(), mistAmount: 0, far: 900, fade: .9, vignette: .45, sea: 0, light: 1 };

      this.hemi = new THREE.HemisphereLight();
      this.scene.add(this.hemi);

      this.dirLight = new THREE.DirectionalLight();
      this.dirLight.castShadow = true;
      Object.assign(this.dirLight.shadow, { bias: -.0004, normalBias: 1.1, radius: 3 });
      this.dirLight.shadow.camera.near = 50;
      this.dirLight.shadow.camera.far = 2600;
      this.scene.add(this.dirLight, this.dirLight.target);

      this.playerLight = new THREE.PointLight(0xffd08a, 1232, 440, 1.5);
      this.scene.add(this.playerLight);

      this.worldGroup = new THREE.Group();
      this.dynGroup = new THREE.Group();
      this.scene.add(this.worldGroup);
      this.scene.add(this.dynGroup);
      this.gates = gatePool(this.dynGroup);
      this.post = postPipeline(this.renderer);
      this._setMood('hideout');
      let shadowSize = -1;
      this.quality = governor(tier => {
        this.post.setTier(tier);
        this.detailZoom = 0;
        if (tier.shadow === shadowSize) return;
        shadowSize = tier.shadow;
        this.dirLight.castShadow = tier.shadow > 0;
        if (tier.shadow) this.dirLight.shadow.mapSize.set(tier.shadow, tier.shadow);
        this.dirLight.shadow.map?.dispose();
        this.dirLight.shadow.map = null;
      });
      this.actors = actorStage(this.dynGroup);
      this.fx = effects(this.dynGroup, this.renderer);
      this.hero = { ...newActor(), walk: 0, cycle: attackCycle(), spin: 0, turn: 0, x: 0, y: 0 };
      this._buildHeroRig();
      this.active = true;
      this._loadSculptures();
      return true;
    } catch (err) {
      this.active = false;
      return false;
    }
  },

  /** Hero first, then scenery and monsters while the player is in the hideout. */
  async _loadSculptures() {
    await loadSculpture(heroModel(state));
    await Promise.all(propNames.map(loadSculpture));
    this.propsReady = true;
    if (runtime.mode === 'map') this.rebuildLevel();
    for (const name of mobNames) {
      await loadSculpture(name);
      this.actors.family(name);
      // Yield between figures so decoding never holds up a frame for long.
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    for (const name of heroNames) await loadSculpture(name);
  },

  /** Draws every hidden model once, off screen, so nothing compiles or uploads mid-fight. */
  _prewarm() {
    const hidden = [], culled = [];
    this.actors.warm(mobNames);
    this._batches();
    for (const batch of [...Object.values(this.effectBatches), ...Object.values(this.shots)] as ReturnType<typeof effectBatch>[]) {
      batch.add(0, -900, 0, 0, 0, .001, .001, .001, '#ffffff', 0);
      batch.finish();
    }
    // Repeated encounter props switch to instancing once two are in view.
    for (const id of instancedProps) {
      const pool = this.leagueModels.get(id);
      if (pool) { pool.models[0].visible = true; this.models.submit([pool.models[0], pool.models[0]], 2, true); }
    }
    warmEruptions(this.dynGroup, this.models);
    this.models.finish();
    this.gates.show({ x: 0, y: -900 }, '#269dff', 0);
    this.dynGroup.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    for (const group of [this.dynGroup, this.worldGroup]) group.traverse(o => { if ((o.isMesh || o.isPoints) && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    this.post.prewarm(this.scene, this.cam);
    for (const o of hidden) o.visible = false;
    this.gates.reset();
    for (const o of culled) o.frustumCulled = true;
  },

  _batches() {
    this.models ??= modelInstances(this.dynGroup,this.frustum);
    this.effectBatches ??= {
      toads: effectBatch(this.dynGroup,new THREE.SphereGeometry(6.5,10,8),{}),
      beams: effectBatch(this.dynGroup,new THREE.BoxGeometry(1,1,1),{}),
      rings: effectBatch(this.dynGroup,this._geo('fx_ring',boundaryGeometry),boundaryStyle,null,7)
    };
    this.shots ??= {
      waves: effectBatch(this.dynGroup,pulseGeometry(),{side:THREE.DoubleSide,depthWrite:false,toneMapped:false}),
      arrows: effectBatch(this.dynGroup,arrowGeometry(),{},arrowMaterial),
      shards: effectBatch(this.dynGroup,new THREE.OctahedronGeometry(1),{toneMapped:false})
    };
  },

  court: null as Court | null,

  resize() {
    if (!this.active || !this.renderer || !this.cam) return;
    const cw = window.innerWidth || 1280, ch = window.innerHeight || 720;
    this.cam.aspect = cw / Math.max(1, ch);
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(cw, ch, false);
  },

  _buildHeroRig() {
    const g = new THREE.Group();

    const ring = this._geo('fx_ring', boundaryGeometry);
    const auraRing = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ ...boundaryStyle, opacity:0.72 }));
    auraRing.scale.set(29,29,1);
    auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 1.5; g.add(auraRing);

    const esDome = new THREE.Mesh(this._geo('hero_es_dome', () => new THREE.SphereGeometry(31,48,32)), shieldMaterial());
    esDome.visible = false; g.add(esDome);

    const quad = this._geo('mote', () => new THREE.PlaneGeometry(1,1));
    this.heroRig = { root: g, auraRing, esDome };
    this.dynGroup.add(g);

    if (!this.heroPets.length) {
      for (let i = 0; i < 6; i++) {
        const petGrp = new THREE.Group();
        const orb = new THREE.Mesh(quad,moteMaterial());
        orb.scale.setScalar(28);
        const halo = new THREE.Mesh(this._geo('pet_gold',()=>new THREE.TorusGeometry(8.7,.55,6,40,4.9)),
          this._mat('pet_gold',()=>new THREE.MeshBasicMaterial({color:'#ffdf99',toneMapped:false})));
        halo.rotation.x = .85;
        petGrp.add(orb,halo);
        petGrp.visible = false;
        this.dynGroup.add(petGrp);
        this.heroPets.push({ grp: petGrp, orb });
      }
    }
    if (!this.chargeOrbs.length) {
      for (let i = 0; i < 18; i++) {
        const orb = new THREE.Mesh(quad,moteMaterial());
        orb.scale.setScalar(16);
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
        new THREE.TorusGeometry(11.5, .6, 6, 48, 5.2),
        new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.85 })
      );
      halo.rotation.x = 1;
      crystal.scale.y = 1.55;
      const frost = new THREE.Mesh(quad,moteMaterial());
      frost.material.uniforms.tint.value.set('#7dd3fc');
      frost.scale.setScalar(35);
      wGrp.add(crystal,halo,frost);
      wGrp.visible = false;
      this.dynGroup.add(wGrp);
      this.winterOrbMesh = wGrp;
    }
  },

  /** Points every light and tint of the scene at the light source of a place. */
  _setMood(place: string) {
    const mood = this.mood = moodOf(place), { air, hemi, dirLight } = this;
    this.scene.environment = skylight(this.renderer, mood);
    dirLight.color.set(mood.key);
    dirLight.intensity = mood.power;
    hemi.color.set(mood.sky);
    hemi.groundColor.set(mood.bounce);
    hemi.intensity = mood.fill;
    this.playerLight.intensity = 1232 * mood.lamp;
    const rim = shared.uRim.value.set(mood.key).lerp(new THREE.Color(mood.sky), .4);
    rim.multiplyScalar(.85 / Math.max(rim.r, rim.g, rim.b));
    air.fog.set(mood.fog);
    air.mist.set(mood.mist);
    air.shade.set(mood.shade);
    air.mistAmount = mood.haze;
  },

  rebuildLevel() {
    if (!this.active) return;
    this.enemyPool.forEach(obj => {
      this.dynGroup.remove(obj.grp);
      obj.mat.dispose();
    });
    this.enemyPool.clear();
    this.destiny?.dispose();
    this.destiny = null;
    disposeWorld(this.world, this.worldGroup);
    this.world = null;
    this.visibleEnemies.length = 0;
    this._clearGroup(this.worldGroup);
    this.actors.reset();
    this.fx.reset();
    this.propObjs = [];
    this.shrineObjs = [];
    this.strongboxObjs = [];

    // Build the dense geometry at map load so approaching an encounter doesn't
    // interrupt a combat frame. Only prepare the models this level can display.
    const leagues = runtime.leagues;
    if (runtime.mode === 'map' && leagues) {
      if (runtime.campaign?.gatekeeper) this.crucible ??= createCrucible(this.dynGroup);
      if (runtime.pinnacleBoss) this.pinnacleArena ??= createPinnacleArena(this.dynGroup);
      if (leagues.abysses?.length) {
        this._leaguePool('abyss');
        this._leaguePool('pit');
      }
      if (leagues.arcana) for (const id of ['topHat','cavalier','sunRay','chargeRay',leagues.arcana.arena?'tarot':'tarotNode'] as const) this._leaguePool(id);
      if (leagues.rituals?.length) this._leaguePool('ritual');
      if (runtime.deepEcho?.data.pillars) this._leaguePool('legion');
      if (leagues.legions?.length) for (const id of ['legion','hoard'] as const) this._leaguePool(id);
      if (leagues.expeditions?.length) for (const id of ['expedition','charge','remnant','runic','cache','digSite'] as const) this._leaguePool(id);
      if (leagues.outlaws?.length) for (const id of ['outlaw','vault'] as const) this._leaguePool(id);
      if (leagues.mirage) for (const id of ['mirage','djinn'] as const) this._leaguePool(id);
      if (leagues.abysses?.length && !this.fissures.length) this._ensurePoolMesh(this.fissures, 0, buildFissure);
      if (leagues.overrealm?.some(o => o.kind === 'clock')) this._leaguePool('clock');
      if (leagues.delirium?.mode === 'mirror' || leagues.delirium?.mode === 'arena') this._leaguePool('delirium');
      if (leagues.overrealm?.some(o => o.kind !== 'clock')) this._leaguePool('overrealm');
      if (leagues.breaches?.length) this._leaguePool('breach');
      if (leagues.afterlights?.length) this._leaguePool('afterlight');
    }

    const isHideout = runtime.mode === 'hideout';
    const accent = isHideout ? '#38bdf8' : (runtime.biome?.accent || '#38bdf8');
    const place = landscapeId(), glint = landscapes[place]?.[4] || '#8fb4ff';
    const arena = isHideout ? null : leagues?.arcana?.arena;
    this._setMood(arena ? 'destiny' : place);
    this.scene.background = new THREE.Color(0x010103);
    shared.uRune.value.set(...glow(glint));
    this.air.fade = isHideout || arena ? 0 : .9;
    this.air.sea = isHideout ? 1 : 0;
    this.air.light = 1;
    this.dirLight.shadow.normalBias = isHideout ? 2.2 : 1.1;
    this.dirLight.shadow.bias = isHideout ? -.0006 : -.0004;

    if (isHideout) {
      this.court = court(() => { if (runtime.mode === 'hideout') this._prewarm(); });
      this.worldGroup.add(this.court.group);
    } else if (arena) {
      for (const tier of new Set(arena.chests)) this._leaguePool(('arcanaChest' + tier) as LeagueModel);
      const court = this.destiny = destinyCourt(arena.chests, () => { if (this.destiny === court) this._prewarm(); });
      this.destiny.group.position.set(arena.x,0,arena.y);
      this.worldGroup.add(this.destiny.group);
    } else if (this.propsReady) this.world = buildWorld(this.renderer, this.worldGroup, place);
    this.detailZoom = 0;

    // 3D Props (Map Device, Vendor, Dummy, Chests, Shrines, Braziers)
    runtime.props.forEach(pr => {
      const grp = new THREE.Group();
      grp.position.set(pr.x, 0, pr.y);
      if (isHideout) {
        this.propObjs.push({ pr, grp, ...buildStation(this, grp, pr) });
      } else if (pr.type === 'abyss_chest' || pr.type === 'vault_chest' ||
                 (pr.type === 'realm_chest' && pr.realmId === 'legion')) {
        const id = pr.type === 'abyss_chest' ? 'abyss' : pr.type === 'vault_chest' ? 'vault' : 'hoard';
        const chest = this._leaguePool(id).models[0].clone();
        chest.visible = true;
        chest.position.set(0, 1, 0);
        chest.scale.setScalar(id === 'abyss' ? .48 : .78);
        grp.add(chest);
        this.propObjs.push({ pr, grp, chest, lid: chest.getObjectByName('lid'), glow: chest.children[1] });
      } else if (pr.type === 'brazier') {
        this.propObjs.push({ pr, grp, flame: glow(pr.color || accent) });
      } else if (pr.type === 'shrine') {
        const model = createEventModel('shrine_accel');
        grp.add(model.root);
        this.propObjs.push({ pr, grp, model });
      } else if (pr.type === 'chest') {
        const model = createEventModel('box_armor');
        model.root.scale.setScalar(.62);
        grp.add(model.root);
        this.propObjs.push({ pr, grp, chestModel: model });
      } else if (pr.type === 'reward_chest') return this.addProp(pr);
      this.worldGroup.add(grp);
    });

    if (runtime.mode === 'map') {
      (runtime.shrines || []).forEach(sh => {
        const model = createEventModel(sh.shrineId);
        model.root.position.set(sh.x, 0, sh.y);
        this.worldGroup.add(model.root);
        this.shrineObjs.push({ sh, model });
      });
      (runtime.strongboxes || []).forEach(box => {
        const model = createEventModel(box.boxType,box.rarity);
        model.root.position.set(box.x, 0, box.y);
        this.worldGroup.add(model.root);
        this.strongboxObjs.push({ box, model });
      });
    }
    this.dynGroup.updateMatrixWorld(true);
    this._prewarm();
  },

  /** Adds a prop that appears while the level is running. */
  addProp(pr) {
    const grp = new THREE.Group(), model = createEventModel('box_cartographer');
    grp.position.set(pr.x, 0, pr.y);
    grp.add(model.root);
    this.propObjs.push({ pr, grp, chestModel: model });
    this.worldGroup.add(grp);
  },

  _syncHero(t, stC, dt, pixelScale) {
    const p = runtime.player, hero = this.hero, fx = this.fx;
    this.heroRig.root.position.set(p.x, runtime.mode === 'hideout' ? stationStep(runtime.props, p.x, p.y) : 0, p.y);
    const heroScale3D = (1 + (p.eternityBuffs?.reign || 0) * 0.05) * (stC.shrineMassiveScale || 1);
    const dx = p.x-hero.x, dz = p.y-hero.y, moved = Math.hypot(dx, dz);
    hero.x = p.x; hero.y = p.y;
    const jumped = moved > 120;
    if (jumped && runtime.mode === 'map') for (let i = fx.count(16); i > 0; i--) fx.emit(Spark, p.x, 20, p.y, Math.random()*300-150, Math.random()*160, Math.random()*300-150, 1.3, .5, [.4,.75,1], 1, -200, 2);
    hero.run += ((moved > .02 && !jumped ? 1 : 0) - hero.run) * Math.min(1, dt*12);
    // Walking away from the aim plays the steps backwards.
    const ahead = dx*Math.cos(p.aimAng || 0) + dz*Math.sin(p.aimAng || 0);
    hero.walk += jumped ? 0 : Math.min(.12, moved*.0132) * (ahead < -.3*moved ? -1 : 1);
    const spinning = p.cycloneT > 0;
    hero.spin += ((spinning ? 1 : 0) - hero.spin) * Math.min(1, dt*11);
    if (hero.spin < .02) hero.spin = 0;
    const { cycle } = hero;
    cycle.advance(dt);
    // A whirlwind turns faster with attack speed.
    hero.turn += dt*hero.spin*17*Math.min(1.7, Math.max(.75, .5/(cycle.action?.duration || .5)));
    if (cycle.landed && !spinning) {
      fx.fade(graphics.attacks);
      if (cycle.action.melee) fx.slash(p.x, 26, p.y, p.aimAng || 0, 62*heroScale3D, slashColors[state.ascendancyId] || slashColors[state.classId] || '#ff9a5c', cycle.second ? 1 : -1);
      fx.fade();
    }
    const name = heroModel(state);
    let f = this.actors.family(name);
    if (!f) { loadSculpture(name); f = this.actors.family(state.classId); }
    if (f) {
      const { row } = this.actors;
      hero.idle = row(f, 'idle', t*.4); hero.step = row(f, 'run', hero.walk);
      if (hero.spin) { hero.action = row(f, 'spin', t*2); hero.blend = hero.spin; }
      else { hero.action = row(f, cycle.clip, cycle.phase, false); hero.blend = cycle.weight; }
      hero.aura = 1.1; hero.tint = [.55, .75, 1, 0];
      this.actors.draw(f, hero, p.x, 0, p.y, Math.PI/2 - (p.aimAng || 0) + hero.turn*Math.min(1,hero.spin*1.2), heroScale3D*1.06, pixelScale*52);
    }
    fx.fade(graphics.attacks);
    if (hero.spin > .05) fx.cyclone(p.x, p.y, 58*heroScale3D, hero.turn, '#8fb4ff', dt);
    fx.fade();

    this.heroRig.esDome.visible = p.maxEs > 0 && p.es > 0;
    const shield = this.heroRig.esDome;
    if (shield.visible) {
      shield.position.y = 25*heroScale3D;
      shield.scale.setScalar(heroScale3D);
      shield.material.uniforms.time.value = t;
      shield.material.uniforms.strength.value = .3+.35*p.es/p.maxEs;
    }
    const auras = Array.from(stC.activeAuras || []) as string[];
    if (auras.length && AURAS[auras[0]]) {
      this.heroRig.auraRing.visible = true;
      this.heroRig.auraRing.material.color.set(AURAS[auras[0]].color);
    } else this.heroRig.auraRing.visible = false;

    if (p.bvBlades.length && !this.bladeVortex) {
      this.bladeVortex = createBladeVortex();
      this.dynGroup.add(this.bladeVortex.group);
    }
    this.bladeVortex?.update(p);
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
      if (pet) slot.orb.material.uniforms.tint.value.set(pet.pal.accent);
      const ang = t * 1.45 + (idx / Math.max(1, activePets.length)) * Math.PI * 2;
      slot.grp.position.set(p.x + Math.cos(ang) * 44, 34 + Math.sin(t * 4 + idx) * 4, p.y + Math.sin(ang) * 44);
      slot.grp.rotation.y = t * 2.2;
      if (pet) fx.light(slot.grp.position.x, slot.grp.position.z, 90, glow(pet.pal.accent), .35);
    });

    const cColors = [];
    for (let i = 0; i < (stC.effEnd || 0); i++) cColors.push('#ef4444');
    for (let i = 0; i < (stC.effFrenzy || 0); i++) cColors.push('#22c55e');
    for (let i = 0; i < (stC.effPower || 0); i++) cColors.push('#38bdf8');
    this.chargeOrbs.forEach((orb, idx) => {
      const col = cColors[idx];
      if (!col) { orb.visible = false; return; }
      orb.visible = true;
      orb.material.uniforms.tint.value.set(col);
      const ang = t * 2.6 + (idx / Math.max(1, cColors.length)) * Math.PI * 2;
      orb.position.set(p.x + Math.cos(ang) * 34, 22 + Math.sin(t * 4.5 + idx) * 3.5, p.y + Math.sin(ang) * 34);
      orb.scale.setScalar(16 + Math.sin(t*4+idx));
    });
  },

  _createHoard() {
    const grp = new THREE.Group();
    // Stasis uses enemy hit flashes. Isolate that material from the reward chests.
    const chest = this._leaguePool('hoard').models[0].clone();
    chest.visible = true;
    chest.position.set(0, 2, 0);
    chest.scale.setScalar(modelSizes.hoard / 100);
    const shell = chest.children[0];
    const original = shell.material;
    shell.material = original.clone();
    shell.material.onBeforeCompile = original.onBeforeCompile;
    grp.add(chest);
    this.dynGroup.add(grp);
    return { grp, mat: shell.material };
  },

  _leaguePool(id: LeagueModel) {
    let pool = this.leagueModels.get(id);
    if (!pool) {
      const first = buildLeagueModel(id);
      first.visible = false;
      this.dynGroup.add(first);
      pool = { models: [first], used: 0 };
      this.leagueModels.set(id, pool);
    }
    return pool;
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
    const arena = this.destiny && runtime.leagues?.arcana?.arena;
    const zDist = 1 / z;
    const cullR = Math.max(950, Math.round(980 * zDist));
    const cullRSq = cullR * cullR;
    const started = performance.now();
    const dt = Math.min(.05, Math.max(0, t - this.lastDraw)), interval = started - (this.frameAt ?? started);
    this.lastDraw = t; this.frameAt = started;
    const { fx, actors, quality, frustum } = this;
    quality.refresh();
    const shake = awakeningShake(), lean = gazeView(), being = runtime.pinnacleBoss?.arena;
    const cx = p.x + (shake?.x || 0) + (lean && (being.x - p.x) * .16 * lean), cy = p.y + (shake?.y || 0) + (lean && (being.y - p.y) * .16 * lean);
    const home = runtime.mode === 'hideout', far = home || arena ? 9000 : 4400;
    const steep = home ? graphics.homeCam : arena ? graphics.courtCam : 1;
    const high = 480 + 180 * steep, back = 810 - 250 * steep;
    if (this.cam.far !== far) { this.cam.far = far; this.cam.updateProjectionMatrix(); }
    this.cam.position.set(cx, high * zDist, cy + back * zDist);
    this.cam.lookAt(cx, 12 + 60 * lean, cy - 70 * (1 - steep) * zDist);
    const view = idleView(t), shot = view?.eye ? view : null, fov = shot?.fov || 34;
    if (shot) {
      this.cam.position.set(...shot.eye);
      this.cam.lookAt(...shot.at);
    }
    if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    if (home) this.air.light = view ? view.light : wakeLight(t);
    this.dirLight.intensity = this.mood.power * (1 - .8 * awakeningDarkness());
    this.cam.updateMatrixWorld();
    this._projView ??= new THREE.Matrix4();
    this._projView.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(this._projView);
    const tall = this.renderer.domElement.height * quality.tier.scale;
    const pixelScale = tall / (2 * Math.tan(this.cam.fov * Math.PI / 360) * Math.hypot(660, 560) * zDist);

    shared.uTime.value = t;
    shared.uHero.value.set(p.x, 0, p.y);
    shared.uFieldAt.value.set(shot ? center : p.x, shot ? center : p.y - 60 * zDist, 1 / fieldSpan);
    this.air.far = 900 * zDist;
    this.air.vignette = runtime.mode === 'hideout' ? .3 : .45;
    fx.begin(t, dt, quality.tier.particles);
    actors.begin();
    if (arena) this.destiny.update(t,dt,fx,arena.index+Number(arena.phase==='reward'));

    // Snap the shadow map to its own texels so edges stay still while walking.
    const reach = home ? 1250 : z < .8 ? 1080 : z < 1.2 ? 760 : 520, shadowCam = this.dirLight.shadow.camera;
    if (shadowCam.right !== reach) {
      shadowCam.left = shadowCam.bottom = -reach; shadowCam.right = shadowCam.top = reach;
      shadowCam.updateProjectionMatrix();
    }
    const texel = reach * 2 / (quality.tier.shadow || 1024) * 4, sx = home ? center : Math.round(p.x / texel) * texel, sz = home ? center : Math.round(p.y / texel) * texel;
    const [kx, ky, kz] = this.mood.from;
    this.dirLight.position.set(sx + kx, ky, sz + kz);
    this.dirLight.target.position.set(sx, 0, sz);
    this.dirLight.target.updateMatrixWorld();
    this.playerLight.position.set(p.x + 34, 84, p.y + 52);

    // Scenery detail follows the zoom level.
    const band = z > 1.25 ? 0 : 1;
    if (this.world && this.detailZoom !== band + 1) {
      this.detailZoom = band + 1;
      for (const mesh of this.world.meshes) if (mesh.userData.lods) mesh.geometry = mesh.userData.lods[band];
    }
    if (this.world) {
      for (const mesh of this.world.grass) mesh.count = Math.ceil(mesh.instanceMatrix.count * (z < .75 ? .62 : 1) * quality.tier.plants);
      for (const f of this.world.torches) {
        const dx = f.x - p.x, dz = f.z - p.y;
        if (dx*dx + dz*dz > 1.5*cullRSq) continue;
        const flicker = .86 + .09*Math.sin(t*11 + f.x) + .07*Math.sin(t*17.3 + f.z);
        fx.light(f.x, f.z, f.reach || (f.power === 1 ? 330 : 150), f.color, 2.6*f.power*(f.reach ? 1 : flicker));
        if (f.power === 1) {
          for (let i = 0; i < 3; i++) {
            const k = (t*1.5 + i/3 + f.x*.13) % 1;
            fx.sprite(Fire, f.x + 4*Math.sin(i*2.4 + t*3 + f.z), f.y + 26*k, f.z + 1, 15*(1-k*.7), f.color, Math.min(1, k*5)*(1-k*.6));
          }
          if (Math.random() < dt*2.2) fx.emit(Spark, f.x, f.y+12, f.z, Math.random()*30-15, 50, Math.random()*30-15, .7, 1.2, f.color, 1, 16);
        }
        fx.sprite(Glow, f.x, f.y + 6, f.z, f.power === 1 ? 58 : 30, f.color, .3*(f.reach ? 1 : flicker));
      }
    } else if (runtime.mode === 'hideout') {
      for (const pr of runtime.props) fx.light(pr.x, pr.y, 210, glow(stationColors[pr.type] || pr.color || '#ffc877'), pr.type === 'map_device' ? 1.5 : .9);
      this.court?.update(t, this.cam.position, shot?.start);
      for (const f of this.court?.lights || []) fx.light(f.x, f.z, f.r, f.color, f.power * (.86 + .09*Math.sin(t*11 + f.x) + .07*Math.sin(t*17.3 + f.z)));
    }
    if (Math.random() < dt*12) {
      const c = glow(landscapes[landscapeId()]?.[4] || '#8fb4ff'), k = glow(this.mood.key);
      fx.emit(Glow, p.x + (Math.random()-.5)*1500*zDist, Math.random()*70 + 8, p.y + (Math.random()-.5)*1100*zDist, 8, 5, 4, 3.4, 5, [c[0]*.6+k[0]*.5, c[1]*.6+k[1]*.5, c[2]*.6+k[2]*.5], .6);
    }

    if (runtime.mode === 'map') { const id = landscapeId(); weather(fx, surroundings[id]?.weather, p, dt, zDist, glow(landscapes[id]?.[4] || '#8fb4ff')); }

    const heroStats = renderStats();
    this._syncHero(t, heroStats, dt, pixelScale);
    this._batches();
    const models = this.models;
    syncBrandsTotems(this.dynGroup,t,heroStats,models);

    // Shared batches for boundaries and encounter markers.
    const batches = this.effectBatches, shots = this.shots;
    // The player's own attacks fade with their setting. Everything else stays solid.
    let own = 1;
    const setOwner = (mine) => fx.fade(own = mine ? graphics.attacks : 1);
    const placeDisc = (x,y,z,rad,color,opacity) => fx.zone(x,y,z,rad,color,opacity);
    const placeRing = (x,y,z,rad,color,opacity) =>
      batches.rings.add(x,y,z,-Math.PI/2,0,rad,rad,1,color,opacity*own);
    const placeBeam3D = (x1,z1,x2,z2,y,w,color,opacity) => {
      const dx = x2-x1, dz = z2-z1, len = Math.max(4,Math.hypot(dx,dz));
      batches.beams.add((x1+x2)/2,y,(z1+z2)/2,0,Math.atan2(dx,dz),w,w*.7,len,color,opacity*own);
    };
    const pillar = (x,z,h,width,color,alpha) => {
      const c = glow(color);
      fx.sprite(Trail,x,1,z,width,c,alpha,0,h,0);
      fx.sprite(Glow,x,6,z,width*7,c,alpha*.8);
      fx.light(x,z,120,c,.9*alpha);
    };

    // Update props animations
    this.propObjs.forEach(po => {
      if (po.pr.type === 'dummy') po.grp.rotation.z = po.pr.hitShake > 0 ? Math.sin(t*65)*.08 : 0;
      if (po.spin) po.spin.rotation.y = t * 1.8;
      if (po.spin2) po.spin2.rotation.z = -t * 2.4;
      if (po.model) po.model.update(t,po.pr.used);
      const near = (po.pr.x-p.x)**2 + (po.pr.y-p.y)**2 < cullRSq;
      if (po.chestModel) {
        po.grp.visible = near;
        if (near) po.chestModel.update(t, po.pr.opened ? 'opened' : 'idle');
      }
      if (po.flame && near) {
        for (let i = 0; i < 3; i++) {
          const k = (t*1.5 + i/3) % 1;
          fx.sprite(Fire, po.pr.x + 4*Math.sin(i*2.4+t*3), 30+26*k, po.pr.y+1, 15*(1-k*.7), po.flame, Math.min(1,k*5)*(1-k*.6));
        }
        fx.light(po.pr.x, po.pr.y, 320, po.flame, 2.1);
      }
      if (po.chest) {
        if (po.lid) po.lid.rotation.x = po.pr.opened ? -1.32 : 0;
        else po.grp.scale.y = po.pr.opened ? .55 : 1;
        po.glow.visible = !po.pr.opened;
      }
    });
    this.shrineObjs.forEach(({ sh, model }) => {
      model.root.visible = Math.hypot(sh.x-p.x, sh.y-p.y) < cullR;
      if (model.root.visible) model.update(t,sh.claimed);
    });
    this.strongboxObjs.forEach(({ box, model }) => {
      model.root.visible = Math.hypot(box.x-p.x, box.y-p.y) < cullR;
      if (model.root.visible) model.update(t, box.state, box.rarity);
    });

    // Enemies: the actor stage batches every figure by family and detail level.
    const activeIds = new Set();
    const visible = this.visibleEnemies, sphere = this._sphere ??= new THREE.Sphere();
    visible.length = 0;
    for (let i = 0; i < runtime.enemies.length; i++) {
      const e = runtime.enemies[i];
      if (!e || e.dead || hiddenTarot(e)) continue;
      const ex = e.x - p.x, ey = e.y - p.y;
      if (ex*ex + ey*ey > cullRSq) continue;
      sphere.center.set(e.x, 40, e.y);
      sphere.radius = 60 + e.r*2;
      if (!frustum.intersectsSphere(sphere)) continue;
      visible.push(e);
      const lunging = e.aiState === 'lunge_windup' || e.aiState === 'lunge_dash';
      const facing = Math.atan2((lunging ? e.lungeTargetX : p.x) - e.x, (lunging ? e.lungeTargetY : p.y) - e.y);
      if (e.isLegionHoard) {
        activeIds.add(e.id);
        let rig = this.enemyPool.get(e.id);
        if (!rig) { rig = this._createHoard(); this.enemyPool.set(e.id, rig); }
        rig.grp.position.set(e.x, 0, e.y);
        rig.mat.emissive.set(e.hitFlash > 0 ? '#ffffff' : e.brokenOut ? '#fbbf24' : '#9333ea');
        rig.mat.emissiveIntensity = e.hitFlash > 0 ? .9 : e.brokenOut ? .85 : e.inStasis ? .23 : 0;
        continue;
      }
      // Drawn as a monolith together with the league props.
      if (e.echoPillar) continue;
      actors.mob(e, facing, dt, t, pixelScale, enemyGlow);
      if (e.rogueExile || e.isBoss || e.isLeagueBoss || e.rarity === 'rare' || e.rarity === 'magic') {
        const magic = e.rarity === 'magic' && !e.isBoss && !e.isLeagueBoss && !e.rogueExile;
        const color = e.rogueExile ? (e.rogueExile.isPossessed ? '#34ff99' : '#ff1744') : e.isBoss ? '#f97316' : magic ? '#3b82f6' : '#facc15';
        placeRing(e.x, 1.8, e.y, e.r + (magic ? 4 : 6), color, magic ? .55 : .9);
        if (!magic) fx.light(e.x, e.y, e.r*4 + 60, glow(color), .4);
      }
    }
    for (const [id, rig] of this.enemyPool.entries()) {
      if (activeIds.has(id)) continue;
      this.dynGroup.remove(rig.grp);
      rig.mat.dispose();
      this.enemyPool.delete(id);
    }
    for (const trial of runtime.leagues?.arcana?.trials || []) {
      if (trial.warden && !trial.spawned) {
        const beast=trial.warden;
        actors.mob(beast,Math.atan2(p.x-beast.x,p.y-beast.y),dt,t,pixelScale,enemyGlow);
      }
    }
    actors.finish(dt, pixelScale);

    // Elemental & stylized 3D Projectiles (oriented along travel direction)
    // Light from a volley is shared out, so hundreds of arrows glow like dozens.
    const volley = Math.min(1, 26 / Math.max(1, runtime.projectiles.length)), reachSq = (cullR+100)**2;
    // Zone decals are shared by every effect, so crowded twisters use fewer layers.
    let twisters = 0;
    for (const pr of runtime.projectiles) if (pr.isEchoTwister) twisters++;
    const funnel = twisters > 20 ? 2 : twisters > 8 ? 3 : 4;
    setOwner(true);
    if (own) for (const pr of runtime.projectiles) {
      const px = pr.x-p.x, py = pr.y-p.y;
      if (px*px+py*py > reachSq) continue;
      const speed = Math.hypot(pr.vx,pr.vy) || 1, ux = pr.vx/speed, uz = pr.vy/speed;
      const angle = Math.atan2(pr.vx,pr.vy);
      const color = pr.ignited ? '#ffb327' : pr.color || '#cbeaff', c = glow(color), kind = element(color);
      const burning = kind === 'fire' || kind === 'blood' || kind === 'void' || kind === 'venom';
      if (pr.flight) {
        const height=pr.skillId==='volatile_dead' ? 32+4*Math.sin(8*t) : 8+65*Math.sin(Math.PI*pr.life/pr.flight);
        fx.sprite(Orb,pr.x,height,pr.y,24,c);
        fx.light(pr.x,pr.y,170,c,1.1*volley);
        for (let i=fx.count(dt*34);i>0;i--) fx.emit(Fire,pr.x,height,pr.y,Math.random()*20-10,12,Math.random()*20-10,11,.34,c,.8,0,0,-6);
        continue;
      }
      if (pr.isEchoTwister) {
        const echo = twisterEchoes(pr), r = pr.pulseRadius, hue = glow(twisterColor(pr)), phase = pr.twister.period*40;
        for (let i=0;i<funnel;i++) {
          const k = i/(funnel-1), sway = 5*k*Math.sin(t*5+phase+i);
          fx.vortex(pr.x+sway,5+58*k,pr.y+sway*.5,r*(.4+.6*k),hue,echo ? 1.9 : 1.4);
        }
        // The vortex shader only turns one way, so the stars show the rewind.
        for (let i=0;i<funnel;i++) {
          const k = (i+.7)/funnel, a = (echo ? -8 : 6)*t+phase+i*2.4, q = r*(.4+.55*k);
          fx.sprite(Star,pr.x+q*Math.cos(a),8+56*k,pr.y+q*Math.sin(a),echo ? 9 : 7,GOLD,.9);
        }
        fx.light(pr.x,pr.y,r*3,hue,(echo ? 1.5 : 1)*Math.max(volley,.3));
        // Vortex light alone looks pale on bright ground, so dark dust gives the funnel its body.
        for (let i=fx.count(dt*60*Math.max(volley,.35));i>0;i--) {
          const a = Math.random()*6.28, k = Math.random(), q = r*(.2+.5*k), v = echo ? -130 : 130;
          fx.emit(Smoke,pr.x+q*Math.cos(a),6+50*k,pr.y+q*Math.sin(a),pr.vx*.6-Math.sin(a)*v,14,pr.vy*.6+Math.cos(a)*v,r*.26,.38,[hue[0]*.05,hue[1]*.06,hue[2]*.16],.34,0,2,14,0);
        }
        continue;
      }
      if (bowShot(pr)) {
        const reach = Math.min(92, 26+speed*.07);
        shots.arrows.add(pr.x,20,pr.y,0,angle,1,1,1,color,own);
        fx.sprite(Trail,pr.x-ux*6,20,pr.y-uz*6,3.4,c,.8,-ux*reach,0,-uz*reach);
        fx.light(pr.x,pr.y,110,c,.8*volley);
        if (Math.random()<dt*7*volley) fx.emit(Spark,pr.x,20,pr.y,-pr.vx*.12,14,-pr.vy*.12,.9,.3,c,1,-60);
        continue;
      }
      const progress = Math.min(1,(pr.distTraveled || 0)/Math.max(1,pr.maxDist || 480));
      const height = pr.isWinterOrbProj ? 28*(1-progress+Math.sin(progress*Math.PI)) : pr.skillId==='sunder' ? 5 : 20;
      const sphere = pr.isOrb || pr.isBallLightning || pr.isFrostbolt;
      const size = sphere ? (pr.isFrostbolt ? 25 : 31)+Math.sin(t*14)*1.5 : burning || pr.isWinterOrbProj ? 17 : 10;
      fx.light(pr.x,pr.y,sphere ? 230 : 160,c,(sphere ? 1.8 : 1.2)*Math.max(volley,.3));
      if (pr.isFreezingPulse) {
        const r = 28*(1-progress*.35);
        shots.waves.add(pr.x,height,pr.y,0,angle,r,1,r,color,.9*own);
        shots.waves.add(pr.x,height,pr.y,0,angle,r*.78,1,r*.78,'#e0faff',.7*own);
        fx.sprite(Glow,pr.x,height,pr.y,r*1.3,c,.6);
        for (let i=fx.count(dt*26);i>0;i--) fx.emit(Smoke,pr.x,14,pr.y,pr.vx*.2,8,pr.vy*.2,14,.6,[.2,.32,.5],.3,0,2,22,.4);
        continue;
      }
      if (!pr.isEtherealKnife) fx.sprite(Orb,pr.x,height,pr.y,size,c);
      const tail = sphere ? 64 : 46;
      fx.sprite(Trail,pr.x,height,pr.y,sphere ? 10 : 5.5,c,.75,-ux*tail,0,-uz*tail);
      if (burning) for (let i=fx.count(dt*40*(sphere?1.5:1)*Math.max(volley,.25));i>0;i--) fx.emit(Fire,pr.x-ux*4,height,pr.y-uz*4,Math.random()*24-12,Math.random()*26,Math.random()*24-12,size*.7,.36,c,.85,0,0,-6);
      else if (Math.random()<dt*22*Math.max(volley,.25)) fx.emit(kind==='cold' ? Chip : Spark,pr.x,height,pr.y,Math.random()*70-35,Math.random()*70,Math.random()*70-35,kind==='cold'?1.8:1.1,.5,c,1,-160);
      if (!sphere && !burning) {
        const width = pr.isEtherealKnife ? 4 : 2.6;
        shots.shards.add(pr.x,height,pr.y,0,angle,width,1.8,pr.isEtherealKnife ? 14 : 10,pr.isEtherealKnife ? '#edfaff' : color,own);
      }
    }
    setOwner(false);
    for (const ep of runtime.enemyProjs) {
      const px = ep.x-p.x, py = ep.y-p.y;
      if (px*px+py*py > reachSq) continue;
      const color = ep.color || '#ef4444', c = glow(color), speed = Math.hypot(ep.vx,ep.vy) || 1, ux = ep.vx/speed, uz = ep.vy/speed;
      if (ep.arrow) shots.arrows.add(ep.x,20,ep.y,0,Math.atan2(ep.vx,ep.vy),1,1,1,color,1);
      else fx.sprite(Orb,ep.x,20,ep.y,(ep.r || 8)*2.1,c);
      fx.sprite(Trail,ep.x,20,ep.y,ep.arrow ? 3 : (ep.r || 8)*.8,c,.75,-ux*44,0,-uz*44);
      fx.light(ep.x,ep.y,140,c,.9);
    }

    runtime.groundLoot.forEach(l => {
      if (Math.hypot(l.x - p.x, l.y - p.y) > cullR) return;
      if (!passesLootFilter(l)) return;
      const medium = l.kind === 'medium';
      const isItem = l.kind === 'item';
      const ut = isItem && l.item.rarity === 'unique' ? uniqueDropStyle(l.item) : null;
      const lt = dropTier(l.item);
      const tier = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.tier : medium ? 6 : !isItem ? CURRENCIES[l.curId].tier : (ut ? (ut.id===0?6:ut.id===1?5:ut.id===2?4:3) : lt===5?5 : lt===4?4 : l.item.rarity==='rare'?3:0);
      if (tier < 2) return;
      const col = (l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map') ? l.color : medium ? '#67e8f9' : !isItem ? CURRENCIES[l.curId].beam : (ut ? ut.beam : (lt>=4 ? LOOT_TIERS[lt].color : '#facc15'));
      const h = tier >= 5 ? 240 : tier === 4 ? 155 : 95;
      pillar(l.x,l.y,h*1.25,tier >= 5 ? 9 : tier === 4 ? 6.5 : 4.5,col,tier >= 5 ? 1 : .7);
      if (tier >= 5) {
        fx.sprite(Star,l.x,14,l.y,26+5*Math.sin(t*4+l.x),glow(col),.8);
        if (Math.random()<dt*6) fx.emit(Glow,l.x+Math.random()*24-12,4,l.y+Math.random()*24-12,0,60,0,3,1.3,glow(col),1);
      }
    });

    const reward = runtime.campaign?.chest;
    if (reward && !reward.opened && runtime.props.includes(reward)) {
      pillar(reward.x,reward.y,240,8,'#fde047',1);
      placeRing(reward.x,2.6,reward.y,58,'#fde68a',.8);
    }

    this.gates.reset();
    if (runtime.portalPos && !runtime.inOutlawVault && Math.hypot(runtime.portalPos.x-p.x,runtime.portalPos.y-p.y)<cullR)
      this.gates.show(runtime.portalPos,'#269dff',t);

    // 1) Map Ground Hazards (Burning & Chilled Ground)
    if (runtime.mode === 'map' && Array.isArray(runtime.hazards)) {
      runtime.hazards.forEach(hz => {
        if (Math.hypot(hz.x - p.x, hz.y - p.y) > cullR) return;
        const isBurn = hz.type === 'burn' || hz.type === 'burning';
        const isCaustic = hz.type === 'caustic';
        const col = isBurn ? '#f97316' : isCaustic ? '#4ade80' : '#38bdf8';
        const edgeCol = isBurn ? '#fde047' : isCaustic ? '#bef264' : '#bae6fd';
        fx.zone(hz.x, 1.9, hz.y, hz.r, col, .5 + Math.sin(t * 6 + hz.x * 0.01) * 0.06, 1);
        fx.light(hz.x, hz.y, hz.r*1.7, glow(col), .7);
        for (let i=fx.count(dt*14);i>0;i--) {
          const a=Math.random()*6.28, q=Math.sqrt(Math.random())*hz.r*.9;
          fx.emit(isBurn ? Fire : isCaustic ? Glow : Smoke,hz.x+q*Math.cos(a),4,hz.y+q*Math.sin(a),0,isBurn?40:18,0,isBurn?13:isCaustic?4:20,isBurn?.6:1.1,isBurn||isCaustic?glow(col):[.2,.32,.5],isBurn?.8:.35,0,0,isBurn?-4:14,.4);
        }
        placeRing(hz.x, 2.3, hz.y, hz.r, edgeCol, 0.65);
      });
    }

    this.fissures.forEach(mesh => mesh.visible = false);
    let fissureCursor = 0;
    leagueTime.value = t;
    leagueViewport.value = tall;
    for (const pool of this.leagueModels.values()) {
      for (let i = 0; i < pool.used; i++) pool.models[i].visible = false;
      pool.used = 0;
    }
    const placeProp = (id: LeagueModel, x: number, y: number, size = modelSizes[id]) => {
      const pool = this._leaguePool(id);
      const model = this._ensurePoolMesh(pool.models, pool.used++, () => pool.models[0].clone());
      model.scale.setScalar(size / 100);
      model.position.set(x, 2, y);
      return model;
    };
    if (runtime.mode === 'map' && runtime.leagues) {
      for (const pr of runtime.props) {
        if (pr.type === 'realm_chest' && pr.realmId === 'breach' && !pr.opened &&
            Math.hypot(pr.x-p.x, pr.y-p.y) < cullR + 48) {
          placeProp('breach', pr.x, pr.y, 48);
        }
      }
      arcanaScene(placeProp,fx,t,dt,(x,y)=>{
        sphere.center.set(x,80,y);
        sphere.radius=170;
        return frustum.intersectsSphere(sphere);
      });
      // BREACH: Closed Hand monoliths + Open purple filled ground zone + interior Clasped Hands
      runtime.leagues.breaches.forEach(br => {
        if (br.state === 'done') return;
        const distP = Math.hypot(br.x - p.x, br.y - p.y);
        if (br.state === 'closed' && distP < 1200) {
          if (br.emerald) {
            const beat = 1 + .08 * Math.sin(t * 2.6);
            placeDisc(br.x, 1.8, br.y, 96 * beat, '#10b981', .3);
            placeRing(br.x, 2.4, br.y, 104 * beat, '#6ee7b7', .92);
            placeProp('breach', br.x, br.y, modelSizes.breach * 2.1 * beat);
          } else placeProp('breach', br.x, br.y);
        } else if (br.state === 'open' || br.state === 'closing') {
          const rad = Math.max(12, br.radius);
          placeDisc(br.x, 1.6, br.y, rad, br.emerald ? '#047857' : '#7e22ce', br.emerald ? 0.12 : 0.24);
          placeRing(br.x, 2.2, br.y, rad * 0.56, br.emerald ? '#34d399' : '#c084fc', 0.36);
          placeRing(br.x, 2.8, br.y, rad, br.emerald ? '#6ee7b7' : '#e879f9', 0.92);
          (br.hands || []).forEach(h => {
            if (h.opened || Math.hypot(h.x - p.x, h.y - p.y) > 950) return;
            placeDisc(h.x, 2.3, h.y, 22, '#a855f7', 0.45);
            placeRing(h.x, 2.7, h.y, 24, '#f0abfc', 0.92);
            placeProp('breach', h.x, h.y, 48);
          });
        }
      });

      // ABYSS: Dormant cracks + Glowing Green Fissure Trails + Pit Craters + Trove Chests
      runtime.leagues.abysses.forEach(ab => {
        if (ab.state === 'done') return;
        const distHead = Math.hypot(ab.headX - p.x, ab.headY - p.y);
        if (ab.state === 'dormant' && distHead < 1200) {
          placeProp('pit', ab.headX, ab.headY, 112);
          placeProp('abyss', ab.headX, ab.headY);
        }
        if (ab.state !== 'dormant' && ab.trail?.length) {
          const trail = this._ensurePoolMesh(this.fissures, fissureCursor++, buildFissure);
          updateFissure(trail, ab.trail);
          if (distHead < cullR + 100 && !ab.trove && !ab.depthsPortal) {
            const size = ab.state === 'fighting' ? 154 : 83;
            placeProp('pit', ab.headX, ab.headY, size + 4*Math.sin(t*5));
          }
        }
        if (ab.trove && !ab.trove.opened && Math.hypot(ab.trove.x - p.x, ab.trove.y - p.y) < 1100) {
          const cMeta = (ab.trove.chestType && ABYSS_CHEST_TYPES[ab.trove.chestType]) || ABYSS_CHEST_TYPES.trove;
          placeDisc(ab.trove.x, 2.2, ab.trove.y, 34, '#65a30d', 0.44);
          placeRing(ab.trove.x, 2.6, ab.trove.y, 38, cMeta.color, 0.95);
          placeProp('abyss', ab.trove.x, ab.trove.y, 68);
        }
        if (ab.depthsPortal && !ab.depthsPortal.entered && Math.hypot(ab.depthsPortal.x - p.x, ab.depthsPortal.y - p.y) < cullR + 150) {
          if (!ab.depthsPortal.locked) this.gates.show(ab.depthsPortal,'#34d399',t);
        }
      });

      // RITUAL: Towering Crimson Blood Altar (all states) + Crimson Filled Blood Zone (active)
      runtime.leagues.rituals.forEach(rt => {
        if (Math.hypot(rt.x - p.x, rt.y - p.y) > 1200) return;
        const isReady = rt.state === 'ready', isActive = rt.state === 'active', isDone = rt.state === 'done';
        const altCol = isDone ? '#64748b' : isActive ? '#f43f5e' : isReady ? '#fb7185' : '#9f1239';
        placeDisc(rt.x, 2.0, rt.y, 44, isDone ? '#334155' : '#be123c', isDone ? 0.25 : 0.44);
        placeRing(rt.x, 2.5, rt.y, 48, altCol, 0.88);
        const altar = placeProp('ritual', rt.x, rt.y);
        const fire = altar.getObjectByName('fire');
        fire.visible = !isDone;
        fire.rotation.y = t * 1.7;
        fire.scale.y = (isActive ? 1.3 : 1) + .13*Math.sin(t*12) + .09*Math.sin(t*21);
        if (isActive) {
          placeDisc(rt.x, 1.8, rt.y, rt.r, '#be123c', 0.22);
          placeRing(rt.x, 2.3, rt.y, rt.r * 0.65, '#fda4af', 0.35);
          placeRing(rt.x, 2.9, rt.y, rt.r, '#fb7185', 0.94);
        }
      });

      // DEEP ECHO: pillars that shield the boss of the Unbroken Fog
      const fogBoss = runtime.deepEcho?.data.boss;
      if (fogBoss?.sealed) {
        placeDisc(fogBoss.x, 1.9, fogBoss.y, 120, '#a78bfa', .28);
        placeRing(fogBoss.x, 2.6, fogBoss.y, 120 + 5*Math.sin(t*3), '#e9e4ff', .95);
        for (const e of runtime.deepEcho.data.pillars) {
          if (e.dead) continue;
          placeBeam3D(e.x, e.y, fogBoss.x, fogBoss.y, 4, 5, '#c4b5fd', .5 + .2*Math.sin(t*5));
          if (Math.hypot(e.x - p.x, e.y - p.y) > 1500) continue;
          placeProp('legion', e.x, e.y).getObjectByName('orbit').rotation.y = t * .9;
          placeRing(e.x, 2.4, e.y, e.r + 14, e.hitFlash > 0 ? '#ffffff' : '#c4b5fd', .95);
        }
      }

      // LEGION: Timeless Monoliths, Stasis Breakout Arena & Released War Hoards
      (runtime.leagues.legions || []).forEach(lg => {
        const distP = Math.hypot(lg.x - p.x, lg.y - p.y);
        if (distP < (lg.radius || 720) + 950 && lg.state !== 'done') {
          const isStasis = lg.state === 'stasis';
          const orbit = placeProp('legion', lg.x, lg.y, modelSizes.legion * (lg.scale || 1)).getObjectByName('orbit');
          orbit.rotation.y = t * (isStasis ? .95 : .28);
          orbit.position.y = Math.sin(t*2.7)*3;
          if (isStasis) {
            placeDisc(lg.x, 1.6, lg.y, lg.radius, '#6b21a8', 0.16);
            placeRing(lg.x, 2.2, lg.y, lg.radius, '#fbbf24', 0.84);
          }
        }
        (lg.hoards || []).forEach(h => {
          if (h.opened || Math.hypot(h.x - p.x, h.y - p.y) > 1100) return;
          placeDisc(h.x, 2.2, h.y, 26, '#d97706', 0.45);
          placeRing(h.x, 2.7, h.y, 30, '#fde047', 0.94);
          placeProp('hoard', h.x, h.y);
          pillar(h.x,h.y,130,5,'#fde047',.7);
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
          placeProp('expedition', ex.x, ex.y);
          let fx0 = ex.x, fz0 = ex.y;
          (ex.explosives || []).forEach(ch => {
            if (!ch.detonated) {
              placeBeam3D(fx0, fz0, ch.x, ch.y, 4, 2.4, '#fbbf24', 0.68);
              placeDisc(ch.x, 1.8, ch.y, ch.r, '#0284c7', 0.10);
              placeRing(ch.x, 2.3, ch.y, ch.r, '#38bdf8', 0.55);
              placeProp('charge', ch.x, ch.y);
            }
            fx0 = ch.x; fz0 = ch.y;
          });
        }
        (ex.remnants || []).forEach(rm => {
          if (rm.detonated) return;
          placeRing(rm.x, 2.4, rm.y, 26, rm.danger?.color || '#38bdf8', 0.88);
          placeProp('remnant', rm.x, rm.y);
        });
        (ex.runicMarkers || []).forEach(rk => {
          if (rk.unearthed) return;
          placeProp('runic', rk.x, rk.y);
        });
        (ex.chests || []).forEach(ch => {
          if (ch.opened) return;
          const cMeta = EXPEDITION_CHEST_TIERS[ch.tier] || EXPEDITION_CHEST_TIERS.normal;
          if (ch.unearthed) {
            placeDisc(ch.x, 2.1, ch.y, 24, cMeta.color, 0.38);
            placeRing(ch.x, 2.6, ch.y, 28, cMeta.color, 0.94);
            placeProp('cache', ch.x, ch.y);
            pillar(ch.x,ch.y,118,4.5,cMeta.color,.7);
          } else {
            const flag = placeProp('digSite', ch.x, ch.y);
            flag.children[1].material = this._mat('dig_'+ch.tier, () =>
              new THREE.MeshBasicMaterial({ color: cMeta.color, toneMapped:false }));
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
            placeBeam3D(p0.x, p0.y, p1.x, p1.y, 4, 2.2, al.cargo ? '#fbbf24' : '#2dd4bf', al.state === 'escort' ? 0.55 : 0.30);
          }
          const endPt = al.pts[al.pts.length - 1];
          placeRing(endPt.x, 2.2, endPt.y, al.cargo ? 90 : 26, al.cargo ? '#fde68a' : '#5eead4', 0.65);
        }
        if (al.state === 'dormant') {
          poseAfterlight(placeProp('afterlight', al.x, al.y), al, t);
        } else if (al.state === 'escort' || al.state === 'finale') {
          const auraCol = !al.inAura ? '#94a3b8' : al.cargo ? '#fbbf24' : '#2dd4bf';
          placeDisc(al.curX, 1.8, al.curY, al.auraR || 700, auraCol, al.inAura ? 0.06 : 0.025);
          placeRing(al.curX, 2.4, al.curY, al.auraR || 700, auraCol, al.inAura ? 0.68 : 0.36);
          poseAfterlight(placeProp('afterlight', al.curX, al.curY), al, t);
        }
        if (al.reliquary && !al.reliquary.opened) {
          const rx = al.reliquary.x, ry = al.reliquary.y;
          placeDisc(rx, 2.1, ry, 28, cMeta.color, 0.40);
          placeRing(rx, 2.6, ry, 32, cMeta.color, 0.94);
          const reliquary = placeProp('afterlight', rx, ry);
          reliquary.position.y = 0;
          poseAfterlight(reliquary, al, t);
        }
      });

      const mist=runtime.leagues.delirium;
      if (mist && (mist.state==='dormant' || mist.mode==='arena')) {
        if (mist.mode === 'arena') {
          if (!runtime.simulacrumState?.fighting && mist.state !== 'done') placeProp('delirium', mist.x, mist.y);
          placeRing(mist.x,2.4,mist.y,44+Math.sin(t*3)*4,'#e2e8f0',0.95);
          placeDisc(mist.x,2,mist.y,40,'#c084fc',0.4);
        } else if (Math.hypot(mist.x - p.x, mist.y - p.y) < cullR + 150) {
          placeProp('delirium', mist.x, mist.y);
        }
      }
      (runtime.leagues.outlaws || []).forEach(cv => {
        if (Math.hypot(cv.x - p.x, cv.y - p.y) > 1350) return;
        if (cv.state === 'dormant' || cv.state === 'escort' || cv.state === 'finale') {
          const cx = cv.x;
          const cy = cv.y;
          const isBounty = !!cv.isBounty;
          const col = cv.state === 'dormant' ? (isBounty ? '#fde047' : '#fbbf24') : '#f59e0b';
          if (cv.state === 'escort' || cv.state === 'finale') {
            const holding = cv.state === 'escort' && cv.inZone === false;
            const surging = cv.state === 'escort' && !holding && !!cv.overdriveMode;
            const zCol = holding ? '#94a3b8' : (surging ? '#fb923c' : (isBounty ? '#fde047' : '#fbbf24'));
            placeDisc(cx, 1.75, cy, cv.auraR || 720, zCol, holding ? 0.02 : (surging ? 0.06 : 0.045));
            placeRing(cx, 2.35, cy, cv.auraR || 720, zCol, holding ? 0.34 : (surging ? 0.78 : 0.62));
          } else if (isBounty) {
            placeRing(cx, 2.8, cy, 46, '#fde047', 0.85);
          }
          placeDisc(cx, 2.1, cy, 34, '#78350f', 0.42);
          placeRing(cx, 2.6, cy, 38, col, 0.92);
          poseTruck(placeProp('outlaw', cx, cy), cv);
        }
        (cv.chests || []).forEach(ch => {
          if (ch.opened) return;
          const cm = OUTLAW_CHEST_TYPES[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
          placeDisc(ch.x, 2.1, ch.y, 26, cm.color, 0.38);
          placeRing(ch.x, 2.6, ch.y, 30, cm.color, 0.92);
          placeProp('vault', ch.x, ch.y);
        });
      });
    }

    const marker = runtime.mirage || runtime.leagues.mirage;
    if (marker && Math.hypot(marker.x-p.x, marker.y-p.y) < cullR+150) {
      const bound = runtime.mirage?.guards.size;
      placeDisc(marker.x, 1.8, marker.y, 37, '#171328', .68);
      const model = placeProp(bound ? 'djinn' : 'mirage', marker.x, marker.y);
      if (bound) model.position.y += 6 + Math.sin(t*2)*4;
    }

    for (const { x, y, kind } of runtime.leagues.overrealm || []) {
      if (Math.hypot(x - p.x, y - p.y) > cullR + 150) continue;
      const { color } = OVERREALM_MARKERS[kind];
      const pulse = Math.sin(t * 3);
      const clock = kind === 'clock';
      if (clock) {
        placeDisc(x, 2, y, 24, '#4338ca', 0.45);
        placeRing(x, 3, y, 25 + pulse * 4, color, 0.85);
        animateClock(placeProp('clock', x, y), t);
      } else {
        animateOverrealm(placeProp('overrealm', x, y), t);
      }
    }

    this.crucible?.update(runtime.mode === 'map' ? runtime.campaign?.gatekeeper : null, p, t, dt, fx, batches.beams, placeRing);
    if (runtime.mode === 'map' && runtime.campaign) showAltar(runtime.campaign, p, t, fx, placeRing);
    this.pinnacleArena?.update(runtime.pinnacleBoss, p, t, fx, batches.beams, placeRing);

    if (runtime.inOutlawVault && runtime.outlawVaultState) {
      [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
        if (Math.hypot(pt.x - p.x, pt.y - p.y) > cullR + 150) return;
        this.gates.show(pt,'#fbbf24',t);
      });
    }

    // Abyssal Depths / Boss Realm Return Portals
    if (runtime.inAbyssDepths && runtime.depthsState) {
      [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
        if (Math.hypot(pt.x - p.x, pt.y - p.y) > cullR + 150) return;
        this.gates.show(pt,'#38bdf8',t);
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
        this.gates.show(pt,rCol,t);
      });
    }

    for (const id of instancedProps) {
      const pool = this.leagueModels.get(id);
      if (pool) models.submit(pool.models,pool.used);
    }
    models.finish();

    // Skill effects share the same batches as encounter markers.
    const fuses = fuseStacks();
    runtime.effects.forEach(ef => {
      const a = Math.max(0.05, ef.life / ef.maxLife), x = ef.x ?? p.x, y = ef.y ?? p.y;
      // Impacts are handed to the effect system once; it animates them from there.
      const fresh = !this.shown.has(ef);
      if (fresh) this.shown.add(ef);
      setOwner(ef.mine);
      if (!own) return;
      if (ef.skillId === 'rain_of_arrows' && ef.type === 'nova') {
        for (let i=0;i<14;i++) {
          const r = ef.r*Math.sqrt((i+.5)/14)*.9;
          const h = Math.max(0,160*a-36-i%4*11);
          shots.arrows.add(ef.x+r*Math.cos(i*2.4),h,ef.y+r*Math.sin(i*2.4),
            Math.PI/2,0,1,1,Math.min(1,a*4),ef.color,own);
          if (h) fx.sprite(Trail,ef.x+r*Math.cos(i*2.4),h,ef.y+r*Math.sin(i*2.4),3,glow(ef.color || '#fde047'),.6,0,60,0);
        }
      }
      if (ef.type === 'beam') {
        if (fresh) fx.bolt(ef.x1,26,ef.y1,ef.x2,22,ef.y2,ef.color || '#fde047',Math.min(.4,Math.max(.16,ef.maxLife || .25)));
      } else if (ef.type === 'wall') {
        const length = Math.max(40, ef.len || 160), dx = Math.cos(ef.ang || 0), dz = Math.sin(ef.ang || 0), n = Math.ceil(length/9), c = glow('#ff8a2b');
        for (let i=0;i<n;i++) {
          const q = (i+.5)/n-.5, k = (t*1.7+i*.381)%1, wx = ef.x+dx*q*length, wz = ef.y+dz*q*length;
          fx.sprite(Fire,wx,4+44*k,wz,20*(1-k*.55),c,Math.min(1,k*5)*(1-k*.5)*Math.min(1,a*4));
          if (i%4===0) fx.light(wx,wz,170,c,.8*Math.min(1,a*3));
        }
      } else if (ef.type==='burstingToad') {
        const x = ef.x+(ef.ox-ef.x)*a, z = ef.y+(ef.oy-ef.y)*a;
        const height = 9+65*Math.sin(Math.PI*a);
        const angle = Math.atan2(ef.x-ef.ox,ef.y-ef.oy);
        const part = (side,forward,up,w,h,len,color) => {
          batches.toads.add(x+side*Math.cos(angle)+forward*Math.sin(angle),height+up,
            z-side*Math.sin(angle)+forward*Math.cos(angle),0,angle,w,h,len,color,own);
        };
        placeDisc(x,2,z,12,'#581c87',0.35);
        fx.light(x,z,110,glow(ef.color),.9);
        part(0,0,0,1.65,1.2,2,ef.color);
        for (const side of [-1,1]) {
          part(9*side,-8,-3,0.65,0.65,1.7,'#9333ea');
          part(6*side,7,6,0.55,0.6,0.55,'#f5d0fe');
          part(6*side,10,7,0.3,0.32,0.3,'#3b0764');
        }
      } else if (ef.type==='curseZone' || ef.type==='markGround') {
        fx.zone(ef.x,2,ef.y,ef.r,ef.color,.34,1);
        placeRing(ef.x,3,ef.y,ef.r,ef.color,.7);
        fx.seal(ef.x,ef.y,ef.r*.94,ef.color,.42);
        fx.light(ef.x,ef.y,ef.r*1.5,glow(ef.color),.6);
      } else if (ef.type==='hexRune' || ef.type==='sigil') {
        fx.seal(ef.x,ef.y,ef.r*(1-a*.4),ef.color,Math.min(1,a*1.6));
        fx.light(ef.x,ef.y,ef.r*1.8,glow(ef.color),1.3*a);
      } else if (ef.type === 'fragment') {
        const k = Math.min(1, a * 3), h = 46 + 6 * Math.sin(t * 3);
        pillar(ef.x, ef.y, 340, 10, ef.color, k);
        shots.shards.add(ef.x, h, ef.y, t * .7, t * 1.6, 11, 19, 11, '#c4b5fd', k);
        fx.sprite(Star, ef.x, h, ef.y, 44 + 8 * Math.sin(t * 4), glow('#e9e4ff'), .9 * k);
      } else if (ef.type === 'telegraph') {
        fx.telegraph(ef.x, ef.y, Math.max(12, ef.r || 80), ef.color || '#dc2626', 1-a);
      } else if (ef.type === 'lunge_line') {
        const x2 = ef.x2 ?? ef.x, y2 = ef.y2 ?? ef.y;
        const col = ef.color || '#b45309';
        placeBeam3D(ef.x, ef.y, x2, y2, 2.4, Math.max(12, (ef.r || 18) * 0.9), col, 0.26 + (1 - a) * 0.25);
        placeBeam3D(ef.x, ef.y, x2, y2, 2.9, 3.2, '#f59e0b', 0.78);
        fx.telegraph(x2, y2, ef.r || 22, '#d97706', 1-a);
      } else if (ef.type==='gem_ground') {
        const opacity=Math.min(1,4*a);
        fx.zone(ef.x,2,ef.y,ef.r,ef.color,.45*opacity,1);
        placeRing(ef.x,3,ef.y,ef.r,ef.color,.75*opacity);
        fx.light(ef.x,ef.y,ef.r*1.6,glow(ef.color),.7*opacity);
        for (let j=0;j<8;j++) {
          const theta=t*1.6+j*Math.PI/4, radius=ef.r*(.55+.25*(j%2));
          shots.shards.add(ef.x+radius*Math.cos(theta),5,ef.y+radius*Math.sin(theta),
            0,-theta,2,3,9,ef.color,opacity*own);
        }
      } else if (ef.type==='hive_pulse') {
        const c = glow(ef.color);
        if (fresh) {
          fx.wave(ef.x,ef.y,ef.r*1.3,c,.5,.75);
          fx.flash(ef.x,ef.y,ef.r*2,c,1.1,.35);
          for (let i=fx.count(16);i>0;i--) {
            const q = Math.random()*Math.PI*2, v = 90+Math.random()*200;
            fx.emit(Spark,ef.x+20*Math.cos(q),14,ef.y+20*Math.sin(q),v*Math.cos(q),40+Math.random()*90,v*Math.sin(q),1.3,.5,i%2 ? glow('#67e8f9') : c,1,-220,1.6);
          }
        }
        // The rift opens outwards and closes as the pulse fades.
        const spread = ef.r*(1-.7*a*a);
        fx.vortex(ef.x,3,ef.y,spread,glow('#8b3dff'),1.5*a);
        placeRing(ef.x,3.4,ef.y,spread,'#a855f7',.95*a);
        placeRing(ef.x,3.8,ef.y,spread*.8,'#67e8f9',.5*a);
      } else if (ef.type==='gem_arc') {
        if (fresh) fx.slash(ef.x,18,ef.y,ef.ang || 0,ef.r,ef.color || '#ffb56c');
      } else if (ef.type==='lingering_blade') {
        shots.shards.add(ef.x,12,ef.y,0,.4,3,17,2,ef.color,a*own);
        fx.sprite(Glow,ef.x,14,ef.y,20,glow(ef.color),.4*a);
      } else if (ef.type==='remnant' || ef.fuse || ef.pod) {
        const at=ef.target||ef, h=ef.fuse?50:9, stack=ef.fuse && fuses.get(at);
        if (stack && stack.last!==ef) return;
        const c=glow(ef.color||'#c47653');
        fx.sprite(Orb,at.x,h,at.y,(stack?18+stack.count:20)*.55,c,Math.min(1,4*a));
        fx.light(at.x,at.y,120,c,.7);
      } else if (ef.fissure) {
        if (fresh) fx.slam(ef.x,ef.y,ef.r,'#ffb56c');
      } else if (ef.type==='gem_delay' || ef.type==='gem_channel' || ef.type==='reave') {
        return;
      } else if (ef.type === 'toxic_pod') {
        const rad = Math.max(16, ef.r || 85);
        fx.zone(ef.x, 2.0, ef.y, rad, '#22c55e', Math.min(.6, a * .7), 1);
        placeRing(ef.x, 2.8, ef.y, rad * (0.85 + Math.sin(t * 7) * 0.1), '#4ade80', Math.min(0.9, a));
        placeRing(ef.x, 3.6, ef.y, rad * 0.55, '#a855f7', Math.min(0.85, a));
        fx.light(ef.x, ef.y, rad*1.8, glow('#4ade80'), a);
      } else if (ef.type === 'god_hammer') {
        const rad = Math.max(18, ef.r || 180);
        fx.telegraph(ef.x, ef.y, rad, '#fbbf24', 1-a);
        fx.seal(ef.x, ef.y, rad*.8, '#fef08a', .7);
        fx.sprite(Trail, ef.x, 4, ef.y, 46*(1-a)+6, glow('#ffd978'), .9, 0, 520, 0);
        fx.light(ef.x, ef.y, rad*2, glow('#fbbf24'), 1.6);
      } else if (ef.type === 'consecrated') {
        const rad = Math.max(24, ef.r || 175);
        fx.holy(ef.x, ef.y, rad, '#fcd34d', Math.min(.9, a * 1.2));
        placeRing(ef.x, 2.4, ef.y, rad, '#fcd34d', Math.min(0.88, a * 1.1));
      } else if (ef.type === 'tornado_vortex') {
        const rad = Math.max(12, ef.r || 42), c = glow(ef.color || '#bcd9ff');
        for (let i=0;i<4;i++) fx.vortex(ef.x+3*Math.sin(t*6+i), 5+i*13, ef.y, rad*(.55+i*.2), c, .8*a);
        fx.light(ef.x, ef.y, rad*2.4, c, .7*a);
      } else if (ef.type === 'siphon') {
        const rad = Math.max(16, (ef.r || 200) * (1.05 - a * 0.72));
        fx.vortex(x, 4, y, rad, glow('#38bdf8'), a);
        placeRing(x, 5.2, y, rad, '#38bdf8', a * 0.96);
        placeRing(x, 6.2, y, rad * 0.72, '#e0f2fe', a * 0.85);
      } else if (fresh) {
        const inView = (x-p.x)**2+(y-p.y)**2 < cullRSq;
        if (inView && ef.type === 'slam') fx.slam(x, y, Math.max(20, ef.r || 45), ef.color || '#ff9a4d');
        else if (inView) fx.impact(x, y, Math.max(12, ef.r || 45), ef.color || '#38bdf8');
      }
    });

    setOwner(true);
    if (own && Array.isArray(runtime.consecratedZones)) {
      runtime.consecratedZones.forEach(cz => {
        if (Math.hypot(cz.x - p.x, cz.y - p.y) > cullR) return;
        const a = Math.max(0.15, Math.min(1, cz.t / Math.max(0.1, cz.maxT || 4.0)));
        fx.holy(cz.x, cz.y, cz.r, '#facc15', Math.min(.8, a));
        placeRing(cz.x, 2.5, cz.y, cz.r, '#fef08a', Math.min(0.92, a * 1.1));
      });
    }

    setOwner(false);
    if (runtime.mode === 'map' && Array.isArray(runtime.shrines)) {
      runtime.shrines.forEach(sh => {
        if (sh.claimed || Math.hypot(sh.x - p.x, sh.y - p.y) > cullR + SHRINE_AURA_RADIUS) return;
        const col = eventColor(sh.shrineId);
        fx.light(sh.x, sh.y, 260, glow(col), 1);
        placeDisc(sh.x, 1.6, sh.y, SHRINE_AURA_RADIUS, col, 0.08 + Math.sin(t * 4) * 0.02);
        placeRing(sh.x, 2.4, sh.y, SHRINE_AURA_RADIUS, col, 0.83);
      });
    }

    // Nothing fights back in the hideout, where the circle would only cut through steps and station bases.
    if (heroStats.prideRadius && !home) {
      const prRad = heroStats.prideRadius;
      placeDisc(p.x, 1.7, p.y, prRad, '#dc2626', 0.12 + Math.sin(t * 7) * 0.04);
      placeRing(p.x, 3.0, p.y, prRad, '#dc2626', 0.85);
      placeRing(p.x, 3.6, p.y, prRad * 0.92, '#facc15', 0.55);
    }

    setOwner(true);
    if (own) for (const w of p.sacredWisps || []) {
      const fade = Math.min(1,w.life*2), h = 40+6*Math.sin(t*3+w.id*2);
      // The ribbon follows the wisp's own orbit, so it needs no stored history.
      for (let i=9;i>=0;i--) {
        const at = wispOffset({id:w.id,orbitAng:w.orbitAng-i*.14}), k = 1-i/10;
        fx.sprite(Glow,p.x+at.x,h-i*.6,p.y+at.y,3+6*k,glow(i%3 ? '#5fd0ff' : '#ffc95e'),.38*k*fade);
      }
      const at = wispOffset(w);
      fx.sprite(Orb,p.x+at.x,h,p.y+at.y,8,glow('#a9ecff'),.8*fade);
      fx.light(p.x+at.x,p.y+at.y,80,glow('#b3e5fc'),.35*fade);
    }
    if (own && p.rfActive) {
      const rfRad = runtime.player.rfRadius;
      fx.zone(p.x, 1.9, p.y, rfRad, '#ea580c', .42 + Math.sin(t * 9) * .06, 1);
      fx.light(p.x, p.y, rfRad*1.7, glow('#fb923c'), 1.5);
      for (let i=0;i<26;i++) {
        const k=(t*1.5+i*.381)%1, q=i*.2417+t*.5;
        fx.sprite(Fire,p.x+rfRad*.93*Math.cos(q),3+26*k,p.y+rfRad*.93*Math.sin(q),15*(1-k*.6),glow('#ff8a2b'),Math.min(1,k*5)*(1-k));
      }
      placeRing(p.x, 3.2, p.y, rfRad, '#fb923c', 0.92);
      placeRing(p.x, 3.8, p.y, rfRad * 0.82, '#fde047', 0.65);
    }

    // 4) Flying sparks from hits
    let sparks = 0;
    for (const pt of runtime.particles) {
      const px = pt.x-p.x, py = pt.y-p.y;
      if (px*px+py*py > cullRSq) continue;
      const a = Math.max(0.1, pt.life / (pt.maxLife || 0.35));
      setOwner(pt.mine);
      fx.sprite(Spark,pt.x,12+(1-a)*22,pt.y,(pt.sz||4)*.34,glow(pt.color||'#fb923c'),a,pt.vx || 0,30*a,pt.vy || 0);
      if (++sparks===220) break;
    }
    batches.rings.finish();
    batches.beams.finish();
    batches.toads.finish();
    shots.arrows.finish();
    shots.waves.finish();
    shots.shards.finish();
    fx.finish();

    this.post.render(this.scene, this.cam, this.air);
    quality.frame(interval, performance.now() - started);
  }
};

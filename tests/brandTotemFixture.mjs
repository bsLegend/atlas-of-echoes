import { after } from 'node:test';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
export const load = name => server.ssrLoadModule('/src/' + name + '.ts');

function mockEl() {
  return {
    textContent: '',
    innerHTML: '',
    value: '',
    width: 1280,
    height: 720,
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    getContext() { return {}; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    replaceChildren() {},
    appendChild() {},
    insertBefore() {},
    remove() {},
    contains() { return false; },
    parentNode: null,
    nextSibling: null,
    firstElementChild: null,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    children: [],
  };
}

const elCache = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elCache.has(id)) elCache.set(id, mockEl());
    return elCache.get(id);
  },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return mockEl(); },
  addEventListener() {},
  body: mockEl(),
  hidden: false,
};
globalThis.innerWidth = 1280;
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };


const { createNewSave: freshSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { runtime, setState } = await load('state/store');
const { PASSIVE_NODES } = await load('data/passiveTree');
const { rebuildSpatial } = await load('engine/spatial');
export const { castSkill, applyDamage, killEnemy } = await load('engine/combat');
export const { getPlayerStats } = await load('state/stats');
export { runtime as r };

export function setup(nodes=[],stats={}) {
  const hero = createNewSave('duelist');
  hero.activeAuras=[]; hero.auraSlots=[];
  hero.equipped = {weapon:{id:'wand',slot:'weapon',weaponType:'wand_1h',handedness:'1h',rarity:'rare',stats}};
  hero.allocatedNodes = nodes.map(name=>Object.values(PASSIVE_NODES).find(n=>n.name===name).id);
  setState(hero);
  Object.assign(runtime,{mode:'map',explored:new Uint8Array(1600),grid:new Uint8Array(1600).fill(1),mapW:40,mapH:40,
    enemies:[],effects:[],particles:[],floaters:[],props:[],skillCds:{},skillChargeUseLock:{},brands:[],brandMeteors:[],
    projectiles:[],enemyProjs:[],totems:[],pendingEchoCasts:[],groundLoot:[],hazards:[]});
  Object.assign(runtime.player,{hp:500,maxHp:500,mp:500,maxMp:500,x:200,y:200,swingT:0,
    charges:{end:0,frenzy:0,power:0},soulHarvStacks:0});
  rebuildSpatial();
  return hero;
}

export function enemy(x=300,y=200) {
  const e = {id:runtime.enemies.length+1,x,y,hp:100000,maxHp:100000,r:12,rarity:'normal',mods:[],speed:0,atkCd:99};
  runtime.enemies.push(e);
  rebuildSpatial();
  return e;
}

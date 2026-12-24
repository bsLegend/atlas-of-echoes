import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const el = {getContext:()=>({}), style:{}, addEventListener(){}, classList:{add(){},remove(){},toggle(){},contains:()=>false}};
globalThis.document = {getElementById:()=>el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave, migrateSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { cards, rollCard, EXPEDITION_MEDIUM_CARD_ID } = await load('data/divination');
const { exchangeCard } = await load('state/divination');
const { updateGroundLoot } = await load('engine/update');
const { killEnemy } = await load('engine/combat');
const { MAX_GEM_INVENTORY_SIZE } = await load('data/constants');

function setup() {
  const hero = createNewSave('ranger');
  hero.level = 81;
  setState(hero);
  Object.assign(runtime, {mode:'hideout', modalOpen:'navali'});
  return hero;
}

test('all sets pay once, preserve leftovers, item levels and implicits through migration', t => {
  t.mock.method(Math,'random',()=>.5);
  const hero = setup();
  delete hero.divinationCards;
  migrateSave(hero);
  assert.deepEqual(hero.divinationCards,{});
  assert.equal(cards.length,18);
  const amounts = [8,11,10,5,9,7,5,7,9,10,1,7,5,5,2,4,13,5];
  for (const [i,c] of cards.entries()) {
    assert.equal(c.size, amounts[i]);
    hero.divinationCards[c.id] = c.size + Number(c.size > 1);
    assert.ok(exchangeCard(c.id).received);
    assert.equal(hero.divinationCards[c.id], Number(c.size > 1));
    assert.ok(exchangeCard(c.id).error);
  }
  const saved = JSON.parse(JSON.stringify(hero));
  migrateSave(saved);
  assert.equal(saved.divinationCards.house,2);
  assert.equal(saved.currencies.mirror,1);
  assert.equal(saved.currencies.hinekora,2);
  assert.equal(saved.currencies.fracturing,2);
  assert.equal(saved.currencies.annulment,1);
  assert.equal(saved.currencies.chaos,5);
  assert.equal(saved.currencies.alchemy,5);
  assert.equal(saved.inventory.length,9);
  assert.deepEqual(saved.inventory.slice(0,8).map(it=>it.fx),
    ['headhunter','headhunter','headhunter','mageblood','mageblood','mageblood','eternity','nimis']);
  for (const [i,item] of saved.inventory.entries()) {
    const n = [0,1,2,0,1,2,0,0,0][i];
    assert.equal(item.itemLevel,81);
    assert.equal(item.rarity,'unique');
    assert.equal(item.corrupted, n > 0);
    assert.equal(item.implicits.length,n);
    assert.equal(new Set(item.implicits.map(m=>m.stat)).size,n);
    assert.ok(item.implicits.every(m=>m.source === 'corruption'));
  }
  assert.equal(saved.gemInventory.at(-2).level,21);
  const reward = saved.gemInventory.at(-2);
  assert.equal(reward.kind,reward.gemId.startsWith('herald_') ? 'aura' : 'active');
  assert.equal(saved.ownedActivationMediums.length,1);
  const m = saved.ownedActivationMediums[0];
  assert.deepEqual(saved.gemInventory.at(-1), { kind:'medium', id:m.uid, gemId:m.mediumId, level:m.tier });
});

test('Exchange All pays 2,067 Chaotic Dispositions and only the selected complete sets', () => {
  const hero = setup();
  hero.divinationCards = {chaos:2067, immortal:103, house:8};
  assert.equal(exchangeCard('chaos', true).received, '10335 \u00d7 Chaos Orb');
  assert.equal(hero.currencies.chaos, 10335);
  assert.ok(exchangeCard('chaos', true).error);
  assert.deepEqual(hero.divinationCards, {chaos:0, immortal:103, house:8});
  assert.ok(exchangeCard('immortal', true).received);
  assert.deepEqual(hero.divinationCards, {chaos:0, immortal:3, house:18});
  assert.ok(exchangeCard('house').received);
  assert.equal(hero.divinationCards.house, 9);
  runtime.mode = 'map';
  assert.ok(exchangeCard('house', true).error);
  assert.equal(hero.divinationCards.house, 9);
});

test('Exchange All rolls random currency per set', t => {
  const hero = setup();
  hero.divinationCards.luck = 12;
  const rolls = [0, .5, .5, .5];
  t.mock.method(Math, 'random', () => rolls.shift() ?? .5);
  assert.ok(exchangeCard('luck', true).received);
  assert.equal(hero.currencies.mirror, 5);
  assert.equal(hero.currencies.alchemy, 5);
  assert.equal(hero.divinationCards.luck, 2);
});

test('Exchange All stops at gear and gem limits without consuming excess sets', () => {
  const hero = setup();
  hero.divinationCards = {doctor:25, cataclysm:27};
  hero.inventory.length = 38;
  hero.gemInventory.length = MAX_GEM_INVENTORY_SIZE - 1;
  assert.match(exchangeCard('doctor', true).received, /2 of 3/);
  assert.equal(hero.inventory.length, 40);
  assert.notEqual(hero.inventory[38].uid, hero.inventory[39].uid);
  assert.match(exchangeCard('cataclysm', true).received, /1 of 2/);
  assert.equal(hero.gemInventory.length, MAX_GEM_INVENTORY_SIZE);
  assert.ok(exchangeCard('doctor', true).error);
  assert.deepEqual(hero.divinationCards, {doctor:9, cataclysm:14});
});

test('cards stack by ID and follow the same pickup timing and range as currency', () => {
  for (const magnet of [false,true]) {
    const hero = setup();
    hero.magnet = magnet;
    hero.inventory.length = 40;
    const drop = {x:200,y:0,tx:200,ty:0,t:0,amt:1};
    const card = {...drop,kind:'card',cardId:'chaos'};
    Object.assign(runtime.player,{x:0,y:0});
    runtime.groundLoot = [{...card},{...card},{...card,cardId:'doctor'},
      {...drop,kind:'currency',curId:'chaos'}, {...drop,kind:'item'}];
    for(let i=0;i<13;i++) assert.equal(updateGroundLoot(.02),false);
    assert.equal(runtime.groundLoot.length,4);
    assert.equal(runtime.groundLoot[0].amt,2);
    for(let i=0;i<50;i++) {
      updateGroundLoot(.02);
      assert.equal(hero.divinationCards.chaos || 0,hero.currencies.chaos * 2);
    }
    assert.equal(hero.currencies.chaos,Number(magnet));
    runtime.player.x=200;
    updateGroundLoot(.02);
    assert.deepEqual(hero.divinationCards,{chaos:2,doctor:1});
    assert.equal(hero.currencies.chaos,1);
    assert.deepEqual(runtime.groundLoot.map(l=>l.kind),['item']);
  }
});

test('wrong location and full bags preserve sets', () => {
  const hero = setup();
  hero.divinationCards = {doctor:8, cataclysm:13, chaos:1, [EXPEDITION_MEDIUM_CARD_ID]:5};
  hero.inventory.length = 40;
  hero.gemInventory.length = MAX_GEM_INVENTORY_SIZE;
  assert.ok(exchangeCard('doctor').error);
  assert.ok(exchangeCard('cataclysm').error);
  assert.ok(exchangeCard(EXPEDITION_MEDIUM_CARD_ID).error);
  runtime.mode = 'map';
  assert.ok(exchangeCard('chaos').error);
  assert.deepEqual(hero.divinationCards,{doctor:8,cataclysm:13,chaos:1,[EXPEDITION_MEDIUM_CARD_ID]:5});
});

test('quantity grants extra card rolls while a currency wish leaves them alone', t => {
  t.mock.method(Math,'random',()=>.02);
  const hero = setup();
  hero.level = 100;
  Object.assign(runtime,{mapTier:16,mode:'map',monsterLevel:83,mapStats:{iiq:0,iir:0,turbo:0},
    mapW:50,mapH:50,grid:new Uint8Array(2500).fill(1),enemies:[],effects:[]});
  function drops(iiq,wish) {
    runtime.groundLoot = [];
    runtime.mirage = wish ? {wish,guards:new Set()} : null;
    runtime.mapStats.iiq = iiq;
    killEnemy({x:500,y:500,rarity:'rare',mods:[],maxHp:100});
    return runtime.groundLoot.filter(l=>l.kind==='card').length;
  }
  assert.equal(drops(0),1);
  assert.equal(drops(100),2);
  assert.equal(drops(100,'currency'),2);
});

test('chase reveals cover new ground rewards once, including cards merged into older stacks', async t => {
  setup();
  const { on } = await load('events');
  const reveals = [];
  t.after(on('chase-drop', drop => reveals.push(drop)));
  runtime.groundLoot = [
    {kind:'card',cardId:'house',amt:4,t:1},
    {kind:'card',cardId:'house',amt:2},
    {kind:'card',cardId:'doctor'},
    {kind:'currency',curId:'mirror',amt:1},
    {kind:'currency',curId:'hinekora',amt:1},
    {kind:'currency',curId:'divine',amt:1},
    {kind:'item',item:{rarity:'unique',utier:0,name:'Voidforge',slot:'weapon',weaponType:'sword_2h'}},
    {kind:'item',item:{rarity:'unique',utier:1,name:'Other'}},
    {kind:'medium',gem:{mediumId:'rhythm',tier:2}},
    {kind:'gem',gem:{kind:'support',gemId:'empower'}},
    {kind:'gem',gem:{kind:'support',gemId:'faster_attacks'}}
  ].map(drop => ({x:200,y:200,tx:200,ty:200,t:0,...drop}));
  updateGroundLoot(.02);
  updateGroundLoot(.02);
  assert.equal(runtime.groundLoot[0].amt,6);
  assert.deepEqual(reveals.map(({icon}) => icon.src ?? icon), [
    {cardArt:cards.find(c => c.id === 'house').art}, 'mirror', 'hinekora',
    'assets/items/sword_2h.webp', 'rhythm', 'empower'
  ]);
  assert.deepEqual(reveals.map(drop => [drop.name, drop.count]), [
    ['House of Mirrors',2], ['Mirror of Kalandra',1], ["Hinekora's Lock",1],
    ['Voidforge',1], ['Activation Medium',1], ['Empower Support',1]
  ]);
});

test('Expedition-only card never rolls in global card pool', () => {
  for (const r of [0, 0.0001, 0.5, 0.999999]) {
    const seq = [0, r];
    const card = rollCard(() => seq.shift() ?? r);
    assert.ok(card);
    assert.notEqual(card.id, EXPEDITION_MEDIUM_CARD_ID);
  }
});

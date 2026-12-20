import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, r } from './brandTotemFixture.mjs';

const { gemDefinitions } = await load('state/gems');
const { ACTIVATION_MEDIUMS } = await load('data/supports');
const { gemArt } = await load('ui/gemArt');
const { landscapeId } = await load('render/terrain');

test('each gem and activation medium has distinct gold-set SVG artwork', () => {
  const sources = new Map();
  for (const [kind,defs] of Object.entries({...gemDefinitions,medium:ACTIVATION_MEDIUMS})) {
    for (const [id,def] of Object.entries(defs)) {
      const html = gemArt(id,def.color,kind);
      const src = html.match(/src="data:image\/svg\+xml,([^"]+)"/)?.[1];
      assert.ok(src,id);
      const svg = decodeURIComponent(src);
      assert.match(svg, /<path /);
      assert.doesNotMatch(svg, /undefined|NaN/);
      assert.ok(!sources.has(src),id+' duplicates '+sources.get(src));
      sources.set(src,id);
    }
  }
});

test('nested encounters use their own art and restore the Mirage theme on exit', () => {
  Object.assign(r,{mode:'map',biome:{id:'jungle_valley'},mirage:{},leagues:{}});
  assert.equal(landscapeId(),'mirage');
  for(const [key,theme] of [['overrealm','overrealm'],['inAbyssDepths','depths'],['inOutlawVault','vault']]){
    r[key]=true;
    assert.equal(landscapeId(),theme);
    r[key]=false;
    assert.equal(landscapeId(),'mirage');
  }
  r.mirage=null;
  assert.equal(landscapeId(),'jungle_valley');
  r.biome={id:'breach_domain'};
  assert.equal(landscapeId(),'breach_domain');
});

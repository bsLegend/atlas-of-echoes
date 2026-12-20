// Run after scripts/import-tree.py. Pass --lines to print every unparsed line with its source ID.
// These counts describe the parser only. Combat hooks and partially applied effects need behavior tests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
const source=read('instructions/skilltree-export-master/data.json');
const data=read('src/data/treeExport.json');
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false},optimizeDeps:{noDiscovery:true}});
try {
  const {tree,MASTERY_POOLS}=await server.ssrLoadModule('/src/data/passiveTreeLoader.ts');
  const {parseTreeStats}=await server.ssrLoadModule('/src/engine/treeStatParser.ts');
  const supported=new Set(source.classes.slice(1).flatMap(c=>c.ascendancies.map(a=>a.id)));
  const originals=Object.values(source.nodes).filter(n=>source.groups[n.group] && !source.groups[n.group].isProxy &&
    !n.isProxy && (!n.ascendancyName || supported.has(n.ascendancyName)));
  const ids=new Map(tree.map(n=>[n.id,n]));
  assert.equal(originals.length,ids.size);
  assert.equal(ids.size,tree.length);
  const links=new Map(tree.map(n=>[n.id,new Set()]));
  const spokes=new Map(tree.map(n=>[n.id,new Set()]));
  let curved=0,straight=0;
  for (const raw of originals) {
    const n=ids.get(raw.skill), group=source.groups[raw.group];
    assert.ok(n,raw.skill);
    assert.equal(n.asc,raw.ascendancyName??null);
    const count=source.constants.skillsPerOrbit[raw.orbit];
    const radius=source.constants.orbitRadii[raw.orbit];
    const angles=count===16 || count===40 ? Array.from({length:count-4},(_,i)=>360*i/(count-4))
      .concat([45,135,225,315]).sort((a,b)=>a-b) : null;
    const angle=(angles?angles[raw.orbitIndex]:360*raw.orbitIndex/count)*Math.PI/180;
    assert.ok(Math.abs(n.x-group.x-radius*Math.sin(angle))<1e-7,n.name);
    assert.ok(Math.abs(n.y-group.y+radius*Math.cos(angle))<1e-7,n.name);
    if (raw.isMastery) assert.deepEqual(data.pools[raw.name],raw.masteryEffects);
    for (const id of raw.out.map(Number)) {
      const other=ids.get(id);
      if (!other || n.asc!==other.asc) continue;
      if (n.type==='mastery' || other.type==='mastery') {
        const [m,b]=n.type==='mastery'?[n,other]:[other,n];
        if (b.type==='notable') spokes.get(m.id).add(b.id);
        continue;
      }
      if (!links.get(n.id).has(id)) {
        const peer=source.nodes[id];
        const arc=raw.orbit>0 && raw.group===peer.group && raw.orbit===peer.orbit;
        assert.equal(!!n.wheel && n.wheel===other.wheel,arc,n.name);
        if (arc) curved++; else straight++;
      }
      links.get(n.id).add(id);
      links.get(id).add(n.id);
    }
  }
  for (const n of tree) {
    assert.deepEqual(new Set(n.links),links.get(n.id));
    assert.deepEqual(new Set(n.clusterNotables),spokes.get(n.id));
  }
  console.log({nodes:ids.size,curved,straight,ascendancies:supported.size});
  const totals={}, unmatched=new Set();
  function audit(group,id,name,lines) {
    if (!lines.length) return;
    const excluded=/tincture|mana burn|weeping wounds/i.test([name,...lines].join(' '));
    const key=excluded?'excluded tinctures':group;
    const row=totals[key]??={total:0,empty:0,mixed:0};
    row.total++;
    const missing=lines.filter(line=>!Object.keys(parseTreeStats([line])).length);
    if (missing.length===lines.length) row.empty++;
    else if (missing.length) row.mixed++;
    if (excluded) return;
    for (const line of missing) {
      unmatched.add(line);
      if (process.argv.includes('--lines')) console.log(JSON.stringify({group,id,name,line}));
    }
  }
  for (const n of data.nodes) audit((n.asc?'asc ':'base ')+n.type,n.id,n.name,n.stats);
  for (const [name,pool] of Object.entries(data.pools)) for (const e of pool) {
    assert.equal(MASTERY_POOLS[name].effects.find(m=>m.id===String(e.effect)).desc,e.stats.join('\n'));
    audit('mastery',e.effect,name,e.stats);
  }
  console.table(totals);
  console.log('Distinct lines requiring hook review',unmatched.size);
} finally {
  await server.close();
}

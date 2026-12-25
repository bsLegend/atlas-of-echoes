// node tests/perf/campaignPacing.mjs <class> [route seed] [charts]
import { firstAtlasMap, journey } from '../campaignBot.mjs';
const [classId = 'ranger', seed = '0', charts = '6'] = process.argv.slice(2);
let k = Number(seed);
const { rows, stuck } = journey(classId, { route: () => k++ , charts: Number(charts), log: x => console.log(
  `${x.chart}${x.id} ${x.map.padEnd(19)} ${x.objective.padEnd(10)} m${x.mlvl} mobs ${String(x.mobs).padStart(3)} ${x.seconds.toFixed(0).padStart(4)}s low ${(x.low * 100).toFixed(0).padStart(3)}% deaths ${x.deaths} -> L${x.level} hp ${x.hp}`) });
const total = rows.reduce((n, x) => n + x.seconds, 0);
console.log(classId, 'cleared', rows.length, 'of 30,', (total / 60).toFixed(1), 'min', stuck ? 'STUCK ' + JSON.stringify(stuck) : '');
if (rows.length === 30) {
  const t1 = firstAtlasMap();
  console.log(`T1 map: ${t1.slain} of ${t1.of} slain in ${t1.seconds.toFixed(0)}s, low ${(t1.low * 100).toFixed(0)}%${t1.died ? ', died to ' + t1.killer : ''}`);
}
process.exit(0);

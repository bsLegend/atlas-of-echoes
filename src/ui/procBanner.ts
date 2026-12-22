// Artwork for the pactspirit proc banner: a rift that tears open along two
// constellation lines, with the spirit and its multiplier in orbit at either end.
const { PI, cos, sin } = Math;

const star = (x: number, y: number, r: number, at: number, cls = '') => {
  const k = r * .17;
  return `<path class="proc-star ${cls}" style="--at:${at}ms" d="M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z"/>`;
};
const dial = (cx: number, cy: number, r: number, count: number, major: number) => Array.from({ length: count }, (_, i) => {
  const a = i * 2 * PI / count, inner = r - (i % major ? 5 : 11);
  return `M${(cx + inner * cos(a)).toFixed(1)} ${(cy + inner * sin(a)).toFixed(1)}L${(cx + r * cos(a)).toFixed(1)} ${(cy + r * sin(a)).toFixed(1)}`;
}).join('');
const ruler = (y: number, side: number) => Array.from({ length: 43 }, (_, i) =>
  `M${410 + i * 9} ${y}v${side * (i % 7 ? 4 : 9)}`).join('');

// Star positions along each edge, from the spirit's ring to the multiplier's.
const upper = [[366, 52], [436, 33], [512, 50], [590, 17], [668, 44], [748, 26], [838, 55]];
const lower = [[366, 212], [448, 236], [530, 216], [612, 246], [694, 218], [770, 235], [838, 209]];
const line = (points: number[][]) => 'M' + points.map(p => p.join(' ')).join('L');

export function procBannerArt(mult: number) {
  const marks = mult >= 3 ? [-90, -128, -52] : [-112, -68];
  return `<svg viewBox="0 0 1200 264" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="procEdge"><stop stop-color="var(--metal)" stop-opacity="0"/><stop offset=".12" stop-color="var(--metal)"/><stop offset=".5" stop-color="#fff"/><stop offset=".88" stop-color="var(--metal)"/><stop offset="1" stop-color="var(--metal)" stop-opacity="0"/></linearGradient>
    </defs>
    <g class="proc-rails" stroke="url(#procEdge)">
      <path pathLength="1" stroke-width="2.4" d="M8 132L118 74H1082L1192 132"/>
      <path pathLength="1" stroke-width="2.4" d="M8 132.1L118 190H1082L1192 132.1"/>
      <path pathLength="1" d="M52 132L126 83H1074L1148 132"/>
      <path pathLength="1" d="M52 132.1L126 181H1074L1148 132.1"/>
    </g>
    <path class="proc-ruler" d="${ruler(74, -1)}${ruler(190, 1)}"/>
    <g class="proc-lines"><path pathLength="1" d="${line(upper)}"/><path pathLength="1" d="${line(lower)}"/></g>
    ${upper.map(([x, y], i) => star(x, y, i % 2 ? 11 : 7, 260 + i * 45)).join('')}
    ${lower.map(([x, y], i) => star(x, y, i % 2 ? 10 : 6, 290 + i * 45)).join('')}
    ${star(60, 132, 20, 180)}${star(1140, 132, 20, 180)}
    <g class="proc-orbit" style="transform-origin:276px 132px">
      <circle cx="276" cy="132" r="112"/><path d="${dial(276, 132, 112, 60, 5)}"/>
    </g>
    <g class="proc-orbit proc-counter" style="transform-origin:276px 132px">
      <circle cx="276" cy="132" r="121" stroke-dasharray="92 22 8 22"/><circle class="proc-planet" cx="397" cy="132" r="5"/><circle class="proc-planet" cx="190.4" cy="217.6" r="3.6"/>
    </g>
    <g class="proc-orbit proc-counter" style="transform-origin:942px 132px">
      <circle cx="942" cy="132" r="104"/><path d="${dial(942, 132, 104, 48, 4)}"/>
    </g>
    <g class="proc-orbit" style="transform-origin:942px 132px">
      <ellipse cx="942" cy="132" rx="118" ry="113" stroke-dasharray="120 30 6 30"/><circle class="proc-planet" cx="824" cy="132" r="4.6"/>
    </g>
    ${marks.map((a, i) => star(942 + 104 * cos(a * PI / 180), 132 + 104 * sin(a * PI / 180), mult >= 3 && !i ? 23 : 19, 430 + i * 70, 'proc-mark')).join('')}
    <circle class="proc-shock" cx="942" cy="132" r="80"/>
  </svg>`;
}

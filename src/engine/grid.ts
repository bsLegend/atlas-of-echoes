// Small helpers for square tile grids, shared by map generation and rendering.
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Exact distance from every cell of an n by n grid to the nearest cell that passes the test. */
export function distanceTo(n: number, test: (i: number) => boolean) {
  const far = 1e9, f = new Float64Array(n * n), g = new Float64Array(n), at = new Int32Array(n), edge = new Float64Array(n + 1);
  for (let i = 0; i < f.length; i++) f[i] = test(i) ? 0 : far;
  // Lower envelope of parabolas, one row or column at a time (Felzenszwalb and Huttenlocher).
  const sweep = (start: number, step: number) => {
    for (let i = 0; i < n; i++) g[i] = f[start + i * step];
    let k = 0;
    at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let x;
      while ((x = (g[q] + q * q - g[at[k]] - at[k] ** 2) / (2 * q - 2 * at[k])) <= edge[k]) k--;
      at[++k] = q; edge[k] = x; edge[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (edge[k + 1] < q) k++;
      f[start + q * step] = (q - at[k]) ** 2 + g[at[k]];
    }
  };
  for (let i = 0; i < n; i++) sweep(i, n);
  for (let i = 0; i < n; i++) sweep(i * n, 1);
  return f.map(Math.sqrt);
}

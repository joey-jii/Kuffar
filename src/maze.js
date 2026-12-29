const DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
export function makeMaze(n, seed) {
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const g = Array.from({ length: n }, () => Array(n).fill(1));
  const stack = [[1,1]]; g[1][1] = 0;
  while (stack.length) {
    const [x,y] = stack.at(-1);
    const next = DIRS.map(([a,b]) => [x+a*2, y+b*2, a, b]).filter(([i,j]) => g[j]?.[i] === 1 && i > 0 && j > 0);
    if (!next.length) { stack.pop(); continue; }
    const [i,j,a,b] = next[rnd() * next.length | 0];
    g[y+b][x+a] = g[j][i] = 0; stack.push([i,j]);
  }
  // open some extra walls so there are loops to escape through
  for (let y = 1; y < n-1; y++) for (let x = 1; x < n-1; x++)
    if (g[y][x] && (x + y) % 2 && rnd() < .08) g[y][x] = 0;
  return g;
}
export const neighbours = (g, x, y) => DIRS.map(([a,b]) => [x+a, y+b]).filter(([i,j]) => g[j][i] === 0);
export function bfs(g, [sx,sy]) {
  const n = g.length, dist = new Int32Array(n*n).fill(-1), prev = new Int32Array(n*n), q = [sy*n+sx];
  dist[q[0]] = 0;
  for (let h = 0; h < q.length; h++) for (const [x,y] of neighbours(g, q[h] % n, q[h] / n | 0)) {
    const k = y*n+x;
    if (dist[k] < 0) { dist[k] = dist[q[h]] + 1; prev[k] = q[h]; q.push(k); }
  }
  return { dist, prev, cells: q.map(k => [k % n, k / n | 0]) };
}
export function firstStep(g, from, to) {
  const n = g.length, { prev } = bfs(g, to), p = prev[from[1]*n + from[0]];
  return [p % n, p / n | 0];
}

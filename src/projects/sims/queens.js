import { C, dot, num, path, range, text, plot } from '../kit';

const N = 8;
const rnd = (n) => Math.floor(Math.random() * n);
const attack = (q, i, j) => q[i] === q[j] || Math.abs(q[i] - q[j]) === Math.abs(i - j);
export const cost = (q) => {
  let c = 0;
  for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) c += attack(q, i, j);
  return c;
};

// @core
const SOLVERS = {
  // Random move; accept a worse board with probability exp(−Δ/T)
  'Simulated annealing'(s) {
    const next = [...s.q];
    next[rnd(N)] = rnd(N);
    const delta = cost(next) - cost(s.q);
    if (delta <= 0 || Math.random() < Math.exp(-delta / s.T)) s.q = next;
    s.T = Math.max(0.35, s.T * 0.97);
  },
  // Best single move; when stuck, sidestep the most attacked queen, then shake a few
  'Hill climbing'(s) {
    let best = cost(s.q), move = null;
    for (let i = 0; i < N; i++) for (let c = 0; c < N; c++) {
      const v = cost(s.q.with(i, c));
      if (v < best) { best = v; move = [i, c]; }
    }
    if (!move) {
      const hits = s.q.map((_, i) => s.q.filter((_, j) => j !== i && attack(s.q, i, j)).length);
      move = [hits.indexOf(Math.max(...hits)), rnd(N)];
      for (let k = rnd(4); k >= 0; k--) s.q = s.q.with(rnd(N), rnd(N));
    }
    s.q = s.q.with(...move);
  },
  // Place row by row, back up at the first dead end
  'Depth-first search'(s) {
    const row = s.q.length;
    for (let c = s.from; c < N; c++) {
      if (s.q.every((v, i) => v !== c && Math.abs(v - c) !== row - i)) { s.q = [...s.q, c]; s.from = 0; return; }
    }
    s.from = s.q.at(-1) + 1;
    s.q = s.q.slice(0, -1);
  },
};
// @end
const NAMES = Object.keys(SOLVERS), RATE = [60, 5, 24];
export { SOLVERS, NAMES };

const fresh = ({ algo }) => ({ algo, q: algo === 2 ? [] : range(N, () => rnd(N)), T: 1.6, from: algo === 2 ? rnd(N) : 0, moves: 0, wait: 0.4, log: [] });
const solved = (s) => s.q.length === N && cost(s.q) === 0;
export { fresh, solved };

function crown(ctx, x, y, u, color) {
  path(ctx, [[-0.3, 0.26], [-0.36, -0.16], [-0.17, 0.04], [0, -0.3], [0.17, 0.04], [0.36, -0.16], [0.3, 0.26]].map(([a, b]) => [x + a * u, y + b * u]), { close: true, fill: color, color: C.bg, width: 1.5 });
}

export default {
  controls: [{ key: 'algo', label: 'Solver', type: 'choice', options: NAMES, value: 0 }],
  create: fresh,
  step(s, dt, p) {
    if (s.algo !== p.algo) Object.assign(s, fresh(p));
    s.wait -= dt;
    while (s.wait <= 0) {
      if (solved(s)) { Object.assign(s, fresh(p)); return; }
      SOLVERS[NAMES[s.algo]](s);
      s.moves++;
      s.log.push(s.algo === 2 ? s.q.length : cost(s.q));
      s.wait += solved(s) ? 2.5 : 1 / RATE[s.algo];
    }
  },
  draw(ctx, W, Ht, s, _, { thumb, ptr }) {
    const small = !thumb && W < 560;
    const size = thumb ? Ht - 8 : small ? Math.min(W - 8, Ht * 0.66) : Ht - 12, u = size / N;
    const wide = thumb && W > 150; // room for the count beside the board
    const x0 = wide ? 6 : thumb || small ? (W - size) / 2 : 4, y0 = thumb ? 4 : 6;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#34373b' : '#4a4e53';
      ctx.fillRect(x0 + c * u, y0 + r * u, u + 0.5, u + 0.5);
    }
    const at = (i) => [x0 + (s.q[i] + 0.5) * u, y0 + (i + 0.5) * u];
    const hit = new Set();
    for (let i = 0; i < s.q.length; i++) for (let j = i + 1; j < s.q.length; j++) {
      if (!attack(s.q, i, j)) continue;
      hit.add(i); hit.add(j);
      path(ctx, [at(i), at(j)], { color: C.rose, width: 2, alpha: 0.7 });
    }
    const ok = solved(s);
    s.q.forEach((_, i) => crown(ctx, ...at(i), u, hit.has(i) ? C.rose : ok ? C.ice : C.card));
    if (wide) {
      text(ctx, ok ? '✓' : String(cost(s.q)), (x0 + size + W) / 2, Ht / 2 + 4, { size: 28, color: ok ? C.ice : C.ink, align: 'center' });
      text(ctx, ok ? 'solved' : cost(s.q) === 1 ? 'attack' : 'attacks', (x0 + size + W) / 2, Ht / 2 + 24, { size: 11, align: 'center' });
    }
    if (thumb) return;
    const right = small ? { x: 0, y: size + 14, w: W, h: Ht - size - 14 } : { x: size + 20, y: 40, w: W - size - 20, h: Ht * 0.6 };
    if (!small) text(ctx, ok ? `Solved in ${s.moves} moves` : `Move ${s.moves}`, right.x + 6, 24, { color: C.ink, size: 14 });
    const n = Math.max(20, s.log.length), dfs = s.algo === 2;
    const f = plot(ctx, right, {
      xd: [0, n], yd: [0, dfs ? 8.5 : Math.max(8, ...s.log)], xt: [0, n], yt: [0, 4, 8], fx: num(0), fy: num(0), ptr,
      title: small ? `${ok ? 'Solved in' : 'Move'} ${s.moves}` : dfs ? 'Queens placed' : 'Attacking pairs',
      series: [{ name: small ? (dfs ? 'placed' : 'attacks') : '', color: C.ice, xs: range(s.log.length, (i) => i + 1), ys: s.log }],
    });
    if (s.log.length) dot(ctx, f.X(s.log.length), f.Y(s.log.at(-1)), 4, C.ice);
  },
};

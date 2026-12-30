import { C, eigSym, num, plot, range, sci, text } from '../kit';

const FS = 24000, M = 25;
const rad = (f) => (2 * Math.PI * f) / FS;
const BANDS = [[0, 4000], [5000, 7000], [7500, 8500], [9000, 12000]].map((b) => b.map(rad));
const [PASS, , RAMP] = BANDS;
const cosInt = (n, a, b) => (n === 0 ? b - a : (Math.sin(n * b) - Math.sin(n * a)) / n);

// Augmented matrix Qt = [Q p; pᵀ d], every integral in closed form
const Qt = (() => {
  const Q = range(M + 1, (i) => range(M + 1, (j) => BANDS.reduce((s, [a, b]) => s + 0.5 * (cosInt(i - j, a, b) + cosInt(i + j, a, b)), 0)));
  const [r1, r2] = RAMP, al = 1 / (r2 - r1);
  const wcos = (k, w) => (k ? (Math.cos(k * w) + k * w * Math.sin(k * w)) / (k * k) : (w * w) / 2);
  const p = range(M + 1, (k) => cosInt(k, ...PASS) + al * (wcos(k, r2) - wcos(k, r1)) - al * r1 * cosInt(k, r1, r2));
  const d = PASS[1] + (r2 - r1) / 3;
  return [...Q.map((row, i) => [...row, p[i]]), [...p, d]];
})();

const dotp = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

// @core
// Minimum eigenvector of Qt, restricted to the null space of the notches
function design(notches) {
  const n = M + 2;
  const E = notches.map((f) => range(n, (k) => (k <= M ? Math.cos(k * rad(f)) : 0)));
  const basis = [];
  for (const v of [...E, ...range(n, (i) => range(n, (j) => +(i === j)))]) {
    let u = [...v];
    for (let pass = 0; pass < 2; pass++) for (const b of basis) { const c = dotp(u, b); u = u.map((x, i) => x - c * b[i]); }
    const len = Math.sqrt(dotp(u, u));
    if (len > 1e-7 && basis.length < n) basis.push(u.map((x) => x / len));
  }
  const B = basis.slice(E.length); // orthonormal null space

  const QB = B.map((b) => Qt.map((row) => dotp(row, b)));
  const { values, vectors } = eigSym(B.map((b) => QB.map((q) => dotp(b, q))));
  const m = values.indexOf(Math.min(...values));
  const a = range(n, (i) => B.reduce((s, b, j) => s + b[i] * vectors[j][m], 0));
  return { a: a.slice(0, M + 1).map((v) => -v / a[M + 1]), lambda: values[m] };
}
// @end

export { design, Qt };
export const amp = (a, f) => a.reduce((s, v, k) => s + v * Math.cos(k * rad(f)), 0);

const F = range(361, (i) => (i * FS) / 720);
const KHZ = F.map((f) => f / 1000);
const D = [[[0, 1], [4, 1]], [[5, 0], [7, 0]], [[7.5, 0], [8.5, 1]], [[9, 0], [12, 0]]];
const OPTIONS = ['Sweep a notch', 'Report: 4.5 and 8 kHz', 'No notches'];

export default {
  controls: [{ key: 'mode', label: 'Notches', type: 'choice', options: OPTIONS, value: 0 }],
  create: () => ({ t: 0, key: '' }),
  step(s, dt) { s.t += dt; },
  draw(ctx, W, Ht, s, { mode }, { thumb, ptr }) {
    const moving = Math.round((8000 + 3300 * Math.sin(s.t * 0.45)) / 25) * 25;
    const notches = mode === 2 ? [] : [4500, mode === 1 ? 8000 : moving].filter((f, i) => !i || Math.abs(f - 4500) > 100);
    if (s.key !== notches.join()) {
      s.key = notches.join();
      const { a, lambda } = design(notches);
      s.A = F.map((f) => amp(a, f));
      s.lambda = lambda;
    }
    const f = plot(ctx, { x: 0, y: 0, w: W, h: Ht }, {
      xd: [0, 12], yd: [-0.35, 1.35], xt: [0, 2, 4, 6, 8, 10, 12], yt: [0, 0.5, 1], fx: num(1, ' kHz'), fy: num(2), ptr, thumb, title: W > 480 ? 'Amplitude A(ω)' : '',
      marks: notches.map((n) => n / 1000),
      series: [
        ...D.map((seg, i) => ({ name: i ? '' : 'desired', color: C.gold, dash: [6, 4], xs: seg.map((q) => q[0]), ys: seg.map((q) => q[1]) })),
        { name: 'designed', color: C.ice, xs: KHZ, ys: s.A },
      ],
    });
    for (const n of notches) {
      ctx.beginPath(); ctx.arc(f.X(n / 1000), f.Y(0), thumb ? 4 : 6, 0, 2 * Math.PI);
      ctx.fillStyle = C.rose; ctx.fill(); ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.stroke();
    }
    if (!thumb) text(ctx, `smallest eigenvalue ${sci(s.lambda, 2)}`, f.p.x + f.p.w - 4, f.p.y + f.p.h - 8, { align: 'right' });
  },
};

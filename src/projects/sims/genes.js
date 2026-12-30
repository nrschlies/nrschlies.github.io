import data from '../data/genes.json';
import { C, clamp, dot, ease, lerp, num, path, plot, range, text } from '../kit';

// @core
// Chebyshev graph filter: x = 2λ/λmax − 1,  H(λ) = Σ h_k T_k(x)
function response(h, lam, lamMax) {
  const x = (2 * lam) / lamMax - 1;
  let [a, b] = [1, x];
  let H = h[0] + h[1] * x;
  for (let k = 2; k < h.length; k++) {
    [a, b] = [b, 2 * x * b - a];
    H += h[k] * b;
  }
  return H;
}
// @end

const N = data.y.length;
const lam = range(120, (i) => (i / 119) * data.lamMax);
const H = lam.map((l) => response(data.h, l, data.lamMax));
const target = lam.map((l) => Math.exp(-2 * l));

export default {
  controls: [{ key: 'cls', label: 'Cell type', type: 'choice', options: data.classes, value: 4 }],
  create: () => ({ t: 0 }),
  step(s, dt) { s.t = (s.t + dt) % 10; },
  draw(ctx, W, Ht, s, { cls }, { thumb, ptr }) {
    // hold raw 3 s, move 2 s, hold filtered 3 s, move back 2 s
    const u = s.t;
    const m = ease(u < 3 ? 0 : u < 5 ? (u - 3) / 2 : u < 8 ? 1 : (10 - u) / 2);
    const side = !thumb && W > 600;
    const w = side ? W * 0.6 : W;
    const h = side || thumb ? Ht : Ht - 20;
    const k = Math.min(w, h * 1.15) / 3.3;
    const put = (i) => {
      const x = lerp(data.raw[2 * i], data.flt[2 * i], m) / 100;
      const y = lerp(data.raw[2 * i + 1], data.flt[2 * i + 1], m) / 100;
      return [w / 2 + x * k * (thumb ? 1.5 : 1.05), h / 2 + (thumb ? 0 : 10) - y * k * 0.95];
    };
    for (const pass of [0, 1]) {
      ctx.globalAlpha = pass ? 0.9 : 0.55;
      for (let i = 0; i < N; i++) {
        if ((data.y[i] === cls) !== !!pass) continue;
        const [x, y] = put(i);
        dot(ctx, x, y, pass ? 2 : 1.5, pass ? C.ice : C.faint);
      }
    }
    ctx.globalAlpha = 1;
    if (thumb) return;
    text(ctx, m === 0 ? 'No filter' : m === 1 ? 'GRN filter' : 'filtering…', 8, 18, { color: C.ink, size: 13 });
    if (side) {
      const b = { x: w + 6, y: Ht * 0.16, w: W - w - 6, h: Ht * 0.62 };
      const f = plot(ctx, b, {
        xd: [0, data.lamMax], yd: [0, 1.05], xt: [0, 0.5, 1, 1.5], yt: [0, 0.5, 1], fx: num(1), fy: num(2), ptr,
        series: [
          { name: 'target', color: C.gold, xs: lam, ys: target, dash: [5, 4] },
          { name: 'H(λ)', color: C.ice, xs: lam, ys: H.map((v) => lerp(1, v, m)) },
        ],
      });
      text(ctx, 'graph frequency λ', f.p.x + f.p.w / 2, clamp(b.y + b.h + 12, 0, Ht - 4), { align: 'center' });
      path(ctx, [[w - 4, 30], [w - 4, Ht - 10]], { color: C.edge, width: 1 });
    }
  },
};

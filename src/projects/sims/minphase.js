import data from '../data/minphase.json';
import { C, clamp, dot, num, path, plot, range, text } from '../kit';

const { b, g, z0, z1, keep } = data;
const FS = 20;

// @core
// A pulse through each filter: same magnitude shape, half the taps
const convolve = (h, x) =>
  x.map((_, n) => h.reduce((s, c, k) => s + c * (x[n - k] ?? 0), 0));
// @end

const x = range(80, (n) => (n >= 8 && n < 30 ? 1 : 0));
const yb = convolve(b, x), yg = convolve(g, x), ns = range(80);
const peakGain = Math.abs(g.reduce((s, v) => s + v, 0)) || 1;
const F = range(200, (i) => (i * FS) / 400);
const mag = (h) => F.map((f) => {
  let re = 0, im = 0;
  h.forEach((v, k) => { const w = (2 * Math.PI * f * k) / FS; re += v * Math.cos(w); im -= v * Math.sin(w); });
  return Math.hypot(re, im);
});
const Hb = mag(b), Hg = mag(g);
const STEPS = ['1. Equiripple zeros', '2. Lift: pairs meet on the circle', '3. Keep inside, halve the pairs'];

export default {
  controls: [],
  create: () => ({ t: 0 }),
  step(s, dt) { s.t = (s.t + dt) % 14; },
  draw(ctx, W, Ht, s, _, { thumb, ptr }) {
    const stage = s.t < 3 ? 0 : s.t < 6 ? 1 : 2;
    const small = !thumb && W < 600;
    const size = thumb ? Math.min(W * 0.42, Ht) : small ? Ht * 0.45 : Math.min(W * 0.42, Ht - 40);
    const cx = small ? W / 2 : size / 2 + 4, cy = small ? size / 2 + 22 : Ht / 2 + (thumb ? 0 : 10), r = size / 3.4;
    path(ctx, range(61, (i) => [cx + r * Math.cos((i * Math.PI) / 30), cy + r * Math.sin((i * Math.PI) / 30)]), { color: C.faint, width: 1 });
    const zeros = stage === 0 ? z0 : stage === 1 ? z1 : keep;
    const fade = stage === 2 ? clamp(1 - (s.t - 6) / 1.5, 0, 1) : 0;
    ctx.globalAlpha = fade;
    if (fade) z1.forEach(([u, v]) => dot(ctx, cx + r * u, cy - r * v, 4, null, C.rose));
    ctx.globalAlpha = 1;
    zeros.forEach(([u, v]) => dot(ctx, cx + r * u, cy - r * v, thumb ? 2.5 : 4, null, stage === 2 || u * u + v * v < 1.02 ? C.ice : C.rose));
    if (!thumb) text(ctx, STEPS[stage], small ? W / 2 : 4, 14, { color: C.ink, align: small ? 'center' : 'left' });

    const right = small ? { x: 0, w: W } : { x: size + 14, w: W - size - 14 };
    const y0 = small ? size + 34 : 0, h = (Ht - y0) / 2;
    const n = Math.floor(clamp((s.t - 6) * 14, 2, 80));
    const on = stage === 2;
    if (!thumb) plot(ctx, { ...right, y: y0, h }, {
      xd: [0, 10], yd: [0, 1.15], xt: [0, 4, 8], yt: [0, 0.5, 1], fx: num(1, ' kHz'), fy: num(2), ptr, title: 'Magnitude',
      series: [{ name: 'M = 36', color: C.rose, xs: F, ys: Hb }, { name: 'M = 18', color: C.ice, xs: F, ys: on ? Hg : [] }],
    });
    const box = thumb ? { ...right, y: 0, h: Ht } : { ...right, y: y0 + h, h };
    plot(ctx, box, {
      xd: [0, 79], yd: [-0.3, 1.45], xt: [0, 20, 40, 60], yt: [0, 1], fx: (v) => `${Math.round(v)}`, fy: num(2), ptr, thumb, title: 'Pulse out (samples)',
      series: [
        { name: '', color: C.faint, width: 1, xs: ns, ys: x },
        { name: '', color: C.rose, xs: ns, ys: thumb ? yb : yb.slice(0, on ? n : 0) },
        { name: '', color: C.ice, xs: ns, ys: (thumb ? yg : yg.slice(0, on ? n : 0)).map((v) => v / peakGain) },
      ],
    });
  },
};

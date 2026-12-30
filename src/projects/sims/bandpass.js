import { C, dot, num, plot, range, text } from '../kit';

// @core
// Op-amp stages at their design values: C = 0.1 µF, gain 1 + R'/R sets the damping
const CAP = 0.1e-6;
const STAGES = [
  { type: 'high', R: 800, order: 1, K: 1 },
  { type: 'high', R: 800, order: 2, K: 1 + 5.1 / 5.1 },
  { type: 'low', R: 550, order: 1, K: 1 },
  { type: 'low', R: 550, order: 2, K: 1 + 8 / 5.1 },
  { type: 'low', R: 550, order: 2, K: 1 + 3.8 / 5.1 },
  { type: 'low', R: 550, order: 2, K: 1 + 1 / 5.1 },
];

// Complex gain [re, im] of one stage at frequency f
function gain({ type, R, order, K }, f) {
  const w = 2 * Math.PI * f * R * CAP; // f relative to the stage cut-off
  const den = order === 1 ? [1, w] : [1 - w * w, (3 - K) * w]; // 2ζ = 3 − K
  const top = type === 'low' ? [K, 0] : order === 1 ? [0, w] : [-K * w * w, 0];
  const d = den[0] ** 2 + den[1] ** 2;
  return [(top[0] * den[0] + top[1] * den[1]) / d, (top[1] * den[0] - top[0] * den[1]) / d];
}
// @end

export const total = (f, upto = STAGES.length) => STAGES.slice(0, upto).reduce(([a, b], s) => { const [c, d] = gain(s, f); return [a * c - b * d, a * d + b * c]; }, [1, 0]);
const F = range(300, (i) => 300 * (10000 / 300) ** (i / 299));
export const PEAK = Math.max(...F.map((f) => Math.hypot(...total(f))));
export const rel = (f) => 20 * Math.log10(Math.hypot(...total(f)) / PEAK);
const LX = F.map((f) => Math.log10(f));
const FULL = F.map(rel);
const STAGE_DB = STAGES.map((s) => { const v = F.map((f) => Math.hypot(...gain(s, f))); const m = Math.max(...v); return v.map((q) => 20 * Math.log10(q / (s.order === 1 ? m : s.K))); });
const khz = (v) => `${(10 ** v / 1000).toFixed(2)} kHz`;

export default {
  controls: [{ key: 'view', label: 'Show', type: 'choice', options: ['Whole filter', 'Each stage'], value: 0 }],
  create: () => ({ t: 1.2, ph: 0 }),
  step(s, dt) {
    s.t += dt;
    s.f = 300 * (10000 / 300) ** (0.5 - 0.5 * Math.cos(s.t * 0.5));
    s.ph += dt * 4;
  },
  draw(ctx, W, Ht, s, { view }, { thumb, ptr }) {
    const f = s.f ?? 2400, h = thumb ? Ht : Ht * 0.62;
    const p = plot(ctx, { x: 0, y: 0, w: W, h }, {
      xd: [Math.log10(300), 4], yd: [-60, 12], xt: [500, 1000, 2500, 5000].map(Math.log10), yt: [-60, -40, -20, 0], fx: khz, fy: num(0), thumb, ptr, title: W > 460 ? 'Gain, dB from peak' : 'Gain (dB)',
      marks: thumb ? [] : [909, 2000, 2900, 4091].map(Math.log10),
      series: [
        ...(view ? STAGE_DB.map((ys, i) => ({ name: i ? '' : 'one stage', color: C.muted, width: 1.25, xs: LX, ys })) : []),
        { name: 'cascade', color: C.ice, xs: LX, ys: FULL },
      ],
    });
    dot(ctx, p.X(Math.log10(f)), p.Y(Math.max(-60, rel(f))), thumb ? 4 : 6, C.rose);
    if (thumb) return;
    const [re, im] = total(f).map((v) => v / PEAK);
    const xs = range(240), cyc = (n) => (n / 240) * (f / 500) * 2 * Math.PI - s.ph;
    const q = plot(ctx, { x: 0, y: h, w: W, h: Ht - h }, {
      xd: [0, 239], yd: [-1.25, 1.25], yt: [0], fy: num(2), title: '', ptr: null,
      series: [
        { name: 'in', color: C.gold, width: 1.5, xs, ys: xs.map((n) => Math.sin(cyc(n))) },
        { name: 'out', color: C.ice, xs, ys: xs.map((n) => re * Math.sin(cyc(n)) + im * Math.cos(cyc(n))) },
      ],
    });
    text(ctx, `${(f / 1000).toFixed(2)} kHz`, q.p.x, h + 14, { color: C.ink, size: 13 });
  },
};

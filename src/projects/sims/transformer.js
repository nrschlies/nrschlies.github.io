import { arrow, C, dot, num, plot, range, text } from '../kit';

const V = 7967, IMAX = 4.184, R = 6.94, X = 24.7;

// @core
// Primary voltage needed to hold rated secondary voltage: Vp = Vs + (R + jX) I
function regulation(amps, pf) {
  const phi = Math.sign(pf) * Math.acos(Math.abs(pf)); // pf < 0 means leading
  const i = [amps * Math.cos(phi), -amps * Math.sin(phi)];
  const drop = [R * i[0] - X * i[1], R * i[1] + X * i[0]];
  return { i, drop, percent: (Math.hypot(V + drop[0], drop[1]) / V - 1) * 100 };
}
// @end
export { regulation };

const PF = [['0.85 lagging', 0.85, C.rose], ['unity', 1, C.gold], ['0.85 leading', -0.85, C.ice]];
const A = range(60, (i) => (i / 59) * IMAX);
const CURVES = PF.map(([, pf]) => A.map((a) => regulation(a, pf).percent));

export default {
  controls: [{ key: 'pf', label: 'Power factor', type: 'choice', options: PF.map((p) => p[0]), value: 0 }],
  create: () => ({ t: 1.5 }),
  step(s, dt) { s.t += dt; },
  draw(ctx, W, Ht, s, { pf }, { thumb, ptr }) {
    const amps = IMAX * (0.5 - 0.5 * Math.cos(s.t * 0.7));
    const { i, drop, percent } = regulation(amps, PF[pf][1]);
    const small = !thumb && W < 600;
    const w = small || thumb ? W : W * 0.48, h = small ? Ht * 0.45 : Ht;
    const L = w * 0.6, o = [thumb ? 14 : 20, h * 0.6];
    const tip = [o[0] + L, o[1]], end = [tip[0] + (drop[0] / V) * L * 20, tip[1] - (drop[1] / V) * L * 20];
    arrow(ctx, o, end, C.gold);
    arrow(ctx, o, tip, C.ice);
    arrow(ctx, tip, end, C.rose);
    arrow(ctx, o, [o[0] + (i[0] / IMAX) * L * 0.5, o[1] - (i[1] / IMAX) * L * 0.5], C.ink, 2);
    if (thumb) return;
    text(ctx, 'Phasors, impedance drop ×20', 8, 16);
    text(ctx, 'Vs', o[0] + L * 0.62, o[1] + 17, { color: C.ink });
    text(ctx, 'ZI', end[0] + 6, (end[1] + tip[1]) / 2, { color: C.ink });
    text(ctx, 'Vp', (o[0] + end[0]) / 2, (o[1] + end[1]) / 2 - 8, { color: C.ink, align: 'right' });
    if (amps > 0.6) text(ctx, 'I', o[0] + (i[0] / IMAX) * L * 0.5 + 6, o[1] - (i[1] / IMAX) * L * 0.5 + (pf === 2 ? -4 : 14), { color: C.ink });
    const f = plot(ctx, small ? { x: 0, y: h, w: W, h: Ht - h } : { x: w, y: 0, w: W - w, h: Ht }, {
      xd: [0, IMAX], yd: [-0.6, 1.2], xt: [0, 1, 2, 3, 4], yt: [-0.5, 0, 0.5, 1], fx: num(1, ' A'), fy: num(1, '%'), ptr, title: '',
      series: PF.map(([name, , color], k) => ({ name: name.replace('0.85 ', ''), color, xs: A, ys: CURVES[k] })),
    });
    dot(ctx, f.X(amps), f.Y(percent), 6, PF[pf][2]);
    text(ctx, `regulation ${num(2, '%')(percent)}`, f.p.x + 6, f.Y(0.75), { color: C.ink });
  },
};

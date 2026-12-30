import { C, gauss, num, path, plot, text } from '../kit';

const mul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const conj = ([w, x, y, z]) => [w, -x, -y, -z];
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const toWorld = (q, v) => mul(mul(q, [0, ...v]), conj(q)).slice(1);
const toBody = (q, v) => mul(mul(conj(q), [0, ...v]), q).slice(1);

const UP = [0, 0, 1], FIELD = unit([1, 0, -1.6]);
const DT = 0.01, BIAS = [0.09, -0.07, 0.12];

// @core
// Madgwick-style fusion: integrate the gyro, then nudge the quaternion
// down the error gradient toward measured gravity and magnetic north.
function fuse(q, gyro, acc, mag, beta) {
  const ea = cross(unit(acc), toBody(q, UP));
  const em = cross(unit(mag), toBody(q, FIELD));
  const e = unit(ea.map((v, i) => v + em[i]));
  const dq = mul(q, [0, ...gyro.map((w, i) => 0.5 * w + beta * e[i])]);
  return unit(q.map((v, i) => v + dq[i] * DT));
}
// @end

const rate = (t) => [1.1 * Math.sin(0.9 * t), 0.9 * Math.sin(1.3 * t + 1), 0.7 * Math.cos(0.6 * t)];
const angle = (a, b) => (360 / Math.PI) * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0))));
const fresh = () => ({ t: 0, q: [1, 0, 0, 0], gy: [1, 0, 0, 0], fu: [1, 0, 0, 0], log: { t: [], gy: [], fu: [] } });

const BOX = [[-1, -0.62, -0.12], [1, -0.62, -0.12], [1, 0.62, -0.12], [-1, 0.62, -0.12], [-1, -0.62, 0.12], [1, -0.62, 0.12], [1, 0.62, 0.12], [-1, 0.62, 0.12]];
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

function board(ctx, cx, cy, r, q, color, ghost) {
  const pts = BOX.map((v) => {
    const [x, y, z] = toWorld(q, v);
    return [cx + r * (x * 0.9 - y * 0.44), cy - r * (z * 0.88 + (x * 0.44 + y * 0.9) * 0.42)];
  });
  if (!ghost) path(ctx, [4, 5, 6, 7].map((i) => pts[i]), { width: 0, close: true, fill: color, alpha: 0.35 });
  for (const [a, b] of EDGES) path(ctx, [pts[a], pts[b]], { color, width: ghost ? 1.5 : 2, dash: ghost ? [4, 3] : [] });
}

export default {
  controls: [{ key: 'beta', label: 'Fusion gain β', type: 'range', min: 0, max: 1, step: 0.05, value: 0.3, fmt: num(2) }],
  create: fresh,
  step(s, dt, { beta }) {
    for (let n = Math.round(dt / DT) || 1; n > 0; n--) {
      if (s.t > 30) Object.assign(s, fresh());
      const w = rate(s.t);
      s.q = unit(mul(s.q, [1, ...w.map((v) => (v * DT) / 2)]));
      const gyro = w.map((v, i) => v + BIAS[i] + 0.05 * gauss());
      const acc = toBody(s.q, UP).map((v) => v + 0.06 * gauss());
      const mag = toBody(s.q, FIELD).map((v) => v + 0.06 * gauss());
      s.gy = unit(mul(s.gy, [1, ...gyro.map((v) => (v * DT) / 2)]));
      s.fu = fuse(s.fu, gyro, acc, mag, beta);
      s.t += DT;
      if (Math.round(s.t / DT) % 10 === 0) {
        s.log.t.push(s.t); s.log.gy.push(angle(s.q, s.gy)); s.log.fu.push(angle(s.q, s.fu));
      }
    }
  },
  draw(ctx, W, Ht, s, _, { thumb, ptr }) {
    const top = thumb ? Ht : Ht * 0.56;
    const r = Math.min(W / 5.2, top * (thumb ? 0.32 : 0.42)), y = top * (thumb ? 0.4 : 0.54);
    [[0.27, s.gy, C.rose, 'Gyro only'], [0.73, s.fu, C.ice, 'Fused, 9 axes']].forEach(([f, q, color, name]) => {
      board(ctx, W * f, y, r, s.q, C.muted, true);
      board(ctx, W * f, y, r, q, color);
      if (!thumb) text(ctx, name, W * f, 16, { color: C.ink, align: 'center' });
    });
    if (thumb) {
      text(ctx, 'simulation', 10, 16, { size: 11, color: C.faint });
      const size = W > 420 ? 1 : 0.8;
      [[0.27, s.log.gy, 'gyro only'], [0.73, s.log.fu, 'sensor fusion']].forEach(([f, log, name]) => {
        text(ctx, `${Math.round(log.at(-1) ?? 0)}° off`, W * f, Ht - 28, { size: 22 * size, color: C.ink, align: 'center' });
        text(ctx, name, W * f, Ht - 10, { size: 13 * size, align: 'center' });
      });
      return;
    }
    plot(ctx, { x: 0, y: top, w: W, h: Ht - top }, {
      xd: [0, 30], yd: [0, 185], xt: [0, 10, 20, 30], yt: [0, 90, 180], fx: num(0, ' s'), fy: num(0, '°'), ptr, title: W > 480 ? 'Orientation error' : 'Error',
      series: [{ name: 'gyro only', color: C.rose, xs: s.log.t, ys: s.log.gy }, { name: 'fused', color: C.ice, xs: s.log.t, ys: s.log.fu }],
    });
  },
};

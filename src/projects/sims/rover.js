import { C, clamp, dot, path, range, text } from '../kit';

const WX = 100, WY = 52;
const TRACK = range(400, (i) => {
  const t = (i / 400) * 2 * Math.PI;
  return [50 + 38 * Math.cos(t), 26 + 17 * Math.sin(t) + 4 * Math.sin(2 * t)];
});
const onLine = (x, y) => TRACK.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 1.6);
const EYES = [-2, -1, 0, 1, 2]; // five IR sensors across the bumper
const ROCKS = [[], [[30, 18, 4], [62, 36, 5], [74, 14, 4], [16, 40, 3]], [[...TRACK[115], 3], [...TRACK[300], 3]]];

const eyes = (s) => EYES.map((k) => {
  const c = Math.cos(s.h), n = Math.sin(s.h);
  return [s.x + 4 * c - k * 1.3 * n, s.y + 4 * n + k * 1.3 * c];
});

// Distance the ultrasonic sensor reports along direction `h`
function ping(s, h, rocks, walls) {
  const c = Math.cos(h), n = Math.sin(h);
  let d = 60;
  for (const [x, y, r] of rocks) {
    const dx = x - s.x, dy = y - s.y, along = dx * c + dy * n, off = Math.abs(dy * c - dx * n);
    if (along > 0 && off < r + 3) d = Math.min(d, along - r);
  }
  if (walls) d = Math.min(d, c > 0 ? (WX - s.x) / c : -s.x / (c || 1e-9), n > 0 ? (WY - s.y) / n : -s.y / (n || 1e-9));
  return d;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// @core
// Follow the line; back up when it is lost; steer around whatever is ahead
function drive(s, mode, rocks) {
  const seen = eyes(s).map(([x, y]) => mode !== 1 && onLine(x, y));
  const ahead = ping(s, s.h, rocks, mode === 1);
  s.seen = seen;
  s.ahead = ahead;

  if (mode === 1) {
    if (s.turn && ahead > 16) s.turn = 0;
    if (!s.turn && ahead < 9) s.turn = ping(s, s.h + 0.8, rocks, true) > ping(s, s.h - 0.8, rocks, true) ? 1 : -1;
    return s.turn ? [0.15, 2.4 * s.turn] : [1, 0];
  }
  if (s.around) {
    const [x, y, r] = s.around;
    const out = Math.atan2(s.y - y, s.x - x), gap = Math.hypot(s.x - x, s.y - y) - (r + 5.5);
    s.swept += Math.abs(wrap(out - s.last));
    s.last = out;
    if (s.swept > 2 && onLine(s.x, s.y)) { s.around = null; s.merge = out; }
    const want = out + s.dir * (Math.PI / 2 + clamp(gap * 0.25, -1, 1));
    const err = wrap(want - s.h);
    return [Math.max(0.05, 0.9 * Math.cos(err)), 4 * err];
  }
  if (s.merge !== undefined) { // back on the line: face away from the obstacle
    const err = wrap(s.merge - s.h);
    if (Math.abs(err) < 0.3) s.merge = undefined;
    else return [0.1, 4 * Math.sign(err)];
  }
  if (ahead < 5) {
    s.around = rocks.reduce((a, b) => (Math.hypot(a[0] - s.x, a[1] - s.y) < Math.hypot(b[0] - s.x, b[1] - s.y) ? a : b));
    s.last = Math.atan2(s.y - s.around[1], s.x - s.around[0]);
    s.swept = 0;
    s.dir = Math.cos(s.h) * (WY / 2 - s.y) < Math.sin(s.h) * (WX / 2 - s.x) ? 1 : -1; // pass on the inside
  }
  if (seen.some(Boolean)) {
    const hits = EYES.filter((_, i) => seen[i]);
    s.side = hits.reduce((a, b) => a + b, 0) / hits.length;
    return [1 - 0.25 * Math.abs(s.side), 3 * s.side];
  }
  return [-0.6, 1.2 * Math.sign(s.side || 1)];
}
// @end
export { drive };

const fresh = ({ mode }) => {
  const [a, b] = [TRACK[0], TRACK[3]];
  return mode === 1 ? { mode, x: 45, y: 26, h: 0.4, trail: [], side: 0 } : { mode, x: a[0], y: a[1], h: Math.atan2(b[1] - a[1], b[0] - a[0]), trail: [], side: 0 };
};

export default {
  controls: [
    { key: 'mode', label: 'Mode', type: 'choice', options: ['Line tracker', 'Obstacle avoidance', 'Both'], value: 2 },
    { key: 'speed', label: 'Speed', type: 'range', min: 1, max: 3, step: 1, value: 2, fmt: String },
  ],
  create: fresh,
  rocks: ROCKS,
  step(s, dt, p) {
    if (s.mode !== p.mode) { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, fresh(p)); }
    const H = 0.008;
    for (let n = Math.round(dt / H) || 1; n > 0; n--) {
      const [v, w] = drive(s, p.mode, ROCKS[p.mode]);
      const u = 6 + 5 * p.speed;
      s.h += w * H * (u / 12);
      s.x = clamp(s.x + v * u * H * Math.cos(s.h), 2, WX - 2);
      s.y = clamp(s.y + v * u * H * Math.sin(s.h), 2, WY - 2);
    }
    s.trail.push([s.x, s.y]);
    if (s.trail.length > 240) s.trail.shift();
  },
  draw(ctx, W, Ht, s, { mode }, { thumb }) {
    const k = Math.min(W / WX, Ht / WY), ox = (W - k * WX) / 2, oy = (Ht - k * WY) / 2;
    const P = ([x, y]) => [ox + x * k, oy + y * k];
    if (mode !== 1) path(ctx, TRACK.map(P), { color: C.faint, width: 2 * k, close: true });
    path(ctx, s.trail.map(P), { color: C.ice, width: 1.5, alpha: 0.8 });
    for (const [x, y, r] of ROCKS[mode]) dot(ctx, ...P([x, y]), r * k, C.rose);
    if (mode !== 0 && s.ahead !== undefined) {
      const d = Math.min(s.ahead, 14), at = (a) => P([s.x + d * Math.cos(s.h + a), s.y + d * Math.sin(s.h + a)]);
      path(ctx, [P([s.x, s.y]), at(-0.2), at(0), at(0.2)], { width: 0, close: true, fill: C.gold, alpha: 0.3 });
    }
    const c = Math.cos(s.h), n = Math.sin(s.h);
    const body = (l, w) => P([s.x + l * c - w * n, s.y + l * n + w * c]);
    for (const [l, w] of [[-2, 2.6], [-2, -2.6], [1.6, 2.6], [1.6, -2.6]]) path(ctx, [body(l - 1, w), body(l + 1, w)], { color: C.gold, width: 1.3 * k });
    path(ctx, [body(-3.4, -2), body(3.4, -2), body(3.4, 2), body(-3.4, 2)], { close: true, fill: C.card, width: 1.5, color: C.bg });
    if (mode !== 1) eyes(s).forEach((e, i) => dot(ctx, ...P(e), Math.max(1.5, 0.45 * k), s.seen?.[i] ? C.rose : C.ink));
    if (!thumb) text(ctx, mode !== 1 && s.around ? 'going around' : mode !== 1 && s.seen && !s.seen.some(Boolean) ? 'line lost, backing up' : '', 8, 18);
  },
};

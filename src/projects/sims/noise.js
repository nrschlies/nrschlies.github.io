import { C, fft, num, path, plot, range, text } from '../kit';

const FS = 29927, SEG = 512;
const FREQ = range(SEG / 2, (i) => ((i + 1) * FS) / SEG / 1000);

// @core
// First-order IIR filter in D-bit arithmetic, with and without error feedback
function filterStep(s, x, D, a) {
  const Q = (v) => (Math.sign(v) * Math.round(Math.abs(v) * 2 ** D)) / 2 ** D;
  const K = 1 - a; // L-infinity scaling

  s.ideal = K * x + a * s.ideal;
  s.plain = Q(K * Q(x)) + Q(a * s.plain);

  const u = K * x + a * s.shaped - s.v; // subtract the last rounding error
  s.shaped = Q(u);
  s.v = s.shaped - u;
}
// @end

const VIEW = 160, SPEED = 32; // samples on screen, samples scrolled per second
const LEVELS = 300, BLOCK = 60; // the cover's noise-level trace

const input = (n) => 0.1 * Math.sin((2 * Math.PI * 785 * n) / FS) + 0.1 * Math.sin((2 * Math.PI * 1031 * n) / FS);
const start = () => ({ ideal: 0, plain: 0, shaped: 0, v: 0 });

// Run both filters over 60 segments and keep their noise spectra, SNR and level
function measure(p) {
  const f = start(), Pp = new Array(SEG / 2).fill(0), Ps = new Array(SEG / 2).fill(0), segs = 60;
  const sum = { i: 0, i2: 0, p: 0, p2: 0, s: 0, s2: 0 }, ep = [], es = [];
  let peak = 0;
  for (let n = 0; n < segs * SEG; n++) {
    filterStep(f, input(n), p.D, p.a);
    const a = f.plain - f.ideal, b = f.shaped - f.ideal;
    sum.i += f.ideal; sum.i2 += f.ideal ** 2; sum.p += a; sum.p2 += a * a; sum.s += b; sum.s2 += b * b;
    ep.push(a); es.push(b);
    peak = Math.max(peak, Math.abs(f.ideal), Math.abs(f.plain), Math.abs(f.shaped));
  }
  for (let k = 0; k < segs; k++) {
    addSegment(Pp, ep.slice(k * SEG, (k + 1) * SEG));
    addSegment(Ps, es.slice(k * SEG, (k + 1) * SEG));
  }
  const db = (P) => P.map((v) => 10 * Math.log10(v / segs / SEG + 1e-30));
  const level = (e) => range(LEVELS, (k) => 10 * Math.log10(e.slice(k * BLOCK, k * BLOCK + 1500).reduce((t, v) => t + v * v, 0) / 1500));
  return { peak, Pp: db(Pp), Ps: db(Ps), snr: snr({ sum, n: segs * SEG }), lp: level(ep), ls: level(es) };
}

const fresh = (p) => {
  const s = { key: `${p.D}|${p.a}`, t: 1.5, n: 0, clock: 0, f: start(), wave: [], ...measure(p) };
  while (s.wave.length < VIEW + 2) advance(s, p);
  return s;
};

function advance(s, p) {
  filterStep(s.f, input(s.n++), p.D, p.a);
  s.wave.push([s.f.ideal, s.f.plain, s.f.shaped]);
  if (s.wave.length > VIEW + 2) s.wave.shift();
}

function addSegment(P, e) {
  const re = e.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SEG))), im = new Array(SEG).fill(0);
  fft(re, im);
  for (let i = 0; i < SEG / 2; i++) P[i] += re[i + 1] ** 2 + im[i + 1] ** 2;
}

const variance = (a, b, n) => b / n - (a / n) ** 2;
export const snr = (s) => {
  const sig = variance(s.sum.i, s.sum.i2, s.n);
  return [10 * Math.log10(sig / variance(s.sum.p, s.sum.p2, s.n)), 10 * Math.log10(sig / variance(s.sum.s, s.sum.s2, s.n))];
};

// Card cover: the noise level drops when shaping switches on
function cover(ctx, W, Ht, s) {
  const [a, b] = s.snr, half = LEVELS / 2, shown = Math.min(LEVELS, ((s.t % 11.5) / 2.5) * LEVELS);
  const mean = (v) => v.reduce((t, x) => t + x, 0) / v.length;
  const hi = mean(s.lp), lo = mean(s.ls), big = W > 420 ? 1 : 0.75;
  const X = (k) => 16 + (k / LEVELS) * (W - 32), Y = (v) => Ht * 0.3 + ((hi - v) / (hi - lo)) * Ht * 0.45;
  const trace = range(Math.floor(shown), (k) => [X(k), Y((k < half ? s.lp : s.ls)[k])]);
  path(ctx, trace.slice(0, half), { color: C.rose, width: 2.5 });
  path(ctx, trace.slice(half), { color: C.ice, width: 2.5 });
  text(ctx, 'rounding noise', X(0), Y(hi) - 16, { size: 13 * big, color: C.muted });
  if (shown <= half) return;
  path(ctx, [[X(half), Y(hi)], [X(LEVELS), Y(hi)]], { color: C.faint, width: 1, dash: [4, 4] });
  path(ctx, [[X(half), Y(hi) + 4], [X(half), Y(lo) - 8]], { color: C.ink, width: 2 });
  path(ctx, [[X(half), Y(lo) - 2], [X(half) - 5, Y(lo) - 11], [X(half) + 5, Y(lo) - 11]], { close: true, fill: C.ink, width: 0 });
  text(ctx, `−${Math.round(b - a)} dB`, X(half) + 14, (Y(hi) + Y(lo)) / 2, { size: 26 * big, color: C.ink, base: 'middle' });
  text(ctx, 'with noise shaping', X(half) + 14, Y(lo) + 24, { size: 13 * big, color: C.muted });
}

export default {
  controls: [
    { key: 'a', label: 'Pole a', type: 'range', min: 0.5, max: 0.98, step: 0.01, value: 0.95, fmt: num(2) },
    { key: 'D', label: 'Bits D', type: 'range', min: 6, max: 12, step: 1, value: 8, fmt: num(0) },
  ],
  create: fresh,
  step(s, dt, p) {
    if (s.key !== `${p.D}|${p.a}`) Object.assign(s, fresh(p));
    s.t += dt;
    for (s.clock += dt * SPEED; s.clock >= 1; s.clock--) advance(s, p);
  },
  draw(ctx, W, Ht, s, p, { thumb, ptr }) {
    if (thumb) { cover(ctx, W, Ht, s); return; }
    const xs = range(s.wave.length), A = s.peak * 1.08;
    const h = Ht * 0.5;
    plot(ctx, { x: 0, y: 0, w: W, h }, {
      xd: [s.clock, s.clock + VIEW - 1], yd: [-A, A], yt: [0], fy: num(3), fx: (v) => `n ${Math.round(v)}`, ptr, title: 'Output',
      series: [
        { name: 'rounded', color: C.rose, width: 1.5, xs, ys: s.wave.map((w) => w[1]) },
        { name: 'shaped', color: C.ice, width: 1.5, xs, ys: s.wave.map((w) => w[2]) },
        { name: 'ideal', color: C.ink, width: 1.5, dash: [4, 3], xs, ys: s.wave.map((w) => w[0]) },
      ],
    });
    const top = -6.02 * p.D + 10;
    const f = plot(ctx, { x: 0, y: h, w: W, h: Ht - h }, {
      xd: [0, FS / 2000], yd: [top - 50, top], xt: [0, 5, 10, 15], yt: [top - 40, top - 20, top].map(Math.round), fx: num(1, ' kHz'), fy: num(0), ptr, title: 'Noise (dB)',
      series: [{ name: 'rounded', color: C.rose, xs: FREQ, ys: s.Pp }, { name: 'shaped', color: C.ice, xs: FREQ, ys: s.Ps }],
    });
    const [a, b] = s.snr;
    text(ctx, `SNR ${a.toFixed(1)} dB → ${b.toFixed(1)} dB`, f.p.x + f.p.w - 4, f.p.y + 16, { color: C.ink, size: 13, align: 'right' });
  },
};

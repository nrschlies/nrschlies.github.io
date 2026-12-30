import tapers from '../data/dpss.json';
import { C, fft, gauss, num, plot, range, sci, text } from '../kit';

const N = 500, FS = 10000, NF = 1024, BINS = NF / 2 + 1;
const F = range(BINS, (i) => (i * FS) / NF / 1000);
const hamming = (n) => range(n, (i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1)));
const h100 = hamming(100), h201 = hamming(201);
const U100 = h100.reduce((s, v) => s + v * v, 0);
const DPSS = tapers.map((half, k) => [...half, ...[...half].reverse().map((v) => (k % 2 ? -v : v))]);

export const IDEAL = range(BINS, (i) => {
  const w = (2 * Math.PI * i) / NF;
  const re = 1 - 1.585 * Math.cos(w) + 0.96 * Math.cos(2 * w), im = 1.585 * Math.sin(w) - 0.96 * Math.sin(2 * w);
  return 1 / (re * re + im * im) / FS;
});

function realization() {
  const x = [];
  for (let n = 0; n < N; n++) x.push(gauss() + 1.585 * (x[n - 1] ?? 0) - 0.96 * (x[n - 2] ?? 0));
  return x;
}
function power(x) {
  const re = new Array(NF).fill(0), im = new Array(NF).fill(0);
  x.forEach((v, i) => { re[i] = v; });
  fft(re, im);
  return range(BINS, (i) => re[i] ** 2 + im[i] ** 2);
}
const mean = (sets) => sets[0].map((_, i) => sets.reduce((s, v) => s + v[i], 0) / sets.length);
const acf = (x, L) => range(L + 1, (k) => { let s = 0; for (let n = k; n < N; n++) s += x[n] * x[n - k]; return s / N; });
// real part of the transform of a symmetric sequence r[0..L]
function cosTransform(r) {
  const re = new Array(NF).fill(0), im = new Array(NF).fill(0);
  r.forEach((v, k) => { re[k] = v; if (k) re[NF - k] = v; });
  fft(re, im);
  return re.slice(0, BINS);
}

// @core
// All five estimators, on the same two-sided scale as |H(f)|² / fs
const ESTIMATORS = {
  Periodogram: (x) => power(x).map((p) => p / N / FS),
  'Blackman–Tukey': (x) => cosTransform(acf(x, 100).map((r, k) => r * h201[100 + k])).map((p) => p / FS),
  'Minimum variance': (x) => minimumVariance(acf(x, 199)),
  Welch: (x) => mean(range(9, (i) => power(h100.map((w, n) => w * x[50 * i + n])))).map((p) => p / U100 / FS),
  Multitaper: (x) => mean(DPSS.map((w) => power(x.map((v, n) => v * w[n])))).map((p) => p / FS),
};

// Capon's estimate from the Levinson recursion, no matrix inverse
function minimumVariance(r) {
  let a = [1], E = r[0];
  for (let m = 1; m < r.length; m++) {
    const k = -a.reduce((s, v, i) => s + v * r[m - i], 0) / E;
    const b = [...a, 0];
    a = b.map((v, i) => v + k * b[m - i]);
    E *= 1 - k * k;
  }
  const p = r.length - 1;
  const mu = range(p + 1, (k) => {
    let s = 0;
    for (let i = 0; i <= p - k; i++) s += (p + 1 - k - 2 * i) * a[i] * a[i + k];
    return s / E;
  });
  return cosTransform(mu).map((d) => (p + 1) / d / FS);
}
// @end

export const NAMES = Object.keys(ESTIMATORS);
export { ESTIMATORS, realization };
const fresh = (method) => ({ method, wait: 0, m: 0, sum: new Array(BINS).fill(0), sq: new Array(BINS).fill(0), one: null });
const dB = (p) => p.map((v) => 10 * Math.log10(Math.max(v, 1e-12)));
const idealDB = dB(IDEAL);

export default {
  controls: [{ key: 'method', label: 'Estimator', type: 'choice', options: NAMES, value: 0 }],
  create: (p) => fresh(p.method),
  step(s, dt, { method }) {
    if (s.method !== method) Object.assign(s, fresh(method));
    s.wait -= dt;
    if (s.wait > 0) return;
    s.wait = 0.22;
    if (s.m >= 50) { if (s.done) Object.assign(s, fresh(method)); else { s.done = true; s.wait = 3; return; } }
    s.done = false;
    s.one = ESTIMATORS[NAMES[method]](realization());
    s.m++;
    s.one.forEach((v, i) => { s.sum[i] += v; s.sq[i] += v * v; });
  },
  draw(ctx, W, Ht, s, _, { thumb, ptr }) {
    if (!s.one) return;
    const avg = s.sum.map((v) => v / s.m);
    const f = plot(ctx, { x: 0, y: 0, w: W, h: Ht }, {
      xd: [0, 5], yd: [-62, -8], xt: [0, 1, 2, 3, 4, 5], yt: [-60, -40, -20], fx: num(2, ' kHz'), fy: num(0), thumb, ptr, title: W > 560 ? 'PSD (dB/Hz)' : '',
      series: [
        { name: W > 560 ? 'one realization' : 'one', color: C.faint, width: 1, xs: F, ys: dB(s.one) },
        { name: 'average', color: C.ice, xs: F, ys: dB(avg) },
        { name: 'ideal', color: C.gold, dash: [6, 4], xs: F, ys: idealDB },
      ],
    });
    if (thumb) return;
    const bias = avg.reduce((t, v, i) => t + Math.abs(v - IDEAL[i]), 0) / BINS;
    const vr = s.m > 1 ? s.sq.reduce((t, v, i) => t + (v - s.sum[i] ** 2 / s.m) / (s.m - 1), 0) / BINS : NaN;
    const x = f.p.x + f.p.w - 4, show = (v) => (Number.isFinite(v) ? sci(v) : '…');
    [`${s.m} of 50 averaged`, `bias ${show(bias)}`, `variance ${show(vr)}`].forEach((t, i) => text(ctx, t, x, f.p.y + 18 + 17 * i, { color: i ? C.muted : C.ink, align: 'right' }));
  },
};

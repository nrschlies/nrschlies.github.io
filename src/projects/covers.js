// Card covers. Each one shows a project's problem, fix and payoff at a glance.
// Projects without an entry here use their own simulation as the cover.
import genesData from './data/genes.json';
import motorData from './data/motor.json';
import minphaseData from './data/minphase.json';
import { arrow, C, clamp, dot, ease, lerp, path, range, text } from './kit';
import { PEAK, total } from './sims/bandpass';
import { amp, design } from './sims/eigen';
import { rotor } from './sims/motor';
import { ESTIMATORS, realization } from './sims/spectra';
import { regulation } from './sims/transformer';

const TAU = 2 * Math.PI;
const scale = (W) => (W > 420 ? 1 : 0.8);

// Loops a drawing whose progress runs 0 to 1 over `grow` seconds, then holds.
// Covers start 1.5 s in, so the still frame for reduced motion is complete.
const story = (draw, { grow = 2.5, hold = 9, each } = {}) => ({
  controls: [],
  create: () => ({ t: 1.5, ...each?.() }),
  step(s, dt) {
    s.t += dt;
    if (s.t > grow + hold) Object.assign(s, { t: 0 }, each?.());
  },
  draw: (ctx, W, H, s) => draw(ctx, W, H, clamp(s.t / grow, 0, 1), s),
});

// Cells of one type pull together after filtering. +11% is the mean ARI gain, 0.350 to 0.389.
const { raw, flt, y: type } = genesData;
const genes = story((ctx, W, H, u) => {
  const k = Math.min(W * 0.4, H * 1.1) / 3.4, m = ease(clamp(u * 1.6 - 0.2, 0, 1)), z = scale(W);
  const map = (cx, mix) => {
    for (const lit of [false, true]) {
      ctx.globalAlpha = lit ? 0.9 : 0.5;
      type.forEach((c, i) => {
        if ((c === 4) !== lit) return;
        const x = lerp(raw[2 * i], flt[2 * i], mix) / 100, y = lerp(raw[2 * i + 1], flt[2 * i + 1], mix) / 100;
        dot(ctx, cx + x * k, H * 0.46 - y * k * 0.85, lit ? 1.7 : 1.1, lit ? (mix ? C.ice : C.rose) : C.faint);
      });
    }
    ctx.globalAlpha = 1;
  };
  map(W * 0.2, 0);
  map(W * 0.8, m);
  text(ctx, 'raw data', W * 0.2, H - 10, { size: 13 * z, align: 'center' });
  text(ctx, 'graph filtered', W * 0.8, H - 10, { size: 13 * z, align: 'center' });
  arrow(ctx, [W * 0.44, H * 0.58], [W * 0.56, H * 0.58], C.ink, 2);
  if (m < 1) return;
  text(ctx, '+11%', W / 2, H * 0.44, { size: 26 * z, color: C.ink, align: 'center' });
  text(ctx, W > 420 ? 'cluster match (ARI)' : 'ARI', W / 2, H * 0.44 + 62 * (H / 230), { size: 12 * z, align: 'center' });
});

// One recording, two estimates. 9x is the variance ratio in the project's table.
const db = (p) => p.map((v) => 10 * Math.log10(Math.max(v, 1e-12)));
const spectra = story((ctx, W, H, u, s) => {
  const z = scale(W), Y = (v) => H * (0.06 + ((-8 - v) / 56) * 0.9);
  const line = (p) => p.map((v, i) => [(i / (p.length - 1)) * W, Math.min(Y(v), H)]);
  path(ctx, line(s.one), { color: C.rose, width: 1, alpha: 0.75 });
  const smooth = line(s.avg), end = Math.floor(clamp(u * 1.4 - 0.2, 0, 1) * smooth.length);
  path(ctx, smooth.slice(0, end), { color: C.ice, width: 3 });
  if (end && end < smooth.length) dot(ctx, ...smooth[end - 1], 5, C.ice);
  if (end < smooth.length) return;
  text(ctx, '9× less variance', W - 16, H * 0.2, { size: 24 * z, color: C.ink, align: 'right' });
  text(ctx, 'after Welch averaging', W - 16, H * 0.2 + 22 * z, { size: 13 * z, align: 'right' });
}, { each: () => { const x = realization(); return { one: db(ESTIMATORS.Periodogram(x)), avg: db(ESTIMATORS.Welch(x)) }; } });

// The gain at one frequency is forced to zero.
const NOTCH = 4500, freq = range(200, (i) => (i * 7000) / 199);
const free = design([]).a, notched = design([NOTCH]).a;
const eigen = story((ctx, W, H, u) => {
  const X = (f) => 10 + (f / 7000) * (W - 20), Y = (v) => H * 0.84 - v * H * 0.66, m = ease(clamp(u * 2 - 0.8, 0, 1));
  path(ctx, [[10, Y(0)], [W - 10, Y(0)]], { color: C.edge, width: 1 });
  path(ctx, freq.map((f) => [X(f), Y(amp(free, f))]), { color: C.rose, width: 2, dash: [5, 4] });
  path(ctx, freq.map((f) => [X(f), Y(lerp(amp(free, f), amp(notched, f), m))]), { color: C.ice, width: 2.5 });
  const top = amp(free, NOTCH);
  arrow(ctx, [X(NOTCH), Y(top)], [X(NOTCH), Y(lerp(top, 0, m)) - 6 * m], C.ink, 2);
  dot(ctx, X(NOTCH), Y(lerp(top, 0, m)), 5, C.ice, C.bg);
  text(ctx, `${lerp(top, 0, m).toFixed(2)} gain`, X(NOTCH) + 14, Y(0.72), { size: W > 330 ? 18 : 15, color: C.ink });
  text(ctx, 'at 4.5 kHz', X(NOTCH) + 14, Y(0.72) + 17, { size: 11 });
});

// Both filters receive the same pulse. The minimum-phase one answers first.
const pulse = range(80, (n) => +(n >= 8 && n < 30));
const run = (h) => {
  const gain = Math.abs(h.reduce((a, b) => a + b, 0));
  return pulse.map((_, n) => h.reduce((s, c, k) => s + c * (pulse[n - k] ?? 0), 0) / gain);
};
const slow = run(minphaseData.b), fast = run(minphaseData.g);
const rise = (v) => v.findIndex((q) => q >= 0.5);
const minphase = story((ctx, W, H, u) => {
  const X = (n) => 10 + (n / 60) * (W - 20), Y = (v) => H * 0.86 - v * H * 0.44, n = Math.floor(clamp(u * 1.3, 0, 1) * 61);
  for (const v of [slow, fast]) path(ctx, v.slice(0, 61).map((q, i) => [X(i), Y(q)]), { color: C.edge, width: 1.5 });
  path(ctx, slow.slice(0, n).map((v, i) => [X(i), Y(v)]), { color: C.rose, width: 2 });
  path(ctx, fast.slice(0, n).map((v, i) => [X(i), Y(v)]), { color: C.ice, width: 2.5 });
  if (n < 32) return;
  arrow(ctx, [X(rise(slow)), Y(1.32)], [X(rise(fast)), Y(1.32)], C.ink, 2);
  text(ctx, `${rise(slow) - rise(fast)} samples sooner`, X(rise(fast)), Y(1.32) - 10, { size: 16, color: C.ink });
  text(ctx, 'order 18', X(rise(fast)) + 8, Y(0.4), { size: 11 });
  text(ctx, 'order 36', X(33), Y(0.4), { size: 11 });
});

// Three equal tones go in. The filter's own gain leaves one.
const TONES = [500, 2500, 8000];
const GAINS = TONES.map((f) => total(f).map((v) => v / PEAK));
const bandpass = {
  controls: [],
  create: () => ({ t: 0 }),
  step(s, dt) { s.t += dt; },
  draw(ctx, W, H, s) {
    const w = W * 0.35, mid = H * 0.44, now = s.t * 0.0004;
    const wave = (x0, f) => path(ctx, range(160, (i) => [x0 + (i / 159) * w, mid - f(now + (i / 159) * 0.0022) * H * 0.13]), { color: x0 > w ? C.ice : C.rose, width: 2 });
    wave(6, (t) => TONES.reduce((v, f) => v + Math.sin(TAU * f * t), 0));
    wave(W - w - 6, (t) => TONES.reduce((v, f, i) => v + 2 * (GAINS[i][0] * Math.sin(TAU * f * t) + GAINS[i][1] * Math.cos(TAU * f * t)), 0));
    const bw = W * 0.16, bx = W / 2 - bw / 2;
    ctx.strokeStyle = C.muted; ctx.lineWidth = 2; ctx.strokeRect(bx, mid - bw / 2, bw, bw);
    path(ctx, range(40, (i) => {
      const [a, b] = total(400 * 40 ** (i / 39));
      return [bx + 6 + (i / 39) * (bw - 12), mid + bw * 0.32 - (Math.hypot(a, b) / PEAK) * bw * 0.62];
    }), { color: C.ink, width: 2 });
    text(ctx, 'three tones in', 6 + w / 2, H - 14, { size: 12, align: 'center' });
    text(ctx, 'one tone out', W - 6 - w / 2, H - 14, { size: 12, color: C.ink, align: 'center' });
  },
};

// The power path: grid AC, DC link, three-phase output, spinning rotor.
const { rect, inv } = motorData;
const motor = {
  controls: [],
  create: () => ({ t: 0 }),
  step(s, dt) { s.t += dt; },
  draw(ctx, W, H, s) {
    const gap = 20, w = (W - 12 - 3 * gap) / 4, mid = H * 0.42, x = (i) => 6 + i * (w + gap);
    const trace = (i, v, peak, color, offset = 0) => path(ctx, range(90, (k) => {
      const at = Math.floor(((k / 89) * 1.2 + s.t * 0.25) * v.length) % v.length;
      return [x(i) + (k / 89) * w, mid + offset - (v[at] / peak) * H * 0.24];
    }), { color, width: 2 });
    [['Va1', C.rose], ['Vb1', C.ice], ['Vc1', C.gold]].forEach(([k, c]) => trace(0, rect[k], 400, c));
    trace(1, rect.VL, 700, C.ink, H * 0.12);
    [['ia', C.rose], ['ib', C.ice], ['ic', C.gold]].forEach(([k, c]) => trace(2, inv[k], 6, c));
    const r = Math.min(w / 2, H * 0.32);
    rotor(ctx, x(3) + w / 2, mid, r, s.t * 1.2);
    for (const i of [1, 2, 3]) arrow(ctx, [x(i) - gap + 3, mid], [x(i) - 4, mid], C.muted, 2);
    ['grid', 'DC', 'inverter', 'motor'].forEach((name, i) => text(ctx, name, x(i) + w / 2, H - 14, { size: 12, align: 'center' }));
  },
};

// Output voltage against load, for a fixed supply.
const FULL = 4.184;
const change = (amps, pf) => 100 / (1 + regulation(amps, pf).percent / 100) - 100;
const transformer = story((ctx, W, H, u) => {
  const right = 52, X = (a) => 10 + (a / FULL) * (W - 10 - right), Y = (v) => H * 0.38 - v * H * 0.36;
  path(ctx, [[10, Y(0)], [W - right, Y(0)]], { color: C.faint, width: 1, dash: [3, 3] });
  [[0.85, C.rose], [-0.85, C.ice]].forEach(([pf, color]) => {
    const amps = FULL * u, v = change(amps, pf);
    path(ctx, [[X(0), Y(0)], [X(amps), Y(v)]], { color, width: 2.5 });
    dot(ctx, X(amps), Y(v), 4, color);
    if (u > 0.3) text(ctx, `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%`, X(amps) + 8, Y(v), { size: W > 150 ? 13 : 11, color: C.ink, base: 'middle' });
  });
  text(ctx, 'more load →', 10, H - 8, { size: 11 });
});

export const COVERS = { genes, spectra, eigen, minphase, bandpass, motor, transformer };

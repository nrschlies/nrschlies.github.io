import data from '../data/motor.json';
import { C, clamp, num, path, plot, range, text } from '../kit';

const { rect, inv } = data;
const TAU = 2 * Math.PI;

// 48-pole motor from the fellowship parameter sheet
const M = { L: 0.5e-3, R: 0.5445, pp: 24, J: 0.00179, flux: 0.00942, vmax: 375 };
const T_END = 0.2, H = 2e-5, REF = 73.3;

// @core
// Field-oriented control: speed PI -> iq reference -> current PI -> dq voltages
function focStep(m, load) {
  const we = M.pp * m.w;
  const kt = 1.5 * M.pp * M.flux;
  const ew = REF - m.w;
  const iqRef = clamp(0.66 * ew + m.xi, -12, 12);
  if (Math.abs(iqRef) < 12) m.xi += 40 * ew * H;

  const kp = TAU * 500 * M.L, ki = TAU * 500 * M.R; // 500 Hz current loop
  const ed = 0 - m.id, eq = iqRef - m.iq;
  m.xd += ki * ed * H;
  m.xq += ki * eq * H;
  const vd = clamp(kp * ed + m.xd - we * M.L * m.iq, -M.vmax, M.vmax);
  const vq = clamp(kp * eq + m.xq + we * (M.L * m.id + M.flux), -M.vmax, M.vmax);

  m.id += (H / M.L) * (vd - M.R * m.id + we * M.L * m.iq);
  m.iq += (H / M.L) * (vq - M.R * m.iq - we * (M.L * m.id + M.flux));
  m.w += (H / M.J) * (kt * m.iq - load);
  m.th += m.w * H;
}
// @end

const fresh = () => ({ t: 0, id: 0, iq: 0, w: 0, th: 0, xi: 0, xd: 0, xq: 0, log: { t: [], w: [], a: [], b: [], c: [] } });

const names = ['a', 'b', 'c'];
const cols = [C.rose, C.ice, C.gold];

function advance(s, dt) {
  // 1 s on screen = 25 ms of motor time
  let n = Math.round((dt * 0.025) / H);
  while (n-- > 0) {
    if (s.m.t >= T_END) {
      s.hold = (s.hold ?? 0) + H;
      if (s.hold > 0.03) { s.m = fresh(); s.hold = 0; }
      continue;
    }
    focStep(s.m, s.m.t > 0.12 ? 2 : 0);
    s.m.t += H;
    if (Math.round(s.m.t / H) % 10 === 0) {
      const { log, id, iq, th } = s.m, e = M.pp * th;
      log.t.push(s.m.t * 1000);
      log.w.push((s.m.w * 60) / TAU);
      names.forEach((k, j) => log[k].push(id * Math.cos(e - (j * TAU) / 3) - iq * Math.sin(e - (j * TAU) / 3)));
    }
  }
}

export function rotor(ctx, x, y, r, th) {
  for (let i = 0; i < 48; i++) {
    ctx.beginPath();
    ctx.arc(x, y, r, th + (i * TAU) / 48, th + ((i + 0.8) * TAU) / 48);
    ctx.arc(x, y, r * 0.8, th + ((i + 0.8) * TAU) / 48, th + (i * TAU) / 48, true);
    ctx.fillStyle = i % 2 ? C.rose : C.ice;
    ctx.fill();
  }
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, TAU); ctx.stroke();
  path(ctx, [[x, y], [x + r * 0.7 * Math.cos(th), y + r * 0.7 * Math.sin(th)]], { color: C.ink, width: 3 });
  ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
}

const rt = rect.VL.map((_, i) => i * rect.dt * 1000);
const itv = inv.Vab.map((_, i) => i * 1e-3);
const ita = inv.ia.map((_, i) => i * 4e-3);

export default {
  controls: [{ key: 'stage', label: 'Stage', type: 'choice', options: ['Rectifier', 'Inverter', 'Motor'], value: 2 }],
  create: () => ({ t: 0, m: fresh() }),
  step(s, dt, { stage }) { s.t += dt; if (stage === 2) advance(s, dt); },
  draw(ctx, W, Ht, s, { stage }, { thumb, ptr }) {
    const half = { x: 0, y: 0, w: W, h: Ht / 2 }, low = { ...half, y: Ht / 2 };
    if (stage === 0) {
      const n = Math.floor((((s.t + 2) % 6) / 4) * rt.length);
      const cut = (a) => a.slice(0, Math.max(2, n));
      const x = { xd: [0, rt.at(-1)], xt: [0, 4, 8, 12, 16], fx: num(1, ' ms'), ptr, thumb };
      plot(ctx, half, { ...x, title: 'Grid (V)', yd: [-420, 420], yt: [-400, 0, 400], fy: num(0),
        series: ['Va1', 'Vb1', 'Vc1'].map((k, j) => ({ name: names[j], color: cols[j], xs: rt, ys: cut(rect[k]) })) });
      plot(ctx, low, { ...x, title: 'DC link (V)', yd: [0, 720], yt: [0, 350, 700], fy: num(0),
        series: [{ name: 'V dc', color: C.ink, xs: rt, ys: cut(rect.VL) }] });
    } else if (stage === 1) {
      const t0 = (s.t * 0.12) % 1.6;
      const x = { xd: [t0, t0 + 0.4], xt: range(3, (i) => Math.ceil(t0 * 10 + i) / 10), fx: num(2, ' ms'), ptr, thumb };
      plot(ctx, half, { ...x, title: 'Line voltage (V)', yd: [-760, 760], yt: [-700, 0, 700], fy: num(0),
        series: [{ name: 'Vab', color: C.ink, width: 1.5, xs: itv, ys: inv.Vab }] });
      plot(ctx, low, { ...x, xd: [0, 2], xt: [0, 0.5, 1, 1.5, 2], title: W > 560 ? 'Current, carrier averaged (A)' : 'Current (A)', yd: [-7, 7], yt: [-5, 0, 5], fy: num(1), marks: [t0, t0 + 0.4],
        series: ['ia', 'ib', 'ic'].map((k, j) => ({ name: names[j], color: cols[j], xs: ita, ys: inv[k] })) });
    } else {
      const { m } = s, small = W < 560;
      const rw = thumb ? Math.min(W * 0.4, Ht) : small ? 0 : Math.min(W * 0.36, Ht * 0.8);
      if (rw) {
        const r = rw / 2 - 10;
        rotor(ctx, rw / 2 + 4, Ht / 2, r, m.th);
        if (!thumb) text(ctx, `${Math.round((m.w * 60) / TAU)} rpm`, rw / 2 + 4, Ht / 2 + r + 26, { color: C.ink, size: 14, align: 'center' });
      }
      const x = { xd: [0, T_END * 1000], xt: [0, 50, 100, 150, 200], fx: num(0, ' ms'), ptr, thumb };
      const right = { x: rw + 8, w: W - rw - 8, h: Ht / 2 };
      plot(ctx, { ...right, y: 0 }, { ...x, title: 'Speed (rpm)', yd: [0, 820], yt: [0, 350, 700], fy: num(0), marks: thumb ? [] : [120],
        series: [
          { name: 'reference', color: C.gold, xs: [0, 200], ys: [700, 700], dash: [5, 4] },
          { name: 'rotor', color: C.ice, xs: m.log.t, ys: m.log.w },
        ] });
      plot(ctx, { ...right, y: Ht / 2 }, { ...x, title: 'Current (A)', yd: [-14, 14], yt: [-10, 0, 10], fy: num(1),
        series: names.map((k, j) => ({ name: k, color: cols[j], width: 1.5, xs: m.log.t, ys: m.log[k] })) });
      if (!thumb && m.t > 0.12) text(ctx, '2 N·m load on', right.x + 46 + (right.w - 54) * 0.61, Ht / 2 - 30, { size: 11 });
    }
  },
};

// Decorative only: invented signals beside an invented graph. It shows the kind
// of problem, not the method.
import { C, clamp, dot, gauss, path, range, text } from '../projects/kit';

const NODES = [[0.12, 0.3], [0.5, 0.08], [0.9, 0.36], [0.72, 0.9], [0.26, 0.86]];
const EDGES = [[0, 1], [1, 2], [1, 3], [4, 0], [3, 4]];
const LENGTH = 150;

export default {
  controls: [],
  create() {
    const s = { t: 0, clock: 0, x: range(5, () => [0, 0]), traces: range(5, () => []) };
    for (let i = 0; i < LENGTH; i++) sample(s);
    return s;
  },
  step(s, dt) {
    s.t += dt;
    s.clock += dt * 30;
    for (; s.clock >= 1; s.clock--) sample(s);
  },
  draw(ctx, W, H, s) {
    const split = W * (W < 480 ? 0.42 : 0.5), gap = H / 5;
    s.traces.forEach((trace, i) => {
      const y = gap * (i + 0.5);
      text(ctx, String(i + 1), 6, y, { color: C.ink, base: 'middle' });
      path(ctx, trace.map((v, k) => [24 + (k / (LENGTH - 1)) * (split - 40), y - clamp(v, -2.6, 2.6) * gap * 0.17]), { color: C.ice, width: 1.5 });
    });

    const box = { x: split + 16, y: 26, w: W - split - 34, h: H - 52 }, r = 15;
    const at = NODES.map(([u, v]) => [box.x + u * box.w, box.y + v * box.h]);
    const lit = Math.floor(s.t / 1.2) % EDGES.length;
    EDGES.forEach(([a, b], i) => {
      const [x0, y0] = at[a], [x1, y1] = at[b], d = Math.hypot(x1 - x0, y1 - y0);
      const ux = (x1 - x0) / d, uy = (y1 - y0) / d, ex = x1 - ux * (r + 4), ey = y1 - uy * (r + 4);
      const color = i === lit ? C.ice : C.faint;
      path(ctx, [[x0 + ux * r, y0 + uy * r], [ex - ux * 6, ey - uy * 6]], { color, width: i === lit ? 3 : 2 });
      path(ctx, [[ex, ey], [ex - ux * 11 - uy * 5, ey - uy * 11 + ux * 5], [ex - ux * 11 + uy * 5, ey - uy * 11 - ux * 5]], { close: true, fill: color, width: 0 });
    });
    at.forEach(([x, y], i) => {
      dot(ctx, x, y, r, C.panel, C.ice);
      text(ctx, String(i + 1), x, y + 1, { color: C.ink, align: 'center', base: 'middle' });
    });
  },
};

// Smooth random wiggles, one per signal.
function sample(s) {
  s.x = s.x.map(([a, b]) => [1.72 * a - 0.8 * b + 0.17 * gauss(), a]);
  s.x.forEach(([a], i) => { s.traces[i].push(a); if (s.traces[i].length > LENGTH) s.traces[i].shift(); });
}

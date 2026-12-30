// Shared canvas drawing and math for the project animations.

export const C = {
  bg: '#0d1216', panel: '#141b21', edge: '#26323b', ink: '#e6eff5', muted: '#a3b3be', faint: '#70818d',
  rose: '#d9628a', ice: '#3fa9d6', gold: '#c98500', card: '#e6eff5',
};
const FONT = "'IBM Plex Mono', ui-monospace, monospace";

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
export const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

export function gauss() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

export function text(ctx, s, x, y, { color = C.muted, size = 12, align = 'left', base = 'alphabetic' } = {}) {
  ctx.font = `${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(s, x, y);
}

export function path(ctx, pts, { color = C.ink, width = 2, dash = [], alpha = 1, close = false, fill } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (width) {
    ctx.setLineDash(dash);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

export function arrow(ctx, [x0, y0], [x1, y1], color, width = 2.5) {
  path(ctx, [[x0, y0], [x1, y1]], { color, width });
  const a = Math.atan2(y1 - y0, x1 - x0);
  if (Math.hypot(x1 - x0, y1 - y0) < 8) return;
  path(ctx, [[x1, y1], [x1 - 8 * Math.cos(a - 0.4), y1 - 8 * Math.sin(a - 0.4)], [x1 - 8 * Math.cos(a + 0.4), y1 - 8 * Math.sin(a + 0.4)]], { close: true, fill: color, width: 0 });
}

export function dot(ctx, x, y, r, color, ring) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.stroke(); }
}

const nearest = (xs, v) => {
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m; else hi = m; }
  return v - xs[lo] < xs[hi] - v ? lo : hi;
};

// One line chart with a legend row and a crosshair readout.
// series: [{ name, color, xs, ys, dash, width, alpha }]
export function plot(ctx, box, { xd, yd, xt = [], yt = [], title, series, ptr, thumb, fx = String, fy = String, marks = [] }) {
  const pad = thumb ? { l: 6, r: 6, t: 8, b: 8 } : { l: 46, r: 8, t: 26, b: 22 };
  const p = { x: box.x + pad.l, y: box.y + pad.t, w: box.w - pad.l - pad.r, h: box.h - pad.t - pad.b };
  const X = (v) => p.x + ((v - xd[0]) / (xd[1] - xd[0])) * p.w;
  const Y = (v) => p.y + p.h - ((v - yd[0]) / (yd[1] - yd[0])) * p.h;

  if (!thumb) {
    for (const v of yt) {
      path(ctx, [[p.x, Y(v)], [p.x + p.w, Y(v)]], { color: C.edge, width: 1 });
      text(ctx, fy(v), p.x - 6, Y(v), { size: 11, color: C.faint, align: 'right', base: 'middle' });
    }
    let free = -Infinity;
    for (const v of xt) {
      ctx.font = `11px ${FONT}`;
      const half = ctx.measureText(fx(v)).width / 2;
      const x = Math.min(X(v), p.x + p.w + pad.r - half); // keep the last label inside the canvas
      if (x - half < free) continue; // no room on a narrow screen
      text(ctx, fx(v), x, p.y + p.h + 15, { size: 11, color: C.faint, align: 'center' });
      free = x + half + 6;
    }
    let lx = p.x + p.w;
    for (const s of [...series].reverse()) {
      if (!s.name) continue;
      ctx.font = `12px ${FONT}`;
      const w = ctx.measureText(s.name).width;
      text(ctx, s.name, lx, box.y + 14, { align: 'right' });
      path(ctx, [[lx - w - 18, box.y + 10], [lx - w - 5, box.y + 10]], { color: s.color, dash: s.dash });
      lx -= w + 30;
    }
    if (title) {
      ctx.font = `12px ${FONT}`;
      const fits = p.x + ctx.measureText(title).width < lx + 6;
      text(ctx, title, fits ? p.x : box.x + 4, box.y + 14);
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x, p.y - 2, p.w, p.h + 4);
  ctx.clip();
  for (const m of marks) path(ctx, [[X(m), p.y], [X(m), p.y + p.h]], { color: C.faint, width: 1, dash: [3, 3] });
  for (const s of series) {
    const pts = [];
    for (let i = 0; i < s.ys.length; i++) if (Number.isFinite(s.ys[i])) pts.push([X(s.xs[i]), Y(s.ys[i])]);
    path(ctx, pts, s);
  }
  ctx.restore();

  if (!thumb && ptr && ptr.x > p.x && ptr.x < p.x + p.w && ptr.y > p.y && ptr.y < p.y + p.h) {
    const v = xd[0] + ((ptr.x - p.x) / p.w) * (xd[1] - xd[0]);
    path(ctx, [[ptr.x, p.y], [ptr.x, p.y + p.h]], { color: C.faint, width: 1 });
    const rows = series.filter((s) => s.name && s.ys.length).map((s) => {
      const i = nearest(s.xs, v);
      return [s.color, `${s.name} ${fy(s.ys[i])}`];
    });
    rows.unshift([null, fx(v)]);
    ctx.font = `11px ${FONT}`;
    const w = Math.max(...rows.map((r) => ctx.measureText(r[1]).width)) + 24;
    const bx = ptr.x + w + 12 > p.x + p.w ? ptr.x - w - 8 : ptr.x + 8;
    ctx.fillStyle = C.panel;
    ctx.fillRect(bx, p.y + 4, w, rows.length * 15 + 7);
    rows.forEach(([color, s], i) => {
      if (color) { ctx.fillStyle = color; ctx.fillRect(bx + 6, p.y + 11 + i * 15, 8, 3); }
      text(ctx, s, bx + 18, p.y + 17 + i * 15, { size: 11, color: C.ink });
    });
  }
  return { X, Y, p };
}

// Format a number for a tick: fixed digits, no trailing zeros, true minus sign.
export const num = (d = 0, unit = '') => (v) => `${String(+(+v).toFixed(d)).replace('-', '\u2212')}${unit}`;

// Scientific notation with real superscripts.
export const sci = (v, d = 1) => {
  const [m, e] = v.toExponential(d).split('e');
  return `${m}×10${[...String(+e)].map((c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])).join('')}`;
};

// In-place radix-2 FFT.
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), u = i + k, v = u + len / 2;
        const xr = re[v] * c - im[v] * s, xi = re[v] * s + im[v] * c;
        re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
      }
    }
  }
}

// Eigenvalues and eigenvectors of a small symmetric matrix (cyclic Jacobi).
export function eigSym(M) {
  const n = M.length;
  const A = M.map((r) => [...r]);
  const V = range(n, (i) => range(n, (j) => +(i === j)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off < 1e-26) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-18) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.hypot(th, 1));
      const c = 1 / Math.hypot(t, 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x - s * y; A[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x - s * y; A[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
  }
  return { values: A.map((r, i) => r[i]), vectors: V };
}

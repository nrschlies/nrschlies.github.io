import { useEffect, useRef, useState } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults = (sim) => Object.fromEntries(sim.controls.map((c) => [c.key, c.value]));

// Runs one simulation on a canvas. It only animates while on screen, and
// starts paused (on a settled frame) for people who ask for reduced motion.
function SimCanvas({ sim, label, height, thumb = false }) {
  const canvasRef = useRef(null);
  const [params, setParams] = useState(() => defaults(sim));
  const [playing, setPlaying] = useState(() => !reduced());
  const live = useRef({ params, playing, dirty: true, reset: false });

  useEffect(() => {
    Object.assign(live.current, { params, playing, dirty: true });
  }, [params, playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const now = live.current;
    let state = sim.create(now.params);
    let ptr = null, visible = false, frame = 0, last = 0, key = null;

    const advance = (seconds) => {
      for (let t = 0; t < seconds; t += 1 / 60) sim.step(state, 1 / 60, now.params);
    };
    if (thumb || !now.playing) advance(2.5);

    const draw = () => {
      const { width, height: h } = canvas.getBoundingClientRect();
      if (!width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(width * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, h);
      sim.draw(ctx, width, h, state, now.params, { thumb, ptr });
    };

    const tick = (time) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (time - last) / 1000 || 0);
      last = time;
      if (now.reset) {
        now.reset = false;
        state = sim.create(now.params);
        sim.step(state, 1 / 60, now.params);
        now.dirty = true;
      }
      // A control changed while paused: show its effect without playing.
      if (key !== null && key !== now.params && !now.playing) advance(2.5);
      key = now.params;
      if (now.playing) sim.step(state, dt, now.params);
      if (now.playing || now.dirty) { now.dirty = false; draw(); }
    };

    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      now.dirty = true;
      if (visible) frame = requestAnimationFrame((t) => { last = t; tick(t); });
    });
    seen.observe(canvas);

    const redraw = () => { now.dirty = true; };
    const size = new ResizeObserver(redraw);
    size.observe(canvas);
    document.fonts?.ready.then(redraw);

    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
      redraw();
    };
    const leave = () => { ptr = null; redraw(); };
    if (!thumb) {
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerleave', leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      size.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [sim, thumb]);

  if (thumb) return <canvas ref={canvasRef} className="sim-canvas" aria-hidden="true" />;

  const set = (key, value) => setParams((p) => ({ ...p, [key]: value }));

  return (
    <div className="sim">
      <canvas ref={canvasRef} className="sim-canvas" style={{ height }} role="img" aria-label={label} />
      <div className="sim-controls">
        <button type="button" className="btn small" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Start'}
        </button>
        <button type="button" className="btn small" onClick={() => { live.current.reset = true; }}>Reset</button>
        {sim.controls.map((c) =>
          c.type === 'choice' ? (
            <label key={c.key}>
              {c.label}
              <select value={params[c.key]} onChange={(e) => set(c.key, Number(e.target.value))}>
                {c.options.map((name, i) => <option key={name} value={i}>{name}</option>)}
              </select>
            </label>
          ) : (
            <label key={c.key}>
              {c.label}
              <input
                type="range" min={c.min} max={c.max} step={c.step} value={params[c.key]}
                onChange={(e) => set(c.key, Number(e.target.value))}
              />
              <output>{c.fmt(params[c.key])}</output>
            </label>
          ),
        )}
      </div>
    </div>
  );
}

export default SimCanvas;

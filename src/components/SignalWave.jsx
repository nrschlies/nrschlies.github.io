import { useEffect, useRef } from 'react';

// Stacked sine "terrain" drawn back to front. Each row occludes the rows behind
// it, and the front rows get an ice/deep-blue channel split like Balatro's CRT shader.
const ROWS = 40;
const ROW_GAP = 10;
const SPLIT = 2.5;
const WAVES = [
  { freq: 0.003, amp: 35, speed: 0.04 },
  { freq: 0.012, amp: 15, speed: 0.07 },
  { freq: 0.025, amp: 5, speed: 0.15 },
];
const BG = '#0d1216';
const LINE = '#e6eff5';

function SignalWave() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame;
    let width, height;
    let time = 0;

    const resize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = 600;
    };

    const strokeRow = (points, dx) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x + dx, points[0].y);
      for (const p of points) ctx.lineTo(p.x + dx, p.y);
      ctx.stroke();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < ROWS; i++) {
        const depth = i / (ROWS - 1);
        const scale = 0.8 + 0.2 * depth;
        const baseY = height * 0.3 + i * ROW_GAP;

        const points = [];
        for (let x = 0; x <= width; x += 8) {
          let y = 0;
          for (const w of WAVES) y += w.amp * Math.sin(x * w.freq + time * w.speed + i * 0.35);
          points.push({ x, y: baseY - y * scale });
        }

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (const p of points) ctx.lineTo(p.x, p.y);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fillStyle = BG;
        ctx.fill();

        if (depth > 0.6) {
          ctx.lineWidth = 2 + 1.5 * depth;
          ctx.globalAlpha = 0.6 * depth;
          ctx.strokeStyle = '#2f6fb0';
          strokeRow(points, -SPLIT);
          ctx.strokeStyle = '#9fdcf7';
          strokeRow(points, SPLIT);
        }

        ctx.globalAlpha = 0.08 + 0.8 * depth ** 4;
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 2 + depth;
        strokeRow(points, 0);
      }

      ctx.globalAlpha = 1;
      time += 0.05;
      if (!still) frame = requestAnimationFrame(draw);
    };

    const onResize = () => {
      resize();
      if (still) draw();
    };

    window.addEventListener('resize', onResize);
    resize();
    draw();

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="signal" aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="crt-scanlines" />

      <style>{`
        .signal {
          position: fixed;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 60vh;
          z-index: 0;
          pointer-events: none;
          mask-image: linear-gradient(to top, black 70%, transparent);
          -webkit-mask-image: linear-gradient(to top, black 70%, transparent);
        }
        .signal canvas {
          display: block;
          width: 100%;
          height: 100%;
        }
        .crt-scanlines {
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(
            to bottom,
            transparent 0 2px,
            rgba(0, 0, 0, 0.3) 2px 4px
          );
        }
      `}</style>
    </div>
  );
}

export default SignalWave;

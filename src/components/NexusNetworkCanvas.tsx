import { useEffect, useRef } from 'react';

interface NodePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function NexusNetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();

    const count = 34;
    const nodes: NodePoint[] = Array.from({ length: count }, (_, idx) => ({
      x: ((idx * 137) % 100) * 0.01 * canvas.width,
      y: ((idx * 73) % 100) * 0.01 * canvas.height,
      vx: ((idx % 2 === 0 ? 1 : -1) * (0.18 + (idx % 5) * 0.05)),
      vy: ((idx % 3 === 0 ? 1 : -1) * (0.15 + (idx % 4) * 0.05)),
      r: idx % 4 === 0 ? 2.4 : 1.6,
    }));

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (!prefersReducedMotion) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 0 || a.x > w) a.vx *= -1;
          if (a.y < 0 || a.y > h) a.vy *= -1;
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 170) {
            const alpha = (1 - dist / 170) * 0.24;
            ctx.strokeStyle = j % 3 === 0 ? `rgba(255, 255, 255, ${alpha * 0.7})` : `rgba(212, 175, 55, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(212, 175, 55, 0.85)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawFrame();
    if (!prefersReducedMotion) {
      const loop = () => {
        drawFrame();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="nexus-hero-canvas"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
      aria-hidden="true"
    />
  );
}

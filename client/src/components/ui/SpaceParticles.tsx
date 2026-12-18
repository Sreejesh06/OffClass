import React, { useEffect, useRef } from 'react';

interface SpaceParticlesProps {
  particleCount?: number;
  speed?: number;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  pz: number;
  color: string;
  size: number;
}

// Restrained monochrome alabaster and stone dust tones
const DUST_COLORS = [
  'rgba(244, 239, 234, ',
  'rgba(216, 209, 201, ',
  'rgba(181, 174, 167, ',
  'rgba(148, 142, 136, ',
];

export const SpaceParticles: React.FC<SpaceParticlesProps> = ({
  particleCount = 90,
  speed = 0.7,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (mq?.matches) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let isRunning = !document.hidden;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = canvas.parentElement?.clientWidth || window.innerWidth;
    let height = canvas.parentElement?.clientHeight || 400;

    const syncCanvasSize = () => {
      if (!canvas) return;
      width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.parentElement?.clientHeight || 400;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();

    const maxDepth = 1200;
    const focalLength = 300;
    const count = Math.max(0, Math.min(particleCount, 120));

    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const z = Math.random() * maxDepth;
      particles.push({
        x: (Math.random() - 0.5) * width * 2,
        y: (Math.random() - 0.5) * height * 2,
        z,
        pz: z,
        color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
        size: Math.random() * 1.4 + 0.5,
      });
    }

    const handleVisibilityChange = () => {
      isRunning = !document.hidden && !(mq?.matches ?? false);
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        isRunning = false;
        ctx.clearRect(0, 0, width, height);
      } else {
        isRunning = !document.hidden;
      }
    };

    window.addEventListener('resize', syncCanvasSize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    mq?.addEventListener('change', handleMotionChange);

    const render = () => {
      if (isRunning) {
        ctx.clearRect(0, 0, width, height);

        const cx = width / 2;
        const cy = height / 2;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.pz = p.z;
          p.z -= speed;

          if (p.z <= 0) {
            p.z = maxDepth;
            p.pz = maxDepth;
            p.x = (Math.random() - 0.5) * width * 2;
            p.y = (Math.random() - 0.5) * height * 2;
          }

          const k = focalLength / p.z;
          const px = cx + p.x * k;
          const py = cy + p.y * k;

          if (px >= 0 && px <= width && py >= 0 && py <= height) {
            const depthRatio = 1 - p.z / maxDepth;
            const alpha = Math.min(0.45, Math.max(0.08, depthRatio * 0.45));
            const currentRadius = Math.max(0.4, p.size * depthRatio * 1.25);

            ctx.beginPath();
            ctx.arc(px, py, currentRadius, 0, Math.PI * 2);
            ctx.fillStyle = `${p.color}${alpha})`;
            ctx.fill();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', syncCanvasSize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      mq?.removeEventListener('change', handleMotionChange);
      cancelAnimationFrame(animationFrameId);
    };
  }, [particleCount, speed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none w-full h-full motion-reduce:hidden ${className}`}
      style={{ opacity: 0.65 }}
    />
  );
};

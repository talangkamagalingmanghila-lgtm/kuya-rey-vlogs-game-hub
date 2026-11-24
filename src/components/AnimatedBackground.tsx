import React, { useEffect, useRef } from 'react';
import { BgThemeId, GameId } from '../types';

interface Props {
  theme: BgThemeId;
  activeGame: GameId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
}

interface GoldenStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  twinklePhase: number;
  color: string;
}

interface FloatingPlay {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  alpha: number;
  color: string;
}

interface Cloud {
  x: number;
  y: number;
  speed: number;
  scale: number;
}

const THEME_PALETTES: Record<
  BgThemeId,
  {
    bgTop: string;
    bgMid: string;
    bgBottom: string;
    particles: string[];
    spotlightA: string;
    spotlightB: string;
    beamColors: string[];
    eqColors: string[];
  }
> = {
  neon: {
    bgTop: '#060814',
    bgMid: '#0D132B',
    bgBottom: '#160B28',
    particles: ['#E11D48', '#F5B800', '#06B6D4', '#8B5CF6', '#10B981'],
    spotlightA: 'rgba(225, 29, 72, 0.18)',
    spotlightB: 'rgba(6, 182, 212, 0.18)',
    beamColors: [
      'rgba(225, 29, 72, 0.16)',
      'rgba(6, 182, 212, 0.15)',
      'rgba(245, 184, 0, 0.13)',
      'rgba(124, 58, 237, 0.14)',
    ],
    eqColors: ['#E11D48', '#EA580C', '#F5B800', '#10B981', '#06B6D4', '#7C3AED'],
  },
  river: {
    bgTop: '#061529',
    bgMid: '#0B2444',
    bgBottom: '#083254',
    particles: ['#38BDF8', '#22D3EE', '#F5B800', '#34D399', '#FFFFFF'],
    spotlightA: 'rgba(6, 182, 212, 0.2)',
    spotlightB: 'rgba(245, 184, 0, 0.15)',
    beamColors: [
      'rgba(56, 189, 248, 0.16)',
      'rgba(245, 184, 0, 0.13)',
      'rgba(16, 185, 129, 0.13)',
      'rgba(37, 99, 235, 0.15)',
    ],
    eqColors: ['#06B6D4', '#38BDF8', '#10B981', '#F5B800', '#2563EB', '#22D3EE'],
  },
  galaxy: {
    bgTop: '#080517',
    bgMid: '#150B33',
    bgBottom: '#210D44',
    particles: ['#A855F7', '#EC4899', '#38BDF8', '#FDE047', '#E11D48'],
    spotlightA: 'rgba(139, 92, 246, 0.22)',
    spotlightB: 'rgba(236, 72, 153, 0.18)',
    beamColors: [
      'rgba(139, 92, 246, 0.18)',
      'rgba(236, 72, 153, 0.15)',
      'rgba(56, 189, 248, 0.14)',
      'rgba(245, 184, 0, 0.12)',
    ],
    eqColors: ['#7C3AED', '#DB2777', '#EC4899', '#06B6D4', '#F5B800', '#A855F7'],
  },
  youtube: {
    bgTop: '#12050A',
    bgMid: '#230812',
    bgBottom: '#14081B',
    particles: ['#FF0033', '#F5B800', '#FB7185', '#FFFFFF', '#06B6D4'],
    spotlightA: 'rgba(255, 0, 51, 0.24)',
    spotlightB: 'rgba(245, 184, 0, 0.18)',
    beamColors: [
      'rgba(255, 0, 51, 0.2)',
      'rgba(245, 184, 0, 0.15)',
      'rgba(219, 39, 119, 0.14)',
      'rgba(6, 182, 212, 0.12)',
    ],
    eqColors: ['#FF0033', '#E11D48', '#EA580C', '#F5B800', '#DB2777', '#06B6D4'],
  },
};

export const AnimatedBackground: React.FC<Props> = ({ theme, activeGame }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const palette = THEME_PALETTES[theme];
    const particles: Particle[] = Array.from({ length: 54 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.55,
      vy: -0.35 - Math.random() * 0.65,
      radius: 1.6 + Math.random() * 3.4,
      color: palette.particles[Math.floor(Math.random() * palette.particles.length)],
      alpha: 0.3 + Math.random() * 0.55,
    }));

    const starPalette = ['#FDE047', '#F5B800', '#FFFBEB', '#FBBF24'];
    const goldenStars: GoldenStar[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.32,
      vy: -0.25 - Math.random() * 0.48,
      size: 6 + Math.random() * 10,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.022,
      twinklePhase: Math.random() * Math.PI * 2,
      color: starPalette[Math.floor(Math.random() * starPalette.length)],
    }));

    const playColors =
      theme === 'youtube'
        ? ['#FF0033', '#F5B800', '#FFFFFF']
        : ['#FF0033', '#FFFFFF', '#06B6D4', '#F5B800'];
    const plays: FloatingPlay[] = Array.from({ length: 13 }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.34,
      vy: -0.22 - Math.random() * 0.32,
      size: 24 + Math.random() * 28,
      rot: (Math.random() - 0.5) * 0.45,
      vRot: (Math.random() - 0.5) * 0.005,
      alpha: 0.075 + Math.random() * 0.085,
      color: playColors[idx % playColors.length],
    }));

    const clouds: Cloud[] = Array.from({ length: 5 }, (_, i) => ({
      x: (width / 5) * i + Math.random() * 120,
      y: 65 + Math.random() * 120,
      speed: 0.22 + Math.random() * 0.22,
      scale: 0.7 + Math.random() * 0.7,
    }));

    let rafId = 0;
    let time = 0;

    const drawSweepingBeam = (
      originX: number,
      originY: number,
      angleRad: number,
      spreadRad: number,
      length: number,
      color: string
    ) => {
      ctx.save();
      ctx.translate(originX, originY);
      const x1 = Math.cos(angleRad - spreadRad) * length;
      const y1 = Math.sin(angleRad - spreadRad) * length;
      const x2 = Math.cos(angleRad + spreadRad) * length;
      const y2 = Math.sin(angleRad + spreadRad) * length;

      const beamGrad = ctx.createLinearGradient(0, 0, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      beamGrad.addColorStop(0, color);
      beamGrad.addColorStop(0.65, color.replace(/[\d.]+\)$/, '0.04)'));
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawEqualizerBeams = (t: number) => {
      const barCount = Math.max(24, Math.min(44, Math.floor(width / 36)));
      const gap = width / barCount;
      const barWidth = Math.max(6, gap * 0.56);

      ctx.save();
      for (let i = 0; i < barCount; i++) {
        const waveA = Math.sin(t * 2.6 + i * 0.42);
        const waveB = Math.cos(t * 1.9 - i * 0.27);
        const norm = (waveA * 0.55 + waveB * 0.45 + 1) * 0.5;
        const barHeight = height * (0.05 + norm * 0.14);
        const x = i * gap + (gap - barWidth) * 0.5;
        const y = height - barHeight;
        const col = palette.eqColors[i % palette.eqColors.length];

        const barGrad = ctx.createLinearGradient(0, y, 0, height);
        barGrad.addColorStop(0, `${col}42`);
        barGrad.addColorStop(1, `${col}08`);
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight + 6, 4);
        ctx.fill();

        // Bright neon cap at top of each equalizer beam
        ctx.fillStyle = `${col}77`;
        ctx.fillRect(x, y, barWidth, 3);
      }
      ctx.restore();
    };

    const drawStar = (s: GoldenStar, t: number) => {
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.8 + s.twinklePhase);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = 0.35 + pulse * 0.55;
      ctx.fillStyle = s.color;
      ctx.shadowColor = '#F5B800';
      ctx.shadowBlur = 14;

      // Crisp 4-point sparkle star
      const outer = s.size * (0.85 + pulse * 0.25);
      const inner = outer * 0.32;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawPlayIcon = (p: FloatingPlay) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;

      const w = p.size * 1.38;
      const h = p.size;
      const r = h * 0.28;

      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, r);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#090B14';
      ctx.beginPath();
      const tri = h * 0.27;
      ctx.moveTo(-tri * 0.45, -tri * 0.72);
      ctx.lineTo(tri * 0.88, 0);
      ctx.lineTo(-tri * 0.45, tri * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const drawRiverWaves = (t: number) => {
      const waveLayers = [
        { yBase: height * 0.78, amp: 14, freq: 0.006, speed: 1.1, color: 'rgba(6, 182, 212, 0.14)' },
        { yBase: height * 0.84, amp: 18, freq: 0.0045, speed: 0.85, color: 'rgba(56, 189, 248, 0.16)' },
        { yBase: height * 0.91, amp: 12, freq: 0.0075, speed: 1.45, color: 'rgba(14, 165, 233, 0.22)' },
      ];

      waveLayers.forEach((layer) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 20) {
          const y =
            layer.yBase +
            Math.sin(x * layer.freq + t * layer.speed) * layer.amp +
            Math.cos(x * layer.freq * 0.5 - t * 0.6) * (layer.amp * 0.4);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = layer.color;
        ctx.fill();
      });
    };

    const drawCloud = (c: Cloud) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.arc(28, -8, 34, 0, Math.PI * 2);
      ctx.arc(60, 0, 26, 0, Math.PI * 2);
      ctx.arc(30, 12, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const render = () => {
      time += 0.018;
      const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
      grad.addColorStop(0, palette.bgTop);
      grad.addColorStop(0.55, palette.bgMid);
      grad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Sweeping radial ambient stage pools
      const spotAX = width * 0.24 + Math.sin(time * 0.55) * (width * 0.14);
      const spotAY = height * 0.25 + Math.cos(time * 0.4) * 45;
      const g1 = ctx.createRadialGradient(spotAX, spotAY, 10, spotAX, spotAY, width * 0.44);
      g1.addColorStop(0, palette.spotlightA);
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const spotBX = width * 0.76 + Math.cos(time * 0.48) * (width * 0.14);
      const spotBY = height * 0.62 + Math.sin(time * 0.35) * 45;
      const g2 = ctx.createRadialGradient(spotBX, spotBY, 10, spotBX, spotBY, width * 0.44);
      g2.addColorStop(0, palette.spotlightB);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Sweeping diagonal neon stage spotlight beams
      const beamLen = Math.hypot(width, height) * 1.15;
      drawSweepingBeam(
        width * 0.12,
        -40,
        Math.PI * 0.36 + Math.sin(time * 0.65) * 0.28,
        0.13,
        beamLen,
        palette.beamColors[0]
      );
      drawSweepingBeam(
        width * 0.88,
        -40,
        Math.PI * 0.64 + Math.cos(time * 0.58) * 0.28,
        0.13,
        beamLen,
        palette.beamColors[1]
      );
      drawSweepingBeam(
        width * 0.5,
        -60,
        Math.PI * 0.5 + Math.sin(time * 0.45) * 0.32,
        0.11,
        beamLen,
        palette.beamColors[2]
      );

      // Subtle animated party equalizer light beams along the lower backdrop
      drawEqualizerBeams(time);

      // River waves & clouds when theme is river or Duck Race is active
      if (theme === 'river' || activeGame === 'duck') {
        clouds.forEach((c) => {
          if (!prefersReducedMotion) {
            c.x += c.speed;
            if (c.x - 90 > width) c.x = -110;
          }
          drawCloud(c);
        });
        drawRiverWaves(time);
      }

      // Translucent floating YouTube play icons
      plays.forEach((p) => {
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y < -50) {
            p.y = height + 50;
            p.x = Math.random() * width;
          }
          if (p.x < -60) p.x = width + 60;
          if (p.x > width + 60) p.x = -60;
        }
        drawPlayIcon(p);
      });

      // Floating glowing golden stars
      goldenStars.forEach((s) => {
        if (!prefersReducedMotion) {
          s.x += s.vx;
          s.y += s.vy;
          s.rot += s.vRot;
          if (s.y < -20) {
            s.y = height + 20;
            s.x = Math.random() * width;
          }
          if (s.x < -20) s.x = width + 20;
          if (s.x > width + 20) s.x = -20;
        }
        drawStar(s, time);
      });

      // Glowing neon particles
      particles.forEach((pt) => {
        if (!prefersReducedMotion) {
          pt.x += pt.vx;
          pt.y += pt.vy;
          if (pt.y < -12) {
            pt.y = height + 12;
            pt.x = Math.random() * width;
          }
          if (pt.x < -12) pt.x = width + 12;
          if (pt.x > width + 12) pt.x = -12;
        }

        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [theme, activeGame]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};

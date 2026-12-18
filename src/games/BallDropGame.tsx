import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { WinnerModal } from '../components/WinnerModal';
import { audioEngine } from '../utils/audioEngine';

const DURATION_OPTIONS = [
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
  { label: '2m', value: 120 },
  { label: '3m', value: 180 },
] as const;

const BUCKET_COLORS = [
  { top: '#E11D48', bottom: '#881337', glow: 'rgba(225, 29, 72, 0.55)' },
  { top: '#2563EB', bottom: '#1E3A8A', glow: 'rgba(37, 99, 235, 0.55)' },
  { top: '#059669', bottom: '#064E3B', glow: 'rgba(5, 150, 105, 0.55)' },
  { top: '#7C3AED', bottom: '#4C1D95', glow: 'rgba(124, 58, 237, 0.55)' },
  { top: '#EA580C', bottom: '#7C2D12', glow: 'rgba(234, 88, 12, 0.55)' },
  { top: '#0891B2', bottom: '#164E63', glow: 'rgba(8, 145, 178, 0.55)' },
  { top: '#DB2777', bottom: '#831843', glow: 'rgba(219, 39, 119, 0.55)' },
  { top: '#D97706', bottom: '#78350F', glow: 'rgba(217, 119, 6, 0.55)' },
];

// Logical coordinate space for crisp HiDPI scaling
const BOARD_W = 1200;
const BOARD_H = 780;
const PLAY_LEFT = 126;
const PLAY_RIGHT = 1074;
const PLAY_WIDTH = PLAY_RIGHT - PLAY_LEFT;
const CLAW_Y = 58;
const PORTAL_Y = 594;
const BUCKET_TOP_Y = 656;
const BUCKET_H = 88;
const BALL_RADIUS = 16;
const CONVEYOR_ITEM_W = 142;

type DropPhase = 'idle' | 'claw_sway' | 'dropping' | 'landed';

interface PegNode {
  x: number;
  y: number;
  r: number;
  row: number;
  hitGlow: number;
}

interface BumperNode {
  x: number;
  y: number;
  r: number;
  hitGlow: number;
}

interface TrailPoint {
  x: number;
  y: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface PhysicsState {
  phase: DropPhase;
  paused: boolean;
  durationSec: number;
  remainingSec: number;
  clawX: number;
  clawTargetX: number;
  clawTimer: number;
  clawOpenAmount: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballSpin: number;
  stuckTimer: number;
  lastChimeAt: number;
  lastUrgentTickSec: number;
  conveyorOffset: number;
  camZoom: number;
  camFocusX: number;
  camFocusY: number;
  winningBucketIdx: number | null;
  winningPlayerName: string | null;
  landedHoldTimer: number;
  modalTriggered: boolean;
  portalFlash: number;
  pegs: PegNode[];
  bumpers: BumperNode[];
  trail: TrailPoint[];
  sparks: SparkParticle[];
  ambientTime: number;
}

function buildPegGrid(): PegNode[] {
  const pegs: PegNode[] = [];
  const rows = 8;
  const startY = 168;
  const rowGap = 54;
  const colSpacing = 82;

  for (let r = 0; r < rows; r++) {
    const count = r % 2 === 0 ? 10 : 11;
    const totalSpan = (count - 1) * colSpacing;
    const startX = BOARD_W / 2 - totalSpan / 2;
    for (let c = 0; c < count; c++) {
      const px = startX + c * colSpacing;
      if (px >= PLAY_LEFT + 34 && px <= PLAY_RIGHT - 34) {
        pegs.push({
          x: px,
          y: startY + r * rowGap,
          r: 10.5,
          row: r,
          hitGlow: 0,
        });
      }
    }
  }
  return pegs;
}

function buildSideBumpers(): BumperNode[] {
  return [
    { x: PLAY_LEFT + 26, y: 276, r: 22, hitGlow: 0 },
    { x: PLAY_RIGHT - 26, y: 276, r: 22, hitGlow: 0 },
    { x: PLAY_LEFT + 26, y: 438, r: 24, hitGlow: 0 },
    { x: PLAY_RIGHT - 26, y: 438, r: 24, hitGlow: 0 },
  ];
}

function createInitialPhysicsState(durationSec: number): PhysicsState {
  return {
    phase: 'idle',
    paused: false,
    durationSec,
    remainingSec: durationSec,
    clawX: BOARD_W / 2,
    clawTargetX: BOARD_W / 2,
    clawTimer: 0,
    clawOpenAmount: 0,
    ballX: BOARD_W / 2,
    ballY: CLAW_Y + 36,
    ballVx: 0,
    ballVy: 0,
    ballSpin: 0,
    stuckTimer: 0,
    lastChimeAt: 0,
    lastUrgentTickSec: -1,
    conveyorOffset: 0,
    camZoom: 1,
    camFocusX: BOARD_W / 2,
    camFocusY: BOARD_H / 2,
    winningBucketIdx: null,
    winningPlayerName: null,
    landedHoldTimer: 0,
    modalTriggered: false,
    portalFlash: 0,
    pegs: buildPegGrid(),
    bumpers: buildSideBumpers(),
    trail: [],
    sparks: [],
    ambientTime: 0,
  };
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitTextEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export const BallDropGame: React.FC = () => {
  const {
    participants,
    autoRemoveWinner,
    removeParticipantByName,
    gameStartSignal,
    loadSampleParticipants,
    fullBoardMode,
  } = useHub();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const participantsRef = useRef<string[]>(participants);
  const lastHandledNonceRef = useRef<number>(0);

  const [durationSec, setDurationSec] = useState<number>(60);
  const [phase, setPhase] = useState<DropPhase>('idle');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [displayTime, setDisplayTime] = useState<number>(60);
  const [winner, setWinner] = useState<string | null>(null);
  const hasParticipants = participants.length > 0;

  const physRef = useRef<PhysicsState>(createInitialPhysicsState(60));

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  const spawnSparks = useCallback(
    (x: number, y: number, count: number, palette: string[], speedScale = 1) => {
      const p = physRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (90 + Math.random() * 260) * speedScale;
        p.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.55,
          color: palette[i % palette.length],
          size: 2.5 + Math.random() * 3.5,
        });
      }
      if (p.sparks.length > 260) {
        p.sparks.splice(0, p.sparks.length - 260);
      }
    },
    []
  );

  const handleSelectDuration = (sec: number) => {
    if (physRef.current.phase !== 'idle') return;
    audioEngine.playBrushPop(1.05);
    setDurationSec(sec);
    setDisplayTime(sec);
    physRef.current.durationSec = sec;
    physRef.current.remainingSec = sec;
  };

  const handleDropBall = useCallback(() => {
    const names = participantsRef.current;
    if (names.length === 0) return;

    const p = physRef.current;
    if (p.phase === 'claw_sway' || p.phase === 'dropping') return;

    const chosenDuration = durationSec;
    const fresh = createInitialPhysicsState(chosenDuration);
    fresh.conveyorOffset = p.conveyorOffset;
    fresh.phase = 'claw_sway';
    fresh.clawTargetX = BOARD_W / 2 + (Math.random() - 0.5) * 420;
    fresh.clawX = BOARD_W / 2;
    fresh.ballX = fresh.clawX;
    fresh.ballY = CLAW_Y + 36;

    physRef.current = fresh;
    setWinner(null);
    setIsPaused(false);
    setPhase('claw_sway');
    setDisplayTime(chosenDuration);
    audioEngine.playDrumroll();
  }, [durationSec]);

  const handleTogglePause = useCallback(() => {
    const p = physRef.current;
    if (p.phase !== 'claw_sway' && p.phase !== 'dropping') return;
    p.paused = !p.paused;
    setIsPaused(p.paused);
    audioEngine.playBrushPop(p.paused ? 0.9 : 1.1);
  }, []);

  const handleNewGame = useCallback(() => {
    const keptOffset = physRef.current.conveyorOffset;
    const fresh = createInitialPhysicsState(durationSec);
    fresh.conveyorOffset = keptOffset;
    physRef.current = fresh;
    setWinner(null);
    setIsPaused(false);
    setPhase('idle');
    setDisplayTime(durationSec);
    audioEngine.playBrushPop(1.08);
  }, [durationSec]);

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'ball' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      handleDropBall();
    }
  }, [gameStartSignal, handleDropBall]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinner) {
      removeParticipantByName(winner);
    }
    setWinner(null);
  };

  // Main 60 FPS HiDPI Physics & 3D-Perspective Canvas Loop
  useEffect(() => {
    if (!hasParticipants) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = container.clientWidth || 960;
    let cssH = container.clientHeight || 620;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let resizeRafId = 0;
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const nextCssW = Math.max(320, Math.round(rect.width));
      const nextCssH = Math.max(320, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextCanvasW = Math.round(nextCssW * nextDpr);
      const nextCanvasH = Math.round(nextCssH * nextDpr);
      cssW = nextCssW;
      cssH = nextCssH;
      dpr = nextDpr;
      if (canvas.width !== nextCanvasW) canvas.width = nextCanvasW;
      if (canvas.height !== nextCanvasH) canvas.height = nextCanvasH;
    };
    updateSize();

    const scheduleResize = () => {
      if (resizeRafId) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        updateSize();
      });
    };

    const observer = new ResizeObserver(scheduleResize);
    observer.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let lastUiTickMs = 0;

    const resolveBucketAtX = (x: number, names: string[], offset: number) => {
      if (names.length === 0) return { idx: 0, name: 'Add Names', centerX: BOARD_W / 2 };
      const count = names.length;

      if (count <= 10) {
        const bw = PLAY_WIDTH / count;
        const clamped = Math.max(PLAY_LEFT + 1, Math.min(PLAY_RIGHT - 1, x));
        const idx = Math.min(count - 1, Math.max(0, Math.floor((clamped - PLAY_LEFT) / bw)));
        return {
          idx,
          name: names[idx],
          centerX: PLAY_LEFT + idx * bw + bw / 2,
        };
      }

      const totalSpan = count * CONVEYOR_ITEM_W;
      const relX = x - PLAY_LEFT;
      const stripPos = (((relX + offset) % totalSpan) + totalSpan) % totalSpan;
      const idx = Math.min(count - 1, Math.max(0, Math.floor(stripPos / CONVEYOR_ITEM_W)));
      const bucketStartInStrip = idx * CONVEYOR_ITEM_W;
      let screenStart = PLAY_LEFT + bucketStartInStrip - (offset % totalSpan);
      while (screenStart < PLAY_LEFT - CONVEYOR_ITEM_W) screenStart += totalSpan;
      while (screenStart > PLAY_RIGHT) screenStart -= totalSpan;
      return {
        idx,
        name: names[idx],
        centerX: screenStart + CONVEYOR_ITEM_W / 2,
      };
    };

    const stepPhysics = (dt: number) => {
      const p = physRef.current;
      const names = participantsRef.current;
      p.ambientTime += dt;

      // Decay peg, bumper, and portal glows
      for (let i = 0; i < p.pegs.length; i++) {
        if (p.pegs[i].hitGlow > 0) p.pegs[i].hitGlow = Math.max(0, p.pegs[i].hitGlow - dt * 2.9);
      }
      for (let i = 0; i < p.bumpers.length; i++) {
        if (p.bumpers[i].hitGlow > 0)
          p.bumpers[i].hitGlow = Math.max(0, p.bumpers[i].hitGlow - dt * 2.8);
      }
      if (p.portalFlash > 0) p.portalFlash = Math.max(0, p.portalFlash - dt * 2.2);

      // Update sparks
      for (let i = p.sparks.length - 1; i >= 0; i--) {
        const sp = p.sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          p.sparks.splice(i, 1);
          continue;
        }
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      // Advance conveyor belt if more than 10 players and not landed/paused
      if (names.length > 10 && p.phase !== 'landed' && !p.paused) {
        const speed = p.phase === 'dropping' ? 142 : 76;
        const totalSpan = names.length * CONVEYOR_ITEM_W;
        p.conveyorOffset = (p.conveyorOffset + speed * dt) % totalSpan;
      }

      if (p.paused) return;

      if (p.phase === 'idle') {
        p.clawX = BOARD_W / 2 + Math.sin(p.ambientTime * 1.35) * 90;
        p.ballX = p.clawX;
        p.ballY = CLAW_Y + 36;
        p.camZoom += (1 - p.camZoom) * Math.min(1, dt * 6);
        p.camFocusX += (BOARD_W / 2 - p.camFocusX) * Math.min(1, dt * 6);
        p.camFocusY += (BOARD_H / 2 - p.camFocusY) * Math.min(1, dt * 6);
        return;
      }

      if (p.phase === 'claw_sway') {
        p.clawTimer += dt;
        const swayDur = 1.15;
        const t = Math.min(1, p.clawTimer / swayDur);
        const eased = 1 - Math.pow(1 - t, 3);
        const sweep = Math.sin(t * Math.PI * 2.2) * 140 * (1 - t);
        p.clawX = BOARD_W / 2 + (p.clawTargetX - BOARD_W / 2) * eased + sweep;
        p.clawX = Math.max(PLAY_LEFT + 95, Math.min(PLAY_RIGHT - 95, p.clawX));
        p.ballX = p.clawX;
        p.ballY = CLAW_Y + 36;

        if (t > 0.78) {
          p.clawOpenAmount = (t - 0.78) / 0.22;
        }

        if (p.clawTimer >= swayDur) {
          p.phase = 'dropping';
          p.clawOpenAmount = 1;
          p.ballVx = (Math.random() - 0.5) * 150;
          p.ballVy = 75;
          p.trail = [{ x: p.ballX, y: p.ballY }];
          setPhase('dropping');
          audioEngine.playBrushPop(1.2);
        }
        return;
      }

      if (p.phase === 'dropping') {
        p.remainingSec = Math.max(0, p.remainingSec - dt);

        // Urgent final-5s timer ticks
        const ceilSec = Math.ceil(p.remainingSec);
        if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== p.lastUrgentTickSec) {
          p.lastUrgentTickSec = ceilSec;
          audioEngine.playTimerTick(true);
        }

        // Sub-step physics for crisp, tunnel-free peg collisions
        const subSteps = 3;
        const subDt = dt / subSteps;
        const gravity = p.remainingSec <= 0.45 ? 1680 : 1040;
        const portalActive = p.remainingSec > 2.45;

        for (let s = 0; s < subSteps; s++) {
          p.ballVy += gravity * subDt;
          // Gentle horizontal drag so velocity remains controlled
          p.ballVx *= Math.pow(0.992, subDt * 60);
          p.ballX += p.ballVx * subDt;
          p.ballY += p.ballVy * subDt;
          p.ballSpin += (p.ballVx * 0.012) * subDt;

          // Cabinet side wall bounds
          if (p.ballX < PLAY_LEFT + BALL_RADIUS + 4) {
            p.ballX = PLAY_LEFT + BALL_RADIUS + 4;
            p.ballVx = Math.abs(p.ballVx) * 0.78 + 55;
            audioEngine.playPegClick(1.1);
          } else if (p.ballX > PLAY_RIGHT - BALL_RADIUS - 4) {
            p.ballX = PLAY_RIGHT - BALL_RADIUS - 4;
            p.ballVx = -Math.abs(p.ballVx) * 0.78 - 55;
            audioEngine.playPegClick(1.1);
          }

          if (p.ballY < CLAW_Y + 20) {
            p.ballY = CLAW_Y + 20;
            p.ballVy = Math.abs(p.ballVy) * 0.7;
          }

          // Peg collisions
          for (let i = 0; i < p.pegs.length; i++) {
            const peg = p.pegs[i];
            const dx = p.ballX - peg.x;
            const dy = p.ballY - peg.y;
            const minDist = BALL_RADIUS + peg.r;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;

              // Push out
              p.ballX = peg.x + nx * (minDist + 0.5);
              p.ballY = peg.y + ny * (minDist + 0.5);

              const dot = p.ballVx * nx + p.ballVy * ny;
              if (dot < 0) {
                const restitution = 0.74;
                p.ballVx -= (1 + restitution) * dot * nx;
                p.ballVy -= (1 + restitution) * dot * ny;
                // Micro sideways scatter so vertical hits never balance endlessly
                p.ballVx += (Math.random() - 0.5) * 76 + (Math.abs(nx) < 0.08 ? (Math.random() < 0.5 ? -55 : 55) : 0);
              }

              peg.hitGlow = 1;
              const nowMs = performance.now();
              if (nowMs - p.lastChimeAt > 42) {
                p.lastChimeAt = nowMs;
                audioEngine.playPegChime(peg.row + (i % 3));
              }
              spawnSparks(peg.x + nx * peg.r, peg.y + ny * peg.r, 5, ['#FDE047', '#06B6D4', '#FFFFFF'], 0.65);
            }
          }

          // Side bumper collisions
          for (let i = 0; i < p.bumpers.length; i++) {
            const bmp = p.bumpers[i];
            const dx = p.ballX - bmp.x;
            const dy = p.ballY - bmp.y;
            const minDist = BALL_RADIUS + bmp.r;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              p.ballX = bmp.x + nx * (minDist + 1);
              p.ballY = bmp.y + ny * (minDist + 1);
              p.ballVx = nx * 360 + (Math.random() - 0.5) * 60;
              p.ballVy = ny * 310 - 120;
              bmp.hitGlow = 1;
              audioEngine.playPegChime(6);
              spawnSparks(bmp.x, bmp.y, 10, ['#FF0033', '#F5B800', '#38BDF8'], 1.0);
            }
          }

          // Fixed bucket divider rims when portal is closed (for <=10 players)
          if (!portalActive && names.length > 0 && names.length <= 10 && p.ballY >= BUCKET_TOP_Y - 6) {
            const bw = PLAY_WIDTH / names.length;
            for (let b = 1; b < names.length; b++) {
              const divX = PLAY_LEFT + b * bw;
              const dx = p.ballX - divX;
              const dy = p.ballY - BUCKET_TOP_Y;
              const minD = BALL_RADIUS + 5;
              if (dx * dx + dy * dy < minD * minD) {
                const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
                const nx = dx / dist;
                p.ballX = divX + nx * minD;
                p.ballVx = nx * 130;
              }
            }
          }

          // Portal Recycle Loop while timer > 2.45s
          if (portalActive && p.ballY >= PORTAL_Y) {
            p.portalFlash = 1;
            spawnSparks(p.ballX, PORTAL_Y, 18, ['#06B6D4', '#38BDF8', '#FDE047'], 1.25);
            audioEngine.playPortalWhoosh();

            // Warp back cleanly to upper claw emitter so cascade continues smoothly
            const nextX = PLAY_LEFT + 140 + Math.random() * (PLAY_WIDTH - 280);
            p.clawX = nextX;
            p.ballX = nextX;
            p.ballY = CLAW_Y + 40;
            p.ballVx = (Math.random() - 0.5) * 190;
            p.ballVy = 95;
            p.trail = [{ x: p.ballX, y: p.ballY }];
            spawnSparks(p.ballX, p.ballY, 14, ['#F5B800', '#06B6D4', '#FFFFFF'], 0.9);
            break;
          }
        }

        // Anti-stall nudge if balanced on top of a peg
        const speedSq = p.ballVx * p.ballVx + p.ballVy * p.ballVy;
        if (speedSq < 1800) {
          p.stuckTimer += dt;
          if (p.stuckTimer > 0.25) {
            p.ballVx += (Math.random() < 0.5 ? -1 : 1) * 160;
            p.ballVy -= 110;
            p.stuckTimer = 0;
          }
        } else {
          p.stuckTimer = 0;
        }

        // At 0s, smoothly guide ball straight down if still above buckets
        if (p.remainingSec <= 0.35 && p.ballY < BUCKET_TOP_Y + 12) {
          p.ballVy = Math.max(p.ballVy, 680);
        }

        // Record smooth glowing motion trail
        p.trail.push({ x: p.ballX, y: p.ballY });
        if (p.trail.length > 20) p.trail.shift();

        // Dynamic camera tracking & final-5s zoom-in
        if (p.remainingSec <= 5.0) {
          const zoomProgress = Math.min(1, (5.0 - p.remainingSec) / 4.2);
          const targetZoom = 1 + zoomProgress * 0.36;
          const targetX = BOARD_W / 2 + (p.ballX - BOARD_W / 2) * 0.55;
          const targetY = BOARD_H / 2 + (Math.max(360, p.ballY) - BOARD_H / 2) * 0.62;
          p.camZoom += (targetZoom - p.camZoom) * Math.min(1, dt * 4.5);
          p.camFocusX += (targetX - p.camFocusX) * Math.min(1, dt * 4.5);
          p.camFocusY += (targetY - p.camFocusY) * Math.min(1, dt * 4.5);
        } else {
          const targetX = BOARD_W / 2 + (p.ballX - BOARD_W / 2) * 0.12;
          const targetY = BOARD_H / 2 + (p.ballY - BOARD_H / 2) * 0.08;
          p.camZoom += (1.03 - p.camZoom) * Math.min(1, dt * 3);
          p.camFocusX += (targetX - p.camFocusX) * Math.min(1, dt * 3);
          p.camFocusY += (targetY - p.camFocusY) * Math.min(1, dt * 3);
        }

        // Bucket Catch Check once portal is closed
        if (!portalActive && p.ballY >= BUCKET_TOP_Y + 18) {
          const caught = resolveBucketAtX(p.ballX, names, p.conveyorOffset);
          p.phase = 'landed';
          p.remainingSec = 0;
          p.winningBucketIdx = caught.idx;
          p.winningPlayerName = caught.name;
          p.ballX = caught.centerX;
          p.ballY = BUCKET_TOP_Y + BUCKET_H * 0.44;
          p.ballVx = 0;
          p.ballVy = 0;
          p.landedHoldTimer = 0;
          setDisplayTime(0);
          setPhase('landed');
          audioEngine.playConfirmChime();
          spawnSparks(
            p.ballX,
            p.ballY,
            48,
            ['#F5B800', '#FEF08A', '#FF0033', '#06B6D4', '#10B981'],
            1.45
          );
        }
        return;
      }

      if (p.phase === 'landed') {
        p.landedHoldTimer += dt;
        // Zoom gently toward the winning bucket
        p.camZoom += (1.42 - p.camZoom) * Math.min(1, dt * 5);
        p.camFocusX += (p.ballX - p.camFocusX) * Math.min(1, dt * 5);
        p.camFocusY += ((BUCKET_TOP_Y + 20) - p.camFocusY) * Math.min(1, dt * 5);

        if (!p.modalTriggered && p.landedHoldTimer >= 0.72 && p.winningPlayerName) {
          p.modalTriggered = true;
          setWinner(p.winningPlayerName);
        }
      }
    };

    const renderBoard = () => {
      const p = physRef.current;
      const names = participantsRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Fit 1200x780 board cleanly inside canvas container
      const fitScale = Math.min(cssW / BOARD_W, cssH / BOARD_H);
      const offsetX = (cssW - BOARD_W * fitScale) / 2;
      const offsetY = (cssH - BOARD_H * fitScale) / 2;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(fitScale, fitScale);

      // Apply camera tracking zoom
      ctx.translate(BOARD_W / 2, BOARD_H / 2);
      ctx.scale(p.camZoom, p.camZoom);
      ctx.translate(-p.camFocusX, -p.camFocusY);

      // 1. 3D Perspective Cabinet Backplate
      const cabinetGrad = ctx.createLinearGradient(0, 16, 0, BOARD_H - 16);
      cabinetGrad.addColorStop(0, '#101836');
      cabinetGrad.addColorStop(0.55, '#090E22');
      cabinetGrad.addColorStop(1, '#050814');
      drawRoundedRectPath(ctx, 84, 18, BOARD_W - 168, BOARD_H - 36, 28);
      ctx.fillStyle = cabinetGrad;
      ctx.fill();

      // Subtle 3D perspective floor/wall grid lines inside cabinet
      ctx.save();
      drawRoundedRectPath(ctx, 84, 18, BOARD_W - 168, BOARD_H - 36, 28);
      ctx.clip();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1.2;
      for (let gx = 150; gx <= 1050; gx += 100) {
        ctx.beginPath();
        ctx.moveTo(BOARD_W / 2 + (gx - BOARD_W / 2) * 0.88, 20);
        ctx.lineTo(gx, BOARD_H - 20);
        ctx.stroke();
      }
      for (let gy = 110; gy <= 660; gy += 90) {
        ctx.beginPath();
        ctx.moveTo(84, gy);
        ctx.lineTo(BOARD_W - 84, gy);
        ctx.stroke();
      }

      // Dynamic Overhead Spotlights
      const spotSweep = Math.sin(p.ambientTime * 1.1) * 140;
      const drawSpotlight = (sx: number, targetX: number, color: string) => {
        const g = ctx.createLinearGradient(sx, 0, targetX, 620);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sx - 24, 18);
        ctx.lineTo(sx + 24, 18);
        ctx.lineTo(targetX + 185, 650);
        ctx.lineTo(targetX - 185, 650);
        ctx.closePath();
        ctx.fill();
      };
      drawSpotlight(330, 520 + spotSweep * 0.65, 'rgba(245, 184, 0, 0.14)');
      drawSpotlight(870, 680 - spotSweep * 0.65, 'rgba(6, 182, 212, 0.14)');

      // Follow-ball spotlight cone during drop
      if (p.phase === 'dropping' || p.phase === 'landed') {
        const ballSpot = ctx.createRadialGradient(p.ballX, p.ballY, 12, p.ballX, p.ballY, 175);
        ballSpot.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
        ballSpot.addColorStop(0.55, 'rgba(6, 182, 212, 0.08)');
        ballSpot.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ballSpot;
        ctx.beginPath();
        ctx.arc(p.ballX, p.ballY, 175, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Metallic Gold Outer Bevel Frame + Inner Neon Trim
      drawRoundedRectPath(ctx, 84, 18, BOARD_W - 168, BOARD_H - 36, 28);
      const goldFrameGrad = ctx.createLinearGradient(84, 18, BOARD_W - 84, BOARD_H - 18);
      goldFrameGrad.addColorStop(0, '#FEF08A');
      goldFrameGrad.addColorStop(0.28, '#F5B800');
      goldFrameGrad.addColorStop(0.6, '#B45309');
      goldFrameGrad.addColorStop(1, '#FDE047');
      ctx.lineWidth = 10;
      ctx.strokeStyle = goldFrameGrad;
      ctx.stroke();

      drawRoundedRectPath(ctx, 102, 34, BOARD_W - 204, BOARD_H - 68, 20);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.5)';
      ctx.stroke();

      // Cabinet Playfield Side Rails (3D metallic walls at PLAY_LEFT & PLAY_RIGHT)
      const railGradL = ctx.createLinearGradient(PLAY_LEFT - 20, 0, PLAY_LEFT, 0);
      railGradL.addColorStop(0, '#1E293B');
      railGradL.addColorStop(1, '#475569');
      ctx.fillStyle = railGradL;
      ctx.fillRect(PLAY_LEFT - 18, 42, 18, BOARD_H - 84);

      const railGradR = ctx.createLinearGradient(PLAY_RIGHT, 0, PLAY_RIGHT + 20, 0);
      railGradR.addColorStop(0, '#475569');
      railGradR.addColorStop(1, '#1E293B');
      ctx.fillStyle = railGradR;
      ctx.fillRect(PLAY_RIGHT, 42, 18, BOARD_H - 84);

      // 3. Lower Recycle Portal Beam (active while remainingSec > 2.45 during drop)
      const portalActive =
        p.phase === 'idle' ||
        p.phase === 'claw_sway' ||
        (p.phase === 'dropping' && p.remainingSec > 2.45);
      if (portalActive) {
        const pulse = 0.55 + 0.45 * Math.sin(p.ambientTime * 5) + p.portalFlash * 0.6;
        ctx.save();
        const beamGrad = ctx.createLinearGradient(PLAY_LEFT, PORTAL_Y, PLAY_RIGHT, PORTAL_Y);
        beamGrad.addColorStop(0, 'rgba(6, 182, 212, 0.05)');
        beamGrad.addColorStop(0.5, `rgba(6, 182, 212, ${Math.min(0.6, 0.25 * pulse)})`);
        beamGrad.addColorStop(1, 'rgba(6, 182, 212, 0.05)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(PLAY_LEFT + 6, PORTAL_Y - 12, PLAY_WIDTH - 12, 24);

        ctx.strokeStyle = `rgba(103, 232, 249, ${Math.min(1, 0.45 + p.portalFlash * 0.55)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -p.ambientTime * 60;
        ctx.beginPath();
        ctx.moveTo(PLAY_LEFT + 8, PORTAL_Y);
        ctx.lineTo(PLAY_RIGHT - 8, PORTAL_Y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (p.phase === 'dropping') {
          ctx.font = '800 12px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(165, 243, 252, 0.88)';
          ctx.fillText('▲ BOUNCE LOOP ACTIVE — FINAL DROP AT LAST 2.5s ▲', BOARD_W / 2, PORTAL_Y - 16);
        }
        ctx.restore();
      } else if (p.phase === 'dropping') {
        ctx.save();
        ctx.font = '900 14px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FDE047';
        ctx.fillText('▼ FINAL DROP TO WINNER BUCKET! ▼', BOARD_W / 2, PORTAL_Y - 12);
        ctx.restore();
      }

      // 4. Side Neon Bumpers
      for (let i = 0; i < p.bumpers.length; i++) {
        const b = p.bumpers[i];
        ctx.save();
        if (b.hitGlow > 0.02) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + 14 * (1 - b.hitGlow * 0.5), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 0, 51, ${b.hitGlow * 0.42})`;
          ctx.fill();
        }
        const bmpGrad = ctx.createRadialGradient(b.x - 5, b.y - 6, 3, b.x, b.y, b.r);
        bmpGrad.addColorStop(0, '#FEF08A');
        bmpGrad.addColorStop(0.45, '#FF0033');
        bmpGrad.addColorStop(1, '#881337');
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = bmpGrad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#F5B800';
        ctx.stroke();
        ctx.restore();
      }

      // 5. 3D Shaded Plinko Pegs with Impact Flash Rings
      for (let i = 0; i < p.pegs.length; i++) {
        const peg = p.pegs[i];
        // Drop shadow
        ctx.beginPath();
        ctx.arc(peg.x + 3, peg.y + 4, peg.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fill();

        // Hit shockwave ring
        if (peg.hitGlow > 0.02) {
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, peg.r + (1 - peg.hitGlow) * 18, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(103, 232, 249, ${peg.hitGlow * 0.85})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // 3D Sphere body
        const pg = ctx.createRadialGradient(
          peg.x - peg.r * 0.35,
          peg.y - peg.r * 0.35,
          1.5,
          peg.x,
          peg.y,
          peg.r
        );
        if (peg.hitGlow > 0.15) {
          pg.addColorStop(0, '#FFFFFF');
          pg.addColorStop(0.5, '#67E8F9');
          pg.addColorStop(1, '#0284C7');
        } else {
          pg.addColorStop(0, '#FFFBEB');
          pg.addColorStop(0.45, '#F5B800');
          pg.addColorStop(1, '#92400E');
        }
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
        ctx.fillStyle = pg;
        ctx.fill();
      }

      // 6. Dynamic Bottom Catch Buckets (Fixed <=10, Conveyor Track >10)
      ctx.save();
      drawRoundedRectPath(ctx, PLAY_LEFT, BUCKET_TOP_Y - 12, PLAY_WIDTH, BUCKET_H + 22, 14);
      ctx.clip();

      // Conveyor metallic track background
      ctx.fillStyle = '#070B19';
      ctx.fillRect(PLAY_LEFT, BUCKET_TOP_Y - 12, PLAY_WIDTH, BUCKET_H + 22);

      const drawSingleBucket = (
        bx: number,
        bw: number,
        name: string,
        idx: number,
        isWinnerBucket: boolean
      ) => {
        const pal = BUCKET_COLORS[idx % BUCKET_COLORS.length];
        const padX = 3;
        const rx = bx + padX;
        const rw = Math.max(24, bw - padX * 2);

        if (isWinnerBucket) {
          ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
          ctx.shadowBlur = 22;
        }

        const bg = ctx.createLinearGradient(rx, BUCKET_TOP_Y, rx, BUCKET_TOP_Y + BUCKET_H);
        if (isWinnerBucket) {
          bg.addColorStop(0, '#FEF08A');
          bg.addColorStop(0.45, '#F5B800');
          bg.addColorStop(1, '#B45309');
        } else {
          bg.addColorStop(0, pal.top);
          bg.addColorStop(1, pal.bottom);
        }
        drawRoundedRectPath(ctx, rx, BUCKET_TOP_Y + 4, rw, BUCKET_H - 6, 12);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.shadowBlur = 0;

        // 3D top lip rim
        ctx.lineWidth = isWinnerBucket ? 3.5 : 2;
        ctx.strokeStyle = isWinnerBucket ? '#FFFFFF' : 'rgba(255, 255, 255, 0.38)';
        ctx.stroke();

        // Top gloss bar
        drawRoundedRectPath(ctx, rx + 4, BUCKET_TOP_Y + 8, Math.max(8, rw - 8), 10, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();

        // Crisp Player Name Label
        const fontSize = bw >= 120 ? 15 : bw >= 92 ? 13 : 11;
        ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fitted = fitTextEllipsis(ctx, name, Math.max(18, rw - 14));
        const textY = BUCKET_TOP_Y + BUCKET_H * 0.57;

        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5, 8, 20, 0.9)';
        ctx.strokeText(fitted, rx + rw / 2, textY);
        ctx.fillStyle = isWinnerBucket ? '#090B14' : '#FFFFFF';
        ctx.fillText(fitted, rx + rw / 2, textY);
      };

      if (names.length === 0) {
        drawSingleBucket(PLAY_LEFT, PLAY_WIDTH, 'Add Names in Sulatan ng Pangalan', 0, false);
      } else if (names.length <= 10) {
        const bw = PLAY_WIDTH / names.length;
        for (let i = 0; i < names.length; i++) {
          drawSingleBucket(
            PLAY_LEFT + i * bw,
            bw,
            names[i],
            i,
            p.phase === 'landed' && p.winningBucketIdx === i
          );
        }
      } else {
        // O(1) visible-window draw for 11 up to 200+ players on seamless conveyor track
        const totalSpan = names.length * CONVEYOR_ITEM_W;
        const offsetMod = ((p.conveyorOffset % totalSpan) + totalSpan) % totalSpan;
        const firstVisible = Math.floor(offsetMod / CONVEYOR_ITEM_W);
        const shiftX = offsetMod % CONVEYOR_ITEM_W;
        const visibleCount = Math.ceil(PLAY_WIDTH / CONVEYOR_ITEM_W) + 2;

        for (let k = 0; k < visibleCount; k++) {
          const idx = (firstVisible + k) % names.length;
          const bx = PLAY_LEFT - shiftX + k * CONVEYOR_ITEM_W;
          drawSingleBucket(
            bx,
            CONVEYOR_ITEM_W,
            names[idx],
            idx,
            p.phase === 'landed' && p.winningBucketIdx === idx
          );
        }
      }
      ctx.restore();

      // Conveyor Indicator Badge when > 10 players
      if (names.length > 10) {
        ctx.save();
        ctx.font = '800 11px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.fillText(`CONVEYOR TRACK • ${names.length} PLAYERS ACTIVE`, PLAY_RIGHT - 8, BUCKET_TOP_Y - 17);
        ctx.restore();
      }

      // 7. Top Motorized Dropper Claw Rail & Claw Carriage
      const railBar = ctx.createLinearGradient(0, CLAW_Y - 12, 0, CLAW_Y + 4);
      railBar.addColorStop(0, '#94A3B8');
      railBar.addColorStop(0.5, '#F8FAFC');
      railBar.addColorStop(1, '#334155');
      ctx.fillStyle = railBar;
      ctx.fillRect(PLAY_LEFT + 16, CLAW_Y - 10, PLAY_WIDTH - 32, 10);

      // Claw Carriage
      ctx.save();
      ctx.translate(p.clawX, CLAW_Y);
      drawRoundedRectPath(ctx, -28, -16, 56, 26, 8);
      ctx.fillStyle = '#F5B800';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FEF08A';
      ctx.stroke();

      // Claw arms
      const openAngle = 0.25 + p.clawOpenAmount * 0.52;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      // Left arm
      ctx.beginPath();
      ctx.moveTo(-12, 10);
      ctx.lineTo(-12 - Math.sin(openAngle) * 18, 28);
      ctx.lineTo(-6 - Math.sin(openAngle) * 12, 42);
      ctx.stroke();
      // Right arm
      ctx.beginPath();
      ctx.moveTo(12, 10);
      ctx.lineTo(12 + Math.sin(openAngle) * 18, 28);
      ctx.lineTo(6 + Math.sin(openAngle) * 12, 42);
      ctx.stroke();
      ctx.restore();

      // 8. Ball Motion Trail
      if (p.phase === 'dropping' && p.trail.length > 1) {
        for (let i = 0; i < p.trail.length - 1; i++) {
          const ratio = (i + 1) / p.trail.length;
          ctx.beginPath();
          ctx.arc(p.trail[i].x, p.trail[i].y, BALL_RADIUS * ratio * 0.85, 0, Math.PI * 2);
          ctx.fillStyle =
            p.remainingSec <= 5
              ? `rgba(245, 184, 0, ${ratio * 0.34})`
              : `rgba(56, 189, 248, ${ratio * 0.32})`;
          ctx.fill();
        }
      }

      // 9. Shiny 3D Metallic / Neon Ball
      ctx.save();
      ctx.translate(p.ballX, p.ballY);
      // Soft drop shadow
      ctx.beginPath();
      ctx.arc(5, 7, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.fill();

      // Outer neon aura
      ctx.shadowColor = p.remainingSec <= 5 && p.phase === 'dropping' ? '#F5B800' : '#06B6D4';
      ctx.shadowBlur = 18;

      const ballGrad = ctx.createRadialGradient(-5, -6, 2, 0, 0, BALL_RADIUS);
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.28, '#FEF08A');
      ballGrad.addColorStop(0.7, '#FF0033');
      ballGrad.addColorStop(1, '#7F1D1D');
      ctx.beginPath();
      ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Rotating metallic meridian glint
      ctx.rotate(p.ballSpin);
      ctx.beginPath();
      ctx.arc(-4, -5, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fill();
      ctx.restore();

      // 10. Impact & Celebration Sparks
      for (let i = 0; i < p.sparks.length; i++) {
        const sp = p.sparks[i];
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      stepPhysics(dt);
      renderBoard();

      if (now - lastUiTickMs >= 90) {
        lastUiTickMs = now;
        const p = physRef.current;
        if (p.phase === 'claw_sway' || p.phase === 'dropping') {
          setDisplayTime(p.remainingSec);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      observer.disconnect();
    };
  }, [hasParticipants, spawnSparks]);

  const isRunning = phase === 'claw_sway' || phase === 'dropping';

  return (
    <div className="flex flex-col justify-between gap-4 h-full">
      {/* Top Game Controls Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Ball Drop
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            3D Plinko &amp; Conveyor Catch for{' '}
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            {participants.length === 1 ? 'player' : 'players'}
            <span className="mx-1.5 text-slate-500">·</span>
            <span
              className={`font-mono-tabular font-extrabold ${
                isRunning && displayTime <= 5
                  ? 'text-[#FF0033] animate-pulse'
                  : 'text-[#06B6D4]'
              }`}
            >
              {isPaused ? `PAUSED (${formatClock(displayTime)})` : formatClock(displayTime)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Drop Duration Selector: 30s, 1m, 2m, 3m */}
          <div className="flex items-center gap-1 bg-[#090B14]/85 border border-white/10 rounded-xl p-1">
            <Timer className="w-3.5 h-3.5 text-[#F5B800] ml-1.5 mr-0.5 shrink-0" />
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isRunning}
                onClick={() => handleSelectDuration(opt.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                  durationSec === opt.value
                    ? 'bg-[#F5B800] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* DROP BALL Button */}
          <button
            type="button"
            disabled={isRunning || participants.length === 0}
            onClick={handleDropBall}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#D90429] hover:brightness-110 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_24px_rgba(255,0,51,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isRunning ? 'DROPPING...' : 'DROP BALL'}</span>
          </button>

          {/* PAUSE / RESUME Button */}
          <button
            type="button"
            disabled={!isRunning}
            onClick={handleTogglePause}
            className={`min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-35 whitespace-nowrap ${
              isPaused
                ? 'bg-[#06B6D4] border-[#67E8F9] text-slate-950'
                : 'bg-[#171D34] hover:bg-[#222A4A] border-[#F5B800]/40 text-[#FDE047]'
            }`}
          >
            {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            <span>{isPaused ? 'RESUME' : 'PAUSE'}</span>
          </button>

          {/* Prominent NEW GAME Button */}
          <button
            type="button"
            onClick={handleNewGame}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_22px_rgba(16,185,129,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>NEW GAME</span>
          </button>
        </div>
      </div>

      {/* Main 3D Plinko Stage or Empty State */}
      {participants.length === 0 ? (
        <div className="flex-1 min-h-[440px] w-full flex flex-col items-center justify-center text-center border border-dashed border-white/15 rounded-2xl p-8 bg-[#090B14]/50">
          <Users className="w-10 h-10 text-[#06B6D4] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            Add Players to Drop the Ball
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Paste any number of viewer names in the Sulatan ng Pangalan sidebar or type{' '}
            <span className="font-mono-tabular text-[#06B6D4]">add Juan, Maria</span> below.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5B800] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Participants</span>
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          onClick={() => {
            if (phase === 'idle') handleDropBall();
          }}
          className={`relative w-full flex-1 ${
            fullBoardMode ? 'min-h-[78vh]' : 'min-h-[520px] h-[64vh] max-h-[720px]'
          } rounded-2xl overflow-hidden bg-[#060916]/75 border border-white/10 shadow-[inset_0_0_40px_rgba(0,0,0,0.65)] ${
            phase === 'idle' ? 'cursor-pointer' : ''
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Floating Live Timer HUD Pill on Board Top-Right */}
          <div className="pointer-events-none absolute top-3 right-3 px-3.5 py-1.5 rounded-xl bg-[#090B14]/90 border border-[#F5B800]/50 shadow-lg flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              {phase === 'idle'
                ? 'Ready'
                : phase === 'claw_sway'
                ? 'Aiming'
                : phase === 'landed'
                ? 'Caught!'
                : displayTime <= 5
                ? 'Final Drop!'
                : 'Time Left'}
            </span>
            <span
              className={`font-mono-tabular text-lg font-black ${
                isRunning && displayTime <= 5
                  ? 'text-[#FF0033] animate-pulse'
                  : 'text-[#FDE047]'
              }`}
            >
              {formatClock(displayTime)}
            </span>
          </div>
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameId="ball"
        gameLabel="Ball Drop"
        fanfareStyle="victory"
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Eye,
  EyeOff,
  Paintbrush,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
} from 'lucide-react';
import { PINOY_WORD_BANK, WordItem } from '../data/wordBank';
import { WordCategory } from '../types';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { CornerWatermark } from '../components/CornerWatermark';
import { ViewerLeaderboard } from '../components/ViewerLeaderboard';
import { WinnerModal } from '../components/WinnerModal';

const BRUSH_COLORS = [
  '#0F172A',
  '#FF0033',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#78350F',
  '#94A3B8',
];

const BRUSH_SIZES = [4, 8, 16, 28];
const CATEGORIES: WordCategory[] = ['All', 'Pagkain', 'Hayop', 'Bagay', 'Artista', 'Lugar'];

export const GarticGame: React.FC = () => {
  const { gameStartSignal, awardViewerPoints } = useHub();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const lastHandledNonceRef = useRef<number>(0);

  const [color, setColor] = useState('#0F172A');
  const [brushSize, setBrushSize] = useState(8);
  const [isEraser, setIsEraser] = useState(false);

  const [category, setCategory] = useState<WordCategory>('All');
  const [secretItem, setSecretItem] = useState<WordItem>(() => PINOY_WORD_BANK[0]);
  const [hostPeek, setHostPeek] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [chatWinnerInput, setChatWinnerInput] = useState('');
  const [celebration, setCelebration] = useState<{
    winner: string;
    label: string;
    subtitle?: string;
    spokenMessage?: string;
  } | null>(null);

  const [duration, setDuration] = useState(90);
  const [timeLeft, setTimeLeft] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  // Initialize crisp white canvas
  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (canvas.width === 0 || canvas.height === 0) {
      canvas.width = 960;
      canvas.height = 560;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
  }, []);

  useEffect(() => {
    clearCanvas();
  }, [clearCanvas]);

  // Countdown Timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setTimerRunning(false);
          audioEngine.playDrumroll();
          return 0;
        }
        if (prev <= 11) {
          audioEngine.playTimerTick(true);
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const generateSecretWord = useCallback(() => {
    const pool =
      category === 'All'
        ? PINOY_WORD_BANK
        : PINOY_WORD_BANK.filter((item) => item.category === category);
    const picked = pool[Math.floor(Math.random() * pool.length)] || PINOY_WORD_BANK[0];
    setSecretItem(picked);
    setAnswerRevealed(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(true);
    audioEngine.playTileClick();
  }, [category, duration]);

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'gartic' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      generateSecretWord();
    }
  }, [gameStartSignal, generateSecretWord]);

  const celebrateChatWinner = useCallback(
    (winnerName: string) => {
      const cleaned = winnerName.trim();
      if (!cleaned) return;
      setAnswerRevealed(true);
      setTimerRunning(false);
      setCelebration({
        winner: cleaned,
        label: 'Gartic on Stream',
        subtitle: `Correct Word: ${secretItem.word}`,
      });
    },
    [secretItem.word]
  );

  const revealAnswer = () => {
    setAnswerRevealed(true);
    setTimerRunning(false);
    const typedWinner = chatWinnerInput.trim();
    if (typedWinner) {
      void awardViewerPoints(typedWinner, 10);
      setChatWinnerInput('');
      setCelebration({
        winner: typedWinner,
        label: 'Gartic on Stream',
        subtitle: `Correct Word: ${secretItem.word}`,
      });
    } else {
      setCelebration({
        winner: secretItem.word,
        label: 'Gartic Answer',
        subtitle: 'Secret word revealed! Award points in the leaderboard.',
        spokenMessage: `Congratulations! The answer is ${secretItem.word}!`,
      });
    }
  };

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save snapshot for Undo (max 25 steps)
    historyRef.current = [
      ...historyRef.current.slice(-24),
      ctx.getImageData(0, 0, canvas.width, canvas.height),
    ];

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getPointerCoords(e);
    lastPosRef.current = pos;

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (isEraser ? brushSize * 1.5 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? '#FFFFFF' : color;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getPointerCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = isEraser ? '#FFFFFF' : color;
    ctx.lineWidth = isEraser ? brushSize * 1.5 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPosRef.current = pos;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPosRef.current = null;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prevSnapshot = historyRef.current.pop();
    if (prevSnapshot) ctx.putImageData(prevSnapshot, 0, 0);
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Gartic on Stream
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Draw the secret word live while viewers guess in YouTube chat
          </p>
        </div>

        {/* Category + Generate Word + Timer */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as WordCategory)}
            aria-label="Word Category"
            className="rounded-xl bg-[#090B14] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-100 focus:border-[#06B6D4] focus:outline-none cursor-pointer"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                Category: {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={generateSecretWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Secret Word</span>
          </button>

          <input
            type="text"
            value={chatWinnerInput}
            onChange={(e) => setChatWinnerInput(e.target.value)}
            placeholder="Chat winner (optional)..."
            maxLength={32}
            className="rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 w-40"
          />

          <button
            type="button"
            onClick={revealAnswer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#EA580C] hover:brightness-110 text-slate-950 text-xs font-extrabold transition-all cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{chatWinnerInput.trim() ? 'Reveal & Celebrate' : 'Reveal Answer'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Drawing Stage + Leaderboard */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_290px] gap-4 flex-1 min-h-0">
        {/* Drawing Column */}
        <div className="flex flex-col gap-3 min-w-0">
          {/* Secret Word & Timer Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#090B14]/85 border border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-semibold text-slate-400">
                {secretItem.category}:
              </span>
              {answerRevealed ? (
                <span className="font-display text-lg sm:text-xl font-extrabold text-[#F5B800] tracking-wide">
                  {secretItem.word}
                </span>
              ) : hostPeek ? (
                <span className="font-mono-tabular text-base sm:text-lg font-bold text-[#67E8F9] tracking-wider">
                  {secretItem.word}
                </span>
              ) : (
                <span className="font-mono-tabular text-base font-bold text-slate-400 tracking-widest">
                  {'• '.repeat(Math.min(secretItem.word.length, 10))} ({secretItem.word.length} chars)
                </span>
              )}
              <button
                type="button"
                onClick={() => setHostPeek(!hostPeek)}
                title={hostPeek ? 'Hide secret word' : 'Host peek secret word'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
              >
                {hostPeek ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{hostPeek ? 'Hide' : 'Peek'}</span>
              </button>
            </div>

            {/* Countdown Controls */}
            <div className="flex items-center gap-2">
              <span
                className={`font-mono-tabular text-lg font-extrabold px-2.5 py-0.5 rounded-lg ${
                  timeLeft <= 10 && timerRunning
                    ? 'bg-red-500/20 text-red-400 animate-pulse'
                    : 'bg-white/5 text-white'
                }`}
              >
                {timeLeft}s
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning(!timerRunning)}
                aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimeLeft(duration);
                }}
                aria-label="Reset timer"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <select
                value={duration}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDuration(val);
                  setTimeLeft(val);
                  setTimerRunning(false);
                }}
                aria-label="Timer duration"
                className="bg-[#14192E] border border-white/10 rounded-lg px-2 py-1 text-xs text-slate-200 cursor-pointer"
              >
                <option value={60}>60s</option>
                <option value={90}>90s</option>
                <option value={120}>120s</option>
              </select>
            </div>
          </div>

          {/* Drawing Canvas with Corner Watermark */}
          <div className="relative rounded-2xl overflow-hidden border-2 border-white/15 bg-white shadow-2xl">
            <canvas
              ref={canvasRef}
              width={960}
              height={560}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-[330px] sm:h-[400px] touch-none cursor-crosshair block"
            />
            <div className="absolute top-3 right-3">
              <CornerWatermark />
            </div>
          </div>

          {/* Brush Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#090B14]/85 border border-white/10">
            {/* Colors */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    setIsEraser(false);
                  }}
                  aria-label={`Select color ${c}`}
                  className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                    !isEraser && color === c
                      ? 'border-white scale-115 shadow-lg'
                      : 'border-white/25 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            {/* Brush Sizes + Tools */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-[#14192E] rounded-lg p-1 border border-white/10">
                {BRUSH_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBrushSize(sz)}
                    aria-label={`Brush size ${sz}`}
                    className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${
                      brushSize === sz ? 'bg-[#06B6D4] text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    <span
                      className="rounded-full bg-current block"
                      style={{
                        width: Math.min(16, Math.max(4, sz * 0.55)),
                        height: Math.min(16, Math.max(4, sz * 0.55)),
                      }}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsEraser(false)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  !isEraser
                    ? 'bg-[#06B6D4]/20 border-[#06B6D4] text-[#67E8F9]'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>Draw</span>
              </button>

              <button
                type="button"
                onClick={() => setIsEraser(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  isEraser
                    ? 'bg-[#FF0033]/20 border-[#FF0033] text-red-300'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Eraser</span>
              </button>

              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>

              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs text-red-300 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>

        {/* Viewer Points Leaderboard */}
        <ViewerLeaderboard onCelebrateWinner={celebrateChatWinner} />
      </div>

      <WinnerModal
        winner={celebration?.winner ?? null}
        gameLabel={celebration?.label ?? 'Gartic on Stream'}
        subtitle={celebration?.subtitle}
        spokenMessage={celebration?.spokenMessage}
        onClose={() => setCelebration(null)}
      />
    </div>
  );
};

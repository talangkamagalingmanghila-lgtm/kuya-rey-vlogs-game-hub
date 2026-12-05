import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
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
import { GarticSavedState, WordCategory } from '../types';
import { STORAGE_KEYS, useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { CornerWatermark } from '../components/CornerWatermark';
import { ViewerLeaderboard } from '../components/ViewerLeaderboard';
import { WinnerModal } from '../components/WinnerModal';

const BRUSH_COLORS = [
  '#0F172A',
  '#E11D48',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#2563EB',
  '#7C3AED',
  '#EC4899',
  '#78350F',
  '#94A3B8',
];

const BRUSH_SIZES = [4, 8, 16, 28];
const CATEGORIES: WordCategory[] = ['All', 'Pagkain', 'Hayop', 'Bagay', 'Artista', 'Lugar'];

const LOGICAL_WIDTH = 1120;
const LOGICAL_HEIGHT = 640;

function readSavedGarticState(): GarticSavedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GARTIC_BOARD);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GarticSavedState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      dataUrl: typeof parsed.dataUrl === 'string' ? parsed.dataUrl : '',
      category:
        typeof parsed.category === 'string' && CATEGORIES.includes(parsed.category as WordCategory)
          ? (parsed.category as WordCategory)
          : 'All',
      wordIndex:
        typeof parsed.wordIndex === 'number' &&
        parsed.wordIndex >= 0 &&
        parsed.wordIndex < PINOY_WORD_BANK.length
          ? parsed.wordIndex
          : 0,
      answerRevealed: Boolean(parsed.answerRevealed),
      duration: typeof parsed.duration === 'number' ? parsed.duration : 90,
    };
  } catch {
    return null;
  }
}

export const GarticGame: React.FC = () => {
  const { gameStartSignal, awardViewerPoints, fullBoardMode, resetNonce } = useHub();

  const initialSavedRef = useRef<GarticSavedState | null>(readSavedGarticState());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const lastHandledNonceRef = useRef<number>(0);
  const lastResetNonceRef = useRef<number>(resetNonce);
  const saveTimerRef = useRef<number | null>(null);
  const dprRef = useRef<number>(1);

  const [color, setColor] = useState('#0F172A');
  const [brushSize, setBrushSize] = useState(8);
  const [isEraser, setIsEraser] = useState(false);
  const [toolbarOpen, setToolbarOpen] = useState(true);

  const [category, setCategory] = useState<WordCategory>(
    () => initialSavedRef.current?.category || 'All'
  );
  const [secretItem, setSecretItem] = useState<WordItem>(
    () => PINOY_WORD_BANK[initialSavedRef.current?.wordIndex ?? 0] || PINOY_WORD_BANK[0]
  );
  const [hostPeek, setHostPeek] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(
    () => initialSavedRef.current?.answerRevealed ?? false
  );
  const [chatWinnerInput, setChatWinnerInput] = useState('');
  const [celebration, setCelebration] = useState<{
    winner: string;
    label: string;
    subtitle?: string;
    spokenMessage?: string;
  } | null>(null);

  const [duration, setDuration] = useState(() => initialSavedRef.current?.duration ?? 90);
  const [timeLeft, setTimeLeft] = useState(() => initialSavedRef.current?.duration ?? 90);
  const [timerRunning, setTimerRunning] = useState(false);

  const latestMetaRef = useRef({ category, secretItem, answerRevealed, duration });
  useEffect(() => {
    latestMetaRef.current = { category, secretItem, answerRevealed, duration };
  }, [category, secretItem, answerRevealed, duration]);

  const flushBoardSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const { category: cat, secretItem: item, answerRevealed: revealed, duration: dur } =
        latestMetaRef.current;
      const wordIndex = Math.max(
        0,
        PINOY_WORD_BANK.findIndex((w) => w.word === item.word)
      );
      const payload: GarticSavedState = {
        dataUrl: canvas.toDataURL('image/png'),
        category: cat,
        wordIndex,
        answerRevealed: revealed,
        duration: dur,
      };
      localStorage.setItem(STORAGE_KEYS.GARTIC_BOARD, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, []);

  const scheduleBoardSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      flushBoardSave();
      saveTimerRef.current = null;
    }, 350);
  }, [flushBoardSave]);

  // Initialize High-DPI crisp white canvas & restore persisted artwork
  const paintWhiteBackground = useCallback((canvas: HTMLCanvasElement) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dprRef.current = dpr;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    return ctx;
  }, []);

  const clearCanvas = useCallback(
    (playSound = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      paintWhiteBackground(canvas);
      historyRef.current = [];
      if (playSound) audioEngine.playBrushPop(0.82);
      scheduleBoardSave();
    },
    [paintWhiteBackground, scheduleBoardSave]
  );

  // Mount: setup High-DPI canvas and restore saved drawing if present
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = paintWhiteBackground(canvas);
    const saved = initialSavedRef.current;
    if (ctx && saved?.dataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        ctx.drawImage(img, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      };
      img.src = saved.dataUrl;
    }

    const handleBeforeUnload = () => {
      flushBoardSave();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      flushBoardSave();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [paintWhiteBackground, flushBoardSave]);

  // Wipe canvas & state when global "Clear All / Reset Data" is triggered
  useEffect(() => {
    if (resetNonce === lastResetNonceRef.current) return;
    lastResetNonceRef.current = resetNonce;
    setCategory('All');
    setSecretItem(PINOY_WORD_BANK[0]);
    setAnswerRevealed(false);
    setHostPeek(false);
    setDuration(90);
    setTimeLeft(90);
    setTimerRunning(false);
    const canvas = canvasRef.current;
    if (canvas) {
      paintWhiteBackground(canvas);
      historyRef.current = [];
    }
  }, [resetNonce, paintWhiteBackground]);

  // Persist word/category metadata changes automatically
  useEffect(() => {
    scheduleBoardSave();
  }, [category, secretItem, answerRevealed, duration, scheduleBoardSave]);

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
    audioEngine.playBrushPop(1.2);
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
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_WIDTH,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_HEIGHT,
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

    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (isEraser ? brushSize * 1.6 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? '#FFFFFF' : color;
    ctx.fill();

    audioEngine.playSoftBrushStroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getPointerCoords(e);
    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = isEraser ? '#FFFFFF' : color;
    ctx.lineWidth = isEraser ? brushSize * 1.6 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPosRef.current = pos;
  };

  const handlePointerUp = () => {
    if (drawingRef.current) {
      scheduleBoardSave();
    }
    drawingRef.current = false;
    lastPosRef.current = null;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prevSnapshot = historyRef.current.pop();
    if (prevSnapshot) {
      ctx.putImageData(prevSnapshot, 0, 0);
      audioEngine.playBrushPop(0.92);
      scheduleBoardSave();
    }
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

        {/* Category + Generate Word + Reveal */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as WordCategory);
              audioEngine.playBrushPop(1.05);
            }}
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
      <div
        className={`grid grid-cols-1 ${
          fullBoardMode ? 'xl:grid-cols-[1fr_270px]' : 'xl:grid-cols-[1fr_290px]'
        } gap-4 flex-1 min-h-0`}
      >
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
                onClick={() => {
                  setHostPeek(!hostPeek);
                  audioEngine.playBrushPop(1.1);
                }}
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
                onClick={() => {
                  setTimerRunning(!timerRunning);
                  audioEngine.playBrushPop(1.0);
                }}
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
                  audioEngine.playBrushPop(0.9);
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
                  audioEngine.playBrushPop(1.0);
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

          {/* Crisp High-DPI Drawing Canvas with Floating In-Canvas Drawing Toolbar */}
          <div className="relative rounded-2xl overflow-hidden border-2 border-white/15 bg-white shadow-2xl flex-1">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`w-full touch-none cursor-crosshair block ${
                fullBoardMode
                  ? 'h-[calc(100vh-230px)] min-h-[450px]'
                  : 'h-[370px] sm:h-[445px]'
              }`}
            />

            {/* Corner Brand Watermark */}
            <div className="absolute top-3 right-3 pointer-events-none">
              <CornerWatermark />
            </div>

            {/* Clean Floating Drawing Toolbar docked inside bottom-center of white canvas */}
            <div
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96%] flex flex-col items-center gap-1.5"
              style={{ willChange: 'transform' }}
            >
              {/* Collapse / Expand Pill Handle */}
              <button
                type="button"
                onClick={() => {
                  setToolbarOpen((v) => !v);
                  audioEngine.playBrushPop(toolbarOpen ? 0.85 : 1.15);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#090B14]/92 hover:bg-[#141A33] border border-white/20 text-[10px] font-bold text-slate-200 shadow-md transition-colors cursor-pointer"
                title={toolbarOpen ? 'Minimize drawing toolbar' : 'Expand drawing toolbar'}
              >
                {toolbarOpen ? (
                  <>
                    <ChevronDown className="w-3 h-3 text-[#06B6D4]" />
                    <span>Hide Tools</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3 h-3 text-[#F5B800]" />
                    <span>Drawing Tools</span>
                  </>
                )}
              </button>

              {toolbarOpen && (
                <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#090B14]/94 border border-white/20 shadow-[0_10px_32px_rgba(2,6,23,0.55)]">
                  {/* Color Swatches */}
                  <div className="flex items-center gap-1.5">
                    {BRUSH_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setColor(c);
                          setIsEraser(false);
                          audioEngine.playBrushPop(1.08);
                        }}
                        aria-label={`Select color ${c}`}
                        className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-transform cursor-pointer ${
                          !isEraser && color === c
                            ? 'border-white scale-115 shadow-md ring-2 ring-[#06B6D4]/70'
                            : 'border-white/30 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>

                  <span className="hidden sm:block w-px h-5 bg-white/15" />

                  {/* Brush Sizes */}
                  <div className="flex items-center gap-1 bg-[#14192E] rounded-lg p-0.5 border border-white/10">
                    {BRUSH_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setBrushSize(sz);
                          audioEngine.playBrushPop(0.9 + sz / 80);
                        }}
                        aria-label={`Brush size ${sz}`}
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                          brushSize === sz ? 'bg-[#06B6D4] text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current block"
                          style={{
                            width: Math.min(15, Math.max(4, sz * 0.52)),
                            height: Math.min(15, Math.max(4, sz * 0.52)),
                          }}
                        />
                      </button>
                    ))}
                  </div>

                  {/* Draw / Eraser / Undo / Clear */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEraser(false);
                        audioEngine.playBrushPop(1.1);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        !isEraser
                          ? 'bg-[#06B6D4]/25 border-[#06B6D4] text-[#67E8F9]'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Paintbrush className="w-3.5 h-3.5" />
                      <span>Draw</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsEraser(true);
                        audioEngine.playBrushPop(0.88);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        isEraser
                          ? 'bg-[#FF0033]/25 border-[#FF0033] text-red-200'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Eraser</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleUndo}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-slate-100 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => clearCanvas(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-500/40 text-[11px] text-red-200 font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Viewer Points Leaderboard */}
        <ViewerLeaderboard onCelebrateWinner={celebrateChatWinner} />
      </div>

      <WinnerModal
        winner={celebration?.winner ?? null}
        gameId="gartic"
        gameLabel={celebration?.label ?? 'Gartic on Stream'}
        fanfareStyle="dingdong"
        subtitle={celebration?.subtitle}
        spokenMessage={celebration?.spokenMessage}
        onClose={() => setCelebration(null)}
      />
    </div>
  );
};

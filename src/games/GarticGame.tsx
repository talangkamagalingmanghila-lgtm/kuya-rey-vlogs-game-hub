import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  ListPlus,
  Minus,
  PaintBucket,
  Paintbrush,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Stamp,
  Trash2,
  Triangle,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import { PINOY_WORD_BANK, WordItem } from '../data/wordBank';
import { GarticCustomWordItem, GarticSavedState, WordCategory } from '../types';
import { STORAGE_KEYS, useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { CornerWatermark } from '../components/CornerWatermark';
import { ViewerLeaderboard } from '../components/ViewerLeaderboard';
import { WinnerModal } from '../components/WinnerModal';

type DrawingTool =
  | 'draw'
  | 'eraser'
  | 'fill'
  | 'circle'
  | 'rect'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'stamp';

const BRUSH_COLORS = [
  '#0F172A',
  '#E11D48',
  '#EA580C',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#2563EB',
  '#7C3AED',
  '#EC4899',
  '#78350F',
  '#94A3B8',
];

const BRUSH_PRESETS: { label: string; size: number }[] = [
  { label: 'Thin', size: 4 },
  { label: 'Medium', size: 10 },
  { label: 'Thick', size: 18 },
  { label: 'Marker', size: 30 },
];

const QUICK_STAMPS: { id: string; emoji: string; label: string }[] = [
  { id: 'sun', emoji: '☀️', label: 'Sun' },
  { id: 'house', emoji: '🏠', label: 'House' },
  { id: 'tree', emoji: '🌳', label: 'Tree' },
  { id: 'smile', emoji: '😊', label: 'Smiley' },
  { id: 'star', emoji: '⭐', label: 'Star' },
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'arrow', emoji: '➡️', label: 'Arrow' },
  { id: 'question', emoji: '❓', label: 'Question' },
];

const CATEGORIES: WordCategory[] = ['All', 'Pagkain', 'Hayop', 'Bagay', 'Artista', 'Lugar'];

const LOGICAL_WIDTH = 1120;
const LOGICAL_HEIGHT = 640;

interface ActiveWordState {
  word: string;
  category: string;
  hint: string;
  isCustom: boolean;
}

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
      customWord:
        parsed.customWord && typeof parsed.customWord.word === 'string'
          ? {
              word: parsed.customWord.word,
              category:
                typeof parsed.customWord.category === 'string'
                  ? parsed.customWord.category
                  : 'Custom',
              hint: typeof parsed.customWord.hint === 'string' ? parsed.customWord.hint : '',
            }
          : null,
    };
  } catch {
    return null;
  }
}

function readSavedCustomQueue(): GarticCustomWordItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GARTIC_CUSTOM_WORDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GarticCustomWordItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.word === 'string' &&
        item.word.trim().length > 0
    );
  } catch {
    return [];
  }
}

function writeSavedCustomQueue(queue: GarticCustomWordItem[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.GARTIC_CUSTOM_WORDS, JSON.stringify(queue));
  } catch {
    // ignore storage errors
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [15, 23, 42];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  backingWidth: number,
  backingHeight: number,
  startX: number,
  startY: number,
  fillHex: string
): boolean {
  if (startX < 0 || startX >= backingWidth || startY < 0 || startY >= backingHeight) {
    return false;
  }

  const imageData = ctx.getImageData(0, 0, backingWidth, backingHeight);
  const data = imageData.data;
  const [fillR, fillG, fillB] = hexToRgb(fillHex);

  const startOffset = (startY * backingWidth + startX) * 4;
  const targetR = data[startOffset];
  const targetG = data[startOffset + 1];
  const targetB = data[startOffset + 2];
  const targetA = data[startOffset + 3];

  if (
    Math.abs(targetR - fillR) <= 4 &&
    Math.abs(targetG - fillG) <= 4 &&
    Math.abs(targetB - fillB) <= 4 &&
    targetA >= 250
  ) {
    return false;
  }

  const tolerance = 38;
  const visited = new Uint8Array(backingWidth * backingHeight);

  const matchesTarget = (pixelIdx: number): boolean => {
    const offset = pixelIdx * 4;
    return (
      Math.abs(data[offset] - targetR) <= tolerance &&
      Math.abs(data[offset + 1] - targetG) <= tolerance &&
      Math.abs(data[offset + 2] - targetB) <= tolerance &&
      Math.abs(data[offset + 3] - targetA) <= tolerance
    );
  };

  const colorPixel = (pixelIdx: number) => {
    const offset = pixelIdx * 4;
    data[offset] = fillR;
    data[offset + 1] = fillG;
    data[offset + 2] = fillB;
    data[offset + 3] = 255;
  };

  const stack: number[] = [startX, startY];

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;

    let lx = x;
    while (lx >= 0) {
      const idx = y * backingWidth + lx;
      if (visited[idx] || !matchesTarget(idx)) break;
      lx--;
    }
    lx++;

    let rx = x;
    while (rx < backingWidth) {
      const idx = y * backingWidth + rx;
      if (visited[idx] || !matchesTarget(idx)) break;
      rx++;
    }
    rx--;

    let spanAbove = false;
    let spanBelow = false;

    for (let cx = lx; cx <= rx; cx++) {
      const idx = y * backingWidth + cx;
      visited[idx] = 1;
      colorPixel(idx);

      if (y > 0) {
        const upIdx = (y - 1) * backingWidth + cx;
        const upMatch = !visited[upIdx] && matchesTarget(upIdx);
        if (!spanAbove && upMatch) {
          stack.push(cx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < backingHeight - 1) {
        const downIdx = (y + 1) * backingWidth + cx;
        const downMatch = !visited[downIdx] && matchesTarget(downIdx);
        if (!spanBelow && downMatch) {
          stack.push(cx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return true;
}

function drawShapeOnCtx(
  ctx: CanvasRenderingContext2D,
  tool: DrawingTool,
  start: { x: number; y: number },
  end: { x: number; y: number },
  strokeColor: string,
  strokeWidth: number
) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = Math.max(3, strokeWidth * 0.85);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const minX = Math.min(start.x, end.x);
  const minY = Math.min(start.y, end.y);
  const maxX = Math.max(start.x, end.x);
  const maxY = Math.max(start.y, end.y);
  const w = maxX - minX;
  const h = maxY - minY;

  if (tool === 'rect') {
    ctx.beginPath();
    ctx.strokeRect(minX, minY, w, h);
  } else if (tool === 'circle') {
    ctx.beginPath();
    ctx.ellipse(minX + w / 2, minY + h / 2, Math.max(2, w / 2), Math.max(2, h / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tool === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(minX + w / 2, minY);
    ctx.lineTo(maxX, maxY);
    ctx.lineTo(minX, maxY);
    ctx.closePath();
    ctx.stroke();
  } else if (tool === 'line') {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (tool === 'arrow') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const angle = Math.atan2(dy, dx);
    const len = Math.hypot(dx, dy);
    const headLen = Math.min(Math.max(16, strokeWidth * 2.4), Math.max(18, len * 0.45));

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    if (len >= 6) {
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - headLen * Math.cos(angle - Math.PI / 6),
        end.y - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(
        end.x - headLen * Math.cos(angle + Math.PI / 6),
        end.y - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function maskSecretToBlanks(word: string): string {
  return word
    .trim()
    .split(/\s+/)
    .map((part) =>
      part
        .split('')
        .map((ch) => (ch === '-' ? '-' : '_'))
        .join(' ')
    )
    .join('   ');
}

function countGuessableLetters(word: string): number {
  return word.replace(/[^A-Z0-9]/gi, '').length;
}

export const GarticGame: React.FC = () => {
  const { gameStartSignal, awardViewerPoints, fullBoardMode, resetNonce } = useHub();

  const initialSavedRef = useRef<GarticSavedState | null>(readSavedGarticState());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragPreviewSnapshotRef = useRef<ImageData | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const lastHandledNonceRef = useRef<number>(0);
  const lastResetNonceRef = useRef<number>(resetNonce);
  const saveTimerRef = useRef<number | null>(null);
  const dprRef = useRef<number>(1);

  const [color, setColor] = useState('#0F172A');
  const [brushSize, setBrushSize] = useState(10);
  const [activeTool, setActiveTool] = useState<DrawingTool>('draw');
  const [selectedStamp, setSelectedStamp] = useState(QUICK_STAMPS[0]);
  const [toolbarOpen, setToolbarOpen] = useState(true);

  const [category, setCategory] = useState<WordCategory>(
    () => initialSavedRef.current?.category || 'All'
  );
  const [secretItem, setSecretItem] = useState<ActiveWordState>(() => {
    const savedCustom = initialSavedRef.current?.customWord;
    if (savedCustom && savedCustom.word) {
      return {
        word: savedCustom.word,
        category: savedCustom.category || 'Custom',
        hint: savedCustom.hint || '',
        isCustom: true,
      };
    }
    const bankItem: WordItem =
      PINOY_WORD_BANK[initialSavedRef.current?.wordIndex ?? 0] || PINOY_WORD_BANK[0];
    return {
      word: bankItem.word,
      category: bankItem.category,
      hint: bankItem.hint,
      isCustom: false,
    };
  });

  // Custom Secret Word Builder & Persistent Queue
  const [customWordInput, setCustomWordInput] = useState('');
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [customQueue, setCustomQueue] = useState<GarticCustomWordItem[]>(() =>
    readSavedCustomQueue()
  );
  const [showQueueWords, setShowQueueWords] = useState(false);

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

  useEffect(() => {
    writeSavedCustomQueue(customQueue);
  }, [customQueue]);

  const flushBoardSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const { category: cat, secretItem: item, answerRevealed: revealed, duration: dur } =
        latestMetaRef.current;
      const bankIdx = item.isCustom
        ? 0
        : Math.max(
            0,
            PINOY_WORD_BANK.findIndex((w) => w.word === item.word)
          );
      const payload: GarticSavedState = {
        dataUrl: canvas.toDataURL('image/png'),
        category: cat,
        wordIndex: bankIdx,
        answerRevealed: revealed,
        duration: dur,
        customWord: item.isCustom
          ? {
              word: item.word,
              category: item.category,
              hint: item.hint,
            }
          : null,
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
      dragPreviewSnapshotRef.current = null;
      shapeStartRef.current = null;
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
    const first = PINOY_WORD_BANK[0];
    setSecretItem({
      word: first.word,
      category: first.category,
      hint: first.hint,
      isCustom: false,
    });
    setCustomQueue([]);
    setCustomWordInput('');
    setCustomCategoryInput('');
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

  const pickNextCategoryWord = useCallback(
    (avoidWord?: string): ActiveWordState => {
      const pool =
        category === 'All'
          ? PINOY_WORD_BANK
          : PINOY_WORD_BANK.filter((item) => item.category === category);
      const candidates =
        avoidWord && pool.length > 1
          ? pool.filter((item) => item.word.toUpperCase() !== avoidWord.toUpperCase())
          : pool;
      const picked =
        candidates[Math.floor(Math.random() * candidates.length)] || PINOY_WORD_BANK[0];
      return {
        word: picked.word,
        category: picked.category,
        hint: picked.hint,
        isCustom: false,
      };
    },
    [category]
  );

  const generateSecretWord = useCallback(() => {
    const next = pickNextCategoryWord(secretItem.word);
    setSecretItem(next);
    setAnswerRevealed(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(true);
    audioEngine.playBrushPop(1.2);
  }, [pickNextCategoryWord, secretItem.word, duration]);

  // Prominent NEW GAME Handler: clears canvas + resets timer + draws next word (Custom Queue first, then category bank)
  const handleNewGame = useCallback(() => {
    setCelebration(null);
    clearCanvas(false);
    setAnswerRevealed(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(false);

    if (customQueue.length > 0) {
      const [nextQueued, ...rest] = customQueue;
      setCustomQueue(rest);
      setSecretItem({
        word: nextQueued.word,
        category: nextQueued.category || 'Custom',
        hint: nextQueued.hint || '',
        isCustom: true,
      });
    } else {
      setSecretItem((prev) => pickNextCategoryWord(prev.word));
    }
    audioEngine.playBrushPop(1.12);
  }, [clearCanvas, duration, customQueue, pickNextCategoryWord]);

  const handleUseCustomWord = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedWord = customWordInput.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!cleanedWord) return;
    const cleanedCat = customCategoryInput.trim() || 'Custom';
    setSecretItem({
      word: cleanedWord,
      category: cleanedCat,
      hint: customCategoryInput.trim() ? `Clue: ${customCategoryInput.trim()}` : 'Custom host word',
      isCustom: true,
    });
    setCustomWordInput('');
    setCustomCategoryInput('');
    setAnswerRevealed(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(true);
    audioEngine.playBrushPop(1.18);
  };

  const handleAddToCustomQueue = () => {
    const cleanedWord = customWordInput.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!cleanedWord) return;
    const cleanedCat = customCategoryInput.trim() || 'Custom';
    const nextItem: GarticCustomWordItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      word: cleanedWord,
      category: cleanedCat,
      hint: customCategoryInput.trim() ? `Clue: ${customCategoryInput.trim()}` : undefined,
    };
    setCustomQueue((prev) => [...prev, nextItem]);
    setCustomWordInput('');
    setCustomCategoryInput('');
    audioEngine.playBrushPop(1.1);
  };

  const handleActivateQueuedWord = (item: GarticCustomWordItem) => {
    setCustomQueue((prev) => prev.filter((q) => q.id !== item.id));
    setSecretItem({
      word: item.word,
      category: item.category || 'Custom',
      hint: item.hint || '',
      isCustom: true,
    });
    setAnswerRevealed(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(true);
    audioEngine.playBrushPop(1.15);
  };

  const handleRemoveQueuedWord = (id: string) => {
    setCustomQueue((prev) => prev.filter((q) => q.id !== id));
    audioEngine.playBrushPop(0.85);
  };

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

  const isShapeTool = (tool: DrawingTool) =>
    tool === 'circle' ||
    tool === 'rect' ||
    tool === 'triangle' ||
    tool === 'line' ||
    tool === 'arrow';

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getPointerCoords(e);
    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // 1. Fill Bucket (Scanline Pixel Flood Fill)
    if (activeTool === 'fill') {
      const startX = Math.max(0, Math.min(canvas.width - 1, Math.floor(pos.x * dprRef.current)));
      const startY = Math.max(0, Math.min(canvas.height - 1, Math.floor(pos.y * dprRef.current)));
      historyRef.current = [...historyRef.current.slice(-24), snapshot];
      const changed = floodFillCanvas(ctx, canvas.width, canvas.height, startX, startY, color);
      if (changed) {
        audioEngine.playBrushPop(1.06);
        scheduleBoardSave();
      } else {
        historyRef.current.pop();
      }
      return;
    }

    // 2. Quick Emoji / Icon Stamp
    if (activeTool === 'stamp') {
      historyRef.current = [...historyRef.current.slice(-24), snapshot];
      ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
      const stampSize = Math.max(48, brushSize * 3.2);
      ctx.save();
      ctx.font = `${stampSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(selectedStamp.emoji, pos.x, pos.y);
      ctx.restore();
      audioEngine.playBrushPop(1.18);
      scheduleBoardSave();
      return;
    }

    // Save snapshot for Undo (max 25 steps)
    historyRef.current = [...historyRef.current.slice(-24), snapshot];
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPosRef.current = pos;

    // 3. One-Click Drag Shape Preview
    if (isShapeTool(activeTool)) {
      shapeStartRef.current = pos;
      dragPreviewSnapshotRef.current = snapshot;
      audioEngine.playSoftBrushStroke();
      return;
    }

    // 4. Freehand Draw / Eraser
    const isEraser = activeTool === 'eraser';
    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (isEraser ? brushSize * 1.6 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? '#FFFFFF' : color;
    ctx.fill();

    audioEngine.playSoftBrushStroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getPointerCoords(e);

    // Shape live preview
    if (isShapeTool(activeTool) && shapeStartRef.current && dragPreviewSnapshotRef.current) {
      ctx.putImageData(dragPreviewSnapshotRef.current, 0, 0);
      ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
      drawShapeOnCtx(ctx, activeTool, shapeStartRef.current, pos, color, brushSize);
      lastPosRef.current = pos;
      return;
    }

    if (!lastPosRef.current) return;
    const isEraser = activeTool === 'eraser';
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

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawingRef.current) {
      if (isShapeTool(activeTool) && shapeStartRef.current && dragPreviewSnapshotRef.current) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          const endPos = getPointerCoords(e);
          ctx.putImageData(dragPreviewSnapshotRef.current, 0, 0);
          ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
          drawShapeOnCtx(ctx, activeTool, shapeStartRef.current, endPos, color, brushSize);
        }
      }
      scheduleBoardSave();
    }
    drawingRef.current = false;
    lastPosRef.current = null;
    shapeStartRef.current = null;
    dragPreviewSnapshotRef.current = null;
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

  const maskedWord = maskSecretToBlanks(secretItem.word);
  const letterCount = countGuessableLetters(secretItem.word);
  const wordCount = secretItem.word.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="flex flex-col gap-3.5 h-full">
      {/* Top Header & Primary Round Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Gartic on Stream
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Type your own secret word or draw with shapes, fill bucket, and stamps!
          </p>
        </div>

        {/* Category + Generate Word + Reveal + Prominent NEW GAME */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as WordCategory);
              audioEngine.playBrushPop(1.05);
            }}
            aria-label="Word Category"
            className="min-h-[40px] rounded-xl bg-[#090B14] border border-white/15 px-3 py-2 text-xs font-semibold text-slate-100 focus:border-[#06B6D4] focus:outline-none cursor-pointer"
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
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 text-xs font-bold transition-colors cursor-pointer"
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
            className="min-h-[40px] rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 w-40"
          />

          <button
            type="button"
            onClick={revealAnswer}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#EA580C] hover:brightness-110 text-slate-950 text-xs font-extrabold transition-all cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{chatWinnerInput.trim() ? 'Reveal & Celebrate' : 'Reveal Answer'}</span>
          </button>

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

      {/* Main Split: Drawing Stage + Leaderboard */}
      <div
        className={`grid grid-cols-1 ${
          fullBoardMode ? 'xl:grid-cols-[1fr_270px]' : 'xl:grid-cols-[1fr_290px]'
        } gap-4 flex-1 min-h-0`}
      >
        {/* Drawing Column */}
        <div className="flex flex-col gap-2.5 min-w-0">
          {/* Custom Pahuhulaan / Type Your Own Secret Word Box */}
          <form
            onSubmit={handleUseCustomWord}
            className="flex flex-col gap-2 px-3.5 py-2.5 rounded-xl bg-[#0D1326]/95 border border-[#06B6D4]/30"
          >
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="gartic-custom-word-input"
                className="text-[11px] font-extrabold text-[#67E8F9] uppercase tracking-wider whitespace-nowrap"
              >
                Custom Pahuhulaan / Type Your Own Secret Word:
              </label>

              <input
                id="gartic-custom-word-input"
                type="text"
                value={customWordInput}
                onChange={(e) => setCustomWordInput(e.target.value)}
                placeholder="Type secret word (e.g. Halo-Halo, Electric Fan)..."
                maxLength={40}
                className="flex-1 min-w-[200px] min-h-[38px] rounded-lg bg-[#070A14] border border-white/15 focus:border-[#06B6D4] focus:outline-none px-3 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-500"
              />

              <input
                type="text"
                value={customCategoryInput}
                onChange={(e) => setCustomCategoryInput(e.target.value)}
                placeholder="Category / Clue (optional)"
                maxLength={24}
                className="w-40 min-h-[38px] rounded-lg bg-[#070A14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />

              <button
                type="submit"
                disabled={!customWordInput.trim()}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#06B6D4] hover:bg-[#22D3EE] disabled:opacity-40 text-slate-950 text-xs font-black transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Use This Word</span>
              </button>

              <button
                type="button"
                disabled={!customWordInput.trim()}
                onClick={handleAddToCustomQueue}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2342] hover:bg-[#243058] disabled:opacity-40 border border-[#F5B800]/40 text-[#FDE047] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Queue</span>
              </button>
            </div>

            {customQueue.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/10">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5B800]">
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>Custom Queue ({customQueue.length}):</span>
                </span>

                <button
                  type="button"
                  onClick={() => setShowQueueWords((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  {showQueueWords ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showQueueWords ? 'Hide Words' : 'Host View'}</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {customQueue.map((item, idx) => (
                    <div
                      key={item.id}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg bg-[#141B36] border border-white/15 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleActivateQueuedWord(item)}
                        title="Use this word now"
                        className="font-bold text-slate-100 hover:text-[#67E8F9] cursor-pointer"
                      >
                        #{idx + 1}{' '}
                        {showQueueWords
                          ? item.word
                          : `${countGuessableLetters(item.word)} letters`}{' '}
                        <span className="text-slate-400 font-normal">({item.category})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveQueuedWord(item.id)}
                        aria-label="Remove queued word"
                        className="p-0.5 rounded hover:bg-red-500/30 text-slate-400 hover:text-red-200 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Secret Word (_ _ _ _ Blanks) & Timer Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#090B14]/85 border border-white/10">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="text-xs font-bold text-[#F5B800] uppercase tracking-wide">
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
                <span className="font-mono-tabular text-base sm:text-lg font-black text-white tracking-[0.18em]">
                  {maskedWord}{' '}
                  <span className="text-xs font-semibold text-slate-400 tracking-normal">
                    ({wordCount > 1 ? `${wordCount} words, ` : ''}
                    {letterCount} letters)
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setHostPeek(!hostPeek);
                  audioEngine.playBrushPop(1.1);
                }}
                title={hostPeek ? 'Hide secret word' : 'Host peek secret word'}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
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
                className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer"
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
                className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300 cursor-pointer"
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
                className="bg-[#14192E] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 cursor-pointer"
              >
                <option value={60}>60s</option>
                <option value={90}>90s</option>
                <option value={120}>120s</option>
              </select>
            </div>
          </div>

          {/* Crisp High-DPI Drawing Canvas (Unobstructed Pure White Board) */}
          <div className="relative rounded-2xl overflow-hidden border-2 border-white/15 bg-white shadow-2xl flex-1">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full touch-none block ${
                activeTool === 'fill' || activeTool === 'stamp' ? 'cursor-pointer' : 'cursor-crosshair'
              } ${fullBoardMode ? 'h-[calc(100vh-340px)] min-h-[360px]' : 'h-[340px] sm:h-[400px]'}`}
            />

            {/* Corner Brand Watermark */}
            <div className="absolute top-3 right-3 pointer-events-none">
              <CornerWatermark />
            </div>

            {/* Active Beginner Tool Tip Pill inside bottom-left */}
            <div className="absolute bottom-2.5 left-3 pointer-events-none px-2.5 py-1 rounded-lg bg-[#090B14]/75 text-[11px] font-bold text-white">
              {activeTool === 'draw' && 'Freehand Draw'}
              {activeTool === 'eraser' && 'Eraser'}
              {activeTool === 'fill' && 'Fill Bucket — Click inside any area'}
              {activeTool === 'circle' && 'Circle — Click and drag to draw'}
              {activeTool === 'rect' && 'Square — Click and drag to draw'}
              {activeTool === 'triangle' && 'Triangle — Click and drag to draw'}
              {activeTool === 'line' && 'Straight Line — Click and drag to draw'}
              {activeTool === 'arrow' && 'Arrow — Click and drag to point'}
              {activeTool === 'stamp' && `Stamp (${selectedStamp.emoji} ${selectedStamp.label}) — Click on canvas`}
            </div>
          </div>

          {/* Beginner-Friendly Drawing Toolbar Docked Below Canvas */}
          <div className="rounded-2xl bg-[#090B14]/95 border border-white/15 px-3 py-2.5 shadow-xl space-y-2">
            {/* Toolbar Toggle Header + Big Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setToolbarOpen((v) => !v);
                  audioEngine.playBrushPop(toolbarOpen ? 0.85 : 1.15);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#141A33] hover:bg-[#1C2447] border border-white/15 text-xs font-bold text-slate-100 cursor-pointer"
              >
                {toolbarOpen ? (
                  <>
                    <ChevronDown className="w-4 h-4 text-[#06B6D4]" />
                    <span>Hide Easy Tools</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-4 h-4 text-[#F5B800]" />
                    <span>Show Easy Drawing Tools (Shapes, Fill, Stamps)</span>
                  </>
                )}
              </button>

              {/* Always-Accessible Large Clear Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B223C] hover:bg-[#263054] border border-white/20 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  <Undo2 className="w-4 h-4 text-[#06B6D4]" />
                  <span>Undo</span>
                </button>

                <button
                  type="button"
                  onClick={() => clearCanvas(true)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-500/45 text-xs sm:text-sm font-bold text-red-100 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-red-300" />
                  <span>Clear Canvas</span>
                </button>

                <button
                  type="button"
                  onClick={handleNewGame}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_16px_rgba(16,185,129,0.4)] transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                  <span>NEW GAME</span>
                </button>
              </div>
            </div>

            {toolbarOpen && (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                {/* Row 1: Big Color Swatches + Labeled Brush Sizes */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BRUSH_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setColor(c);
                          if (activeTool === 'eraser' || activeTool === 'stamp') {
                            setActiveTool('draw');
                          }
                          audioEngine.playBrushPop(1.08);
                        }}
                        aria-label={`Select color ${c}`}
                        className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                          activeTool !== 'eraser' && color === c
                            ? 'border-white scale-110 ring-2 ring-[#06B6D4]'
                            : 'border-white/30 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>

                  {/* Labeled Brush Sizes: Thin, Medium, Thick, Marker */}
                  <div className="flex flex-wrap items-center gap-1 bg-[#14192E] rounded-xl p-1 border border-white/10">
                    {BRUSH_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setBrushSize(preset.size);
                          audioEngine.playBrushPop(0.9 + preset.size / 80);
                        }}
                        className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          brushSize === preset.size
                            ? 'bg-[#06B6D4] text-slate-950'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current block shrink-0"
                          style={{
                            width: Math.min(14, Math.max(4, preset.size * 0.48)),
                            height: Math.min(14, Math.max(4, preset.size * 0.48)),
                          }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 2: Draw, Eraser, Fill Bucket & One-Click Shape Tools */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('draw');
                      audioEngine.playBrushPop(1.08);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'draw'
                        ? 'bg-[#06B6D4] border-[#67E8F9] text-slate-950'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Paintbrush className="w-4 h-4" />
                    <span>Draw</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('eraser');
                      audioEngine.playBrushPop(0.88);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'eraser'
                        ? 'bg-[#FF0033] border-[#FB7185] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Eraser className="w-4 h-4" />
                    <span>Eraser</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('fill');
                      audioEngine.playBrushPop(1.12);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'fill'
                        ? 'bg-[#F5B800] border-[#FEF08A] text-slate-950'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <PaintBucket className="w-4 h-4" />
                    <span>Fill Bucket</span>
                  </button>

                  <span className="hidden sm:block w-px h-6 bg-white/15 mx-0.5" />

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('circle');
                      audioEngine.playBrushPop(1.05);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'circle'
                        ? 'bg-[#8B5CF6] border-[#C4B5FD] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Circle className="w-4 h-4" />
                    <span>Circle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('rect');
                      audioEngine.playBrushPop(1.05);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'rect'
                        ? 'bg-[#8B5CF6] border-[#C4B5FD] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Square className="w-4 h-4" />
                    <span>Square</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('triangle');
                      audioEngine.playBrushPop(1.05);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'triangle'
                        ? 'bg-[#8B5CF6] border-[#C4B5FD] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Triangle className="w-4 h-4" />
                    <span>Triangle</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('line');
                      audioEngine.playBrushPop(1.05);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'line'
                        ? 'bg-[#8B5CF6] border-[#C4B5FD] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <Minus className="w-4 h-4" />
                    <span>Line</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('arrow');
                      audioEngine.playBrushPop(1.05);
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      activeTool === 'arrow'
                        ? 'bg-[#8B5CF6] border-[#C4B5FD] text-white'
                        : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>Arrow</span>
                  </button>
                </div>

                {/* Row 3: Quick Emoji / Icon Stamps */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5B800] mr-1">
                    <Stamp className="w-3.5 h-3.5" />
                    <span>Quick Stamps:</span>
                  </span>

                  {QUICK_STAMPS.map((st) => {
                    const isSelected =
                      activeTool === 'stamp' && selectedStamp.id === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSelectedStamp(st);
                          setActiveTool('stamp');
                          audioEngine.playBrushPop(1.15);
                        }}
                        className={`min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#F5B800] border-[#FEF08A] text-slate-950'
                            : 'bg-[#14192E] border-white/15 text-slate-200 hover:bg-[#1E2544]'
                        }`}
                      >
                        <span className="text-base leading-none">{st.emoji}</span>
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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
        onNewGame={handleNewGame}
      />
    </div>
  );
};

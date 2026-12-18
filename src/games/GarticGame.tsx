import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  ImagePlus,
  ListPlus,
  Loader2,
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
  Upload,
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
        overlayImageUrl:
          typeof parsed.overlayImageUrl === 'string' ? parsed.overlayImageUrl : '',
      };
    } catch {
      return null;
    }
  }

async function compressGarticOverlayImage(file: File, maxEdge = 1120): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load uploaded image.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || 900;
    const naturalH = img.naturalHeight || 600;
    const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', 0.86);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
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
  const [timedOut, setTimedOut] = useState(false);
  const [overlayImageUrl, setOverlayImageUrl] = useState<string>(
    () => initialSavedRef.current?.overlayImageUrl || ''
  );
  const overlayImageUrlRef = useRef<string>(overlayImageUrl);
  useEffect(() => {
    overlayImageUrlRef.current = overlayImageUrl;
  }, [overlayImageUrl]);

  // Quick Upload Image to Guess Modal state
  const overlayFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [draftOverlayUrl, setDraftOverlayUrl] = useState('');
  const [draftOverlayAnswer, setDraftOverlayAnswer] = useState('');
  const [draftOverlayCategory, setDraftOverlayCategory] = useState('');
  const [draftOverlayCompressing, setDraftOverlayCompressing] = useState(false);
  const [draftOverlayError, setDraftOverlayError] = useState('');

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

  const latestMetaRef = useRef({
    category,
    secretItem,
    answerRevealed,
    duration,
    overlayImageUrl,
  });
  useEffect(() => {
    latestMetaRef.current = { category, secretItem, answerRevealed, duration, overlayImageUrl };
  }, [category, secretItem, answerRevealed, duration, overlayImageUrl]);

  useEffect(() => {
    writeSavedCustomQueue(customQueue);
  }, [customQueue]);

  const flushBoardSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const {
        category: cat,
        secretItem: item,
        answerRevealed: revealed,
        duration: dur,
        overlayImageUrl: overlay,
      } = latestMetaRef.current;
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
        overlayImageUrl: overlay || '',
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

  // Initialize High-DPI canvas (transparent when an uploaded image sits underneath, white otherwise)
  const paintCanvasBase = useCallback((canvas: HTMLCanvasElement, transparent: boolean) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dprRef.current = dpr;
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (transparent) {
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
    return ctx;
  }, []);

  const clearCanvas = useCallback(
    (playSound = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      paintCanvasBase(canvas, Boolean(overlayImageUrlRef.current));
      historyRef.current = [];
      dragPreviewSnapshotRef.current = null;
      shapeStartRef.current = null;
      if (playSound) audioEngine.playBrushPop(0.82);
      scheduleBoardSave();
    },
    [paintCanvasBase, scheduleBoardSave]
  );

  // Mount: setup High-DPI canvas and restore saved drawing/overlay if present
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const saved = initialSavedRef.current;
    const hasOverlay = Boolean(saved?.overlayImageUrl);
    const ctx = paintCanvasBase(canvas, hasOverlay);
    if (ctx && saved?.dataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        if (hasOverlay) {
          ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        }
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
  }, [paintCanvasBase, flushBoardSave]);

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
    setTimedOut(false);
    setHostPeek(false);
    overlayImageUrlRef.current = '';
    setOverlayImageUrl('');
    setUploadModalOpen(false);
    setDraftOverlayUrl('');
    setDraftOverlayAnswer('');
    setDraftOverlayCategory('');
    setDraftOverlayError('');
    setDuration(90);
    setTimeLeft(90);
    setTimerRunning(false);
    const canvas = canvasRef.current;
    if (canvas) {
      paintCanvasBase(canvas, false);
      historyRef.current = [];
    }
  }, [resetNonce, paintCanvasBase]);

  // Persist word/category/overlay metadata changes automatically
  useEffect(() => {
    scheduleBoardSave();
  }, [category, secretItem, answerRevealed, duration, overlayImageUrl, scheduleBoardSave]);

  // Countdown Timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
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

  // Automatic Reveal when Gartic Timer reaches 0s (Time's Up)
  useEffect(() => {
    if (!timerRunning || timeLeft !== 0) return;
    setTimerRunning(false);
    setTimedOut(true);
    setAnswerRevealed(true);
    audioEngine.playBuzzer();
  }, [timerRunning, timeLeft]);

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
    setTimedOut(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setTimerRunning(true);
    audioEngine.playBrushPop(1.2);
  }, [pickNextCategoryWord, secretItem.word, duration]);

  // Prominent NEW GAME Handler: clears canvas + uploaded image + resets timer + draws next word
  const handleNewGame = useCallback(() => {
    setCelebration(null);
    overlayImageUrlRef.current = '';
    setOverlayImageUrl('');
    const canvas = canvasRef.current;
    if (canvas) {
      paintCanvasBase(canvas, false);
      historyRef.current = [];
      dragPreviewSnapshotRef.current = null;
      shapeStartRef.current = null;
    }
    setAnswerRevealed(false);
    setTimedOut(false);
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
    scheduleBoardSave();
    audioEngine.playBrushPop(1.12);
  }, [paintCanvasBase, duration, customQueue, pickNextCategoryWord, scheduleBoardSave]);

  const handleOpenUploadModal = () => {
    setDraftOverlayUrl(overlayImageUrl);
    setDraftOverlayAnswer('');
    setDraftOverlayCategory('');
    setDraftOverlayError('');
    setUploadModalOpen(true);
    audioEngine.playBrushPop(1.06);
  };

  const handleOverlayFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDraftOverlayError('Please choose a valid image file (PNG, JPG, WebP).');
      return;
    }
    setDraftOverlayCompressing(true);
    setDraftOverlayError('');
    try {
      const compressed = await compressGarticOverlayImage(file, 1120);
      setDraftOverlayUrl(compressed);
    } catch {
      setDraftOverlayError('Could not load that image. Please try another file.');
    } finally {
      setDraftOverlayCompressing(false);
    }
  };

  const handleApplyOverlayImage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftOverlayUrl) {
      setDraftOverlayError('Please select an image file first.');
      return;
    }

    overlayImageUrlRef.current = draftOverlayUrl;
    setOverlayImageUrl(draftOverlayUrl);

    const canvas = canvasRef.current;
    if (canvas) {
      paintCanvasBase(canvas, true);
      historyRef.current = [];
      dragPreviewSnapshotRef.current = null;
      shapeStartRef.current = null;
    }

    const cleanedAnswer = draftOverlayAnswer.trim().replace(/\s+/g, ' ').toUpperCase();
    const cleanedCat = draftOverlayCategory.trim();
    if (cleanedAnswer) {
      setSecretItem({
        word: cleanedAnswer,
        category: cleanedCat || 'Image Clue',
        hint: cleanedCat ? `Clue: ${cleanedCat}` : 'Uploaded image puzzle',
        isCustom: true,
      });
      setAnswerRevealed(false);
      setTimedOut(false);
      setHostPeek(false);
      setTimeLeft(duration);
      setTimerRunning(true);
    } else if (cleanedCat) {
      setSecretItem((prev) => ({
        ...prev,
        category: cleanedCat,
        hint: `Clue: ${cleanedCat}`,
      }));
    }

    setUploadModalOpen(false);
    scheduleBoardSave();
    audioEngine.playBrushPop(1.16);
  };

  const handleRemoveOverlayImage = () => {
    overlayImageUrlRef.current = '';
    setOverlayImageUrl('');
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
      historyRef.current = [];
      dragPreviewSnapshotRef.current = null;
      shapeStartRef.current = null;
    }
    scheduleBoardSave();
    audioEngine.playBrushPop(0.88);
  };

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
    setTimedOut(false);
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
    setTimedOut(false);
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
      setTimedOut(false);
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
    setTimedOut(false);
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
      ctx.globalCompositeOperation = 'source-over';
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

    // 4. Freehand Draw / Eraser (destination-out when photo layer is underneath)
    const isEraser = activeTool === 'eraser';
    const hasOverlay = Boolean(overlayImageUrlRef.current);
    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = isEraser && hasOverlay ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (isEraser ? brushSize * 1.6 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? (hasOverlay ? 'rgba(0,0,0,1)' : '#FFFFFF') : color;
    ctx.fill();
    ctx.restore();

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
      ctx.globalCompositeOperation = 'source-over';
      drawShapeOnCtx(ctx, activeTool, shapeStartRef.current, pos, color, brushSize);
      lastPosRef.current = pos;
      return;
    }

    if (!lastPosRef.current) return;
    const isEraser = activeTool === 'eraser';
    const hasOverlay = Boolean(overlayImageUrlRef.current);
    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = isEraser && hasOverlay ? 'destination-out' : 'source-over';
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = isEraser ? (hasOverlay ? 'rgba(0,0,0,1)' : '#FFFFFF') : color;
    ctx.lineWidth = isEraser ? brushSize * 1.6 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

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

        {/* Category + Generate Word + Add / Upload Image + Reveal + Prominent NEW GAME */}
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
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Secret Word</span>
          </button>

          <button
            type="button"
            onClick={handleOpenUploadModal}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#161E38] hover:bg-[#1E2A4D] border border-[#06B6D4]/50 text-[#67E8F9] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Add / Upload Image</span>
          </button>

          {overlayImageUrl && (
            <button
              type="button"
              onClick={handleRemoveOverlayImage}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/45 text-red-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Remove Image</span>
            </button>
          )}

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
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#EA580C] hover:brightness-110 text-slate-950 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap"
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

          {/* Secret Word (_ _ _ _ Blanks / Time's Up Banner) & Timer Strip */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border transition-colors ${
              timedOut && answerRevealed
                ? 'bg-gradient-to-r from-[#FF0033]/25 via-[#F5B800]/15 to-[#FF0033]/25 border-[#FF0033]/65'
                : 'bg-[#090B14]/85 border-white/10'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="text-xs font-bold text-[#F5B800] uppercase tracking-wide">
                {secretItem.category}:
              </span>
              {timedOut && answerRevealed ? (
                <span className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-black text-[#FF4D6D] tracking-wide">
                  <AlarmClock className="w-4 h-4 shrink-0" />
                  <span>
                    TIME&apos;S UP! Ang Sagot ay:{' '}
                    <span className="text-[#F5B800] uppercase">{secretItem.word}</span>
                  </span>
                </span>
              ) : answerRevealed ? (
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
                  if (!timerRunning && timeLeft <= 0) {
                    setTimeLeft(duration);
                    setTimedOut(false);
                    setTimerRunning(true);
                  } else {
                    if (!timerRunning) setTimedOut(false);
                    setTimerRunning(!timerRunning);
                  }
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
                  setTimedOut(false);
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
                  setTimedOut(false);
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

          {/* Crisp High-DPI Drawing Canvas (With Optional Background Image Layer Underneath) */}
          <div className="relative rounded-2xl overflow-hidden border-2 border-white/15 bg-white shadow-2xl flex-1">
            {overlayImageUrl && (
              <img
                src={overlayImageUrl}
                alt="Uploaded guess reference"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none z-0 p-2"
              />
            )}

            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative z-10 w-full touch-none block ${
                activeTool === 'fill' || activeTool === 'stamp' ? 'cursor-pointer' : 'cursor-crosshair'
              } ${fullBoardMode ? 'h-[calc(100vh-340px)] min-h-[360px]' : 'h-[340px] sm:h-[400px]'}`}
            />

            {/* Corner Brand Watermark */}
            <div className="absolute top-3 right-3 z-20 pointer-events-none">
              <CornerWatermark />
            </div>

            {overlayImageUrl && (
              <button
                type="button"
                onClick={handleRemoveOverlayImage}
                className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#090B14]/85 hover:bg-red-600 border border-white/20 text-[11px] font-bold text-white transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Remove Image</span>
              </button>
            )}

            {/* Active Beginner Tool Tip Pill inside bottom-left */}
            <div className="absolute bottom-2.5 left-3 z-20 pointer-events-none px-2.5 py-1 rounded-lg bg-[#090B14]/75 text-[11px] font-bold text-white">
              {activeTool === 'draw' && 'Freehand Draw'}
              {activeTool === 'eraser' &&
                (overlayImageUrl ? 'Eraser — Clears strokes only' : 'Eraser')}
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

      {/* Quick Upload Image to Guess Modal */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gartic-upload-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0D1224] border border-[#06B6D4]/45 shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <ImagePlus className="w-5 h-5 text-[#06B6D4]" />
                <h3
                  id="gartic-upload-modal-title"
                  className="font-display text-base sm:text-lg font-extrabold text-white"
                >
                  Add / Upload Image to Gartic Board
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                aria-label="Close upload modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyOverlayImage} className="p-5 flex flex-col gap-4">
              <input
                ref={overlayFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                onChange={(e) => void handleOverlayFileChange(e)}
                className="hidden"
              />

              <button
                type="button"
                disabled={draftOverlayCompressing}
                onClick={() => overlayFileInputRef.current?.click()}
                className="w-full aspect-[16/9] max-h-52 rounded-xl border-2 border-dashed border-[#06B6D4]/45 hover:border-[#06B6D4] bg-[#070A14] flex flex-col items-center justify-center overflow-hidden transition-colors cursor-pointer"
              >
                {draftOverlayCompressing ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-[#67E8F9]">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span>Preparing image...</span>
                  </div>
                ) : draftOverlayUrl ? (
                  <img
                    src={draftOverlayUrl}
                    alt="Uploaded board preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 px-4 text-center">
                    <Upload className="w-7 h-7 text-[#06B6D4]" />
                    <span className="text-sm font-bold text-white">
                      Click to Choose Image from Device
                    </span>
                    <span className="text-xs text-slate-400">
                      Photo sits on a separate layer so Eraser only clears your strokes
                    </span>
                  </div>
                )}
              </button>

              {draftOverlayUrl && (
                <button
                  type="button"
                  onClick={() => overlayFileInputRef.current?.click()}
                  className="self-center text-xs font-semibold text-[#67E8F9] hover:underline cursor-pointer"
                >
                  Choose a different image
                </button>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="gartic-overlay-answer"
                    className="text-xs font-semibold text-slate-300"
                  >
                    Secret Answer / Word (Optional)
                  </label>
                  <input
                    id="gartic-overlay-answer"
                    type="text"
                    value={draftOverlayAnswer}
                    onChange={(e) => setDraftOverlayAnswer(e.target.value)}
                    placeholder="Masks into _ _ _ _ blanks..."
                    maxLength={40}
                    className="min-h-[42px] rounded-xl bg-[#070A14] border border-white/15 focus:border-[#06B6D4] focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="gartic-overlay-category"
                    className="text-xs font-semibold text-slate-300"
                  >
                    Category / Clue (Optional)
                  </label>
                  <input
                    id="gartic-overlay-category"
                    type="text"
                    value={draftOverlayCategory}
                    onChange={(e) => setDraftOverlayCategory(e.target.value)}
                    placeholder="e.g. Pagkain, Artista, Lugar..."
                    maxLength={24}
                    className="min-h-[42px] rounded-xl bg-[#070A14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-400">
                Leave Secret Answer blank to keep your current word while drawing over this photo.
              </p>

              {draftOverlayError && (
                <p className="text-xs font-semibold text-red-300">{draftOverlayError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs sm:text-sm font-bold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!draftOverlayUrl || draftOverlayCompressing}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#2563EB] hover:brightness-110 disabled:opacity-45 text-white text-xs sm:text-sm font-black cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Use Image on Board</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

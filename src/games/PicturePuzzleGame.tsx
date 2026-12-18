import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FolderPlus,
  Grid3X3,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  BUILT_IN_PUZZLE_BANK,
  BUILT_IN_PUZZLE_CATEGORIES,
  BuiltInPuzzleCategory,
} from '../data/picturePuzzleBank';
import { renderBuiltInPuzzleImage } from '../utils/picturePuzzleRenderer';
import {
  compressCustomPuzzleImage,
  CustomPuzzleCategory,
  CustomPuzzleItem,
  deleteCustomPicture,
  getAllCustomPictures,
  saveCustomPicture,
} from '../utils/customPuzzleBankDb';
import { STORAGE_KEYS, useHub } from '../context/HubContext';
import { PicturePuzzleSavedState } from '../types';
import { audioEngine } from '../utils/audioEngine';
import { CornerWatermark } from '../components/CornerWatermark';
import { ViewerLeaderboard } from '../components/ViewerLeaderboard';
import { WinnerModal } from '../components/WinnerModal';

type GridSize = 4 | 6 | 8;
type DurationOption = 60 | 90 | 120;

const GRID_OPTIONS: { size: GridSize; label: string }[] = [
  { size: 4, label: 'Easy 4x4' },
  { size: 6, label: 'Medium 6x6' },
  { size: 8, label: 'Hard 8x8' },
];

const DURATION_OPTIONS: { value: DurationOption; label: string }[] = [
  { value: 60, label: '60s (1m)' },
  { value: 90, label: '90s' },
  { value: 120, label: '120s' },
];

const VALID_GRIDS: GridSize[] = [4, 6, 8];
const VALID_DURATIONS: DurationOption[] = [60, 90, 120];

function readSavedPuzzle(): PicturePuzzleSavedState {
  const fallback: PicturePuzzleSavedState = {
    imageDataUrl: '',
    secretAnswer: '',
    categoryClue: '',
    gridSize: 6,
    duration: 60,
    revealedTiles: [],
    answerRevealed: false,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PICTURE_PUZZLE);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PicturePuzzleSavedState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const gridSize =
      parsed.gridSize && VALID_GRIDS.includes(parsed.gridSize as GridSize)
        ? (parsed.gridSize as GridSize)
        : 6;
    const maxTile = gridSize * gridSize;

    return {
      imageDataUrl: typeof parsed.imageDataUrl === 'string' ? parsed.imageDataUrl : '',
      secretAnswer: typeof parsed.secretAnswer === 'string' ? parsed.secretAnswer : '',
      categoryClue: typeof parsed.categoryClue === 'string' ? parsed.categoryClue : '',
      gridSize,
      duration:
        parsed.duration && VALID_DURATIONS.includes(parsed.duration as DurationOption)
          ? (parsed.duration as DurationOption)
          : 60,
      revealedTiles: Array.isArray(parsed.revealedTiles)
        ? parsed.revealedTiles.filter(
            (n): n is number =>
              typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < maxTile
          )
        : [],
      answerRevealed: Boolean(parsed.answerRevealed),
    };
  } catch {
    return fallback;
  }
}

async function compressImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load uploaded picture'));
      el.src = objectUrl;
    });

    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const PicturePuzzleGame: React.FC = () => {
  const { gameStartSignal, awardViewerPoints, fullBoardMode, resetNonce } = useHub();

  const initialRef = useRef<PicturePuzzleSavedState | null>(null);
  if (!initialRef.current) {
    initialRef.current = readSavedPuzzle();
  }
  const initial = initialRef.current;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customFileInputRef = useRef<HTMLInputElement | null>(null);
  const bankSectionRef = useRef<HTMLDivElement | null>(null);
  const lastHandledNonceRef = useRef<number>(0);
  const lastResetNonceRef = useRef<number>(resetNonce);
  const playedBuiltInIdsRef = useRef<Set<string>>(new Set());
  const playedCustomIdsRef = useRef<Set<string>>(new Set());
  const activeBuiltInIdRef = useRef<string | null>(null);
  const activeCustomIdRef = useRef<string | null>(null);
  const builtInReqIdRef = useRef<number>(0);

  const [imageDataUrl, setImageDataUrl] = useState<string>(initial.imageDataUrl);
  const [secretAnswer, setSecretAnswer] = useState<string>(initial.secretAnswer);
  const [categoryClue, setCategoryClue] = useState<string>(initial.categoryClue);
  const [gridSize, setGridSize] = useState<GridSize>(initial.gridSize);
  const [duration, setDuration] = useState<DurationOption>(initial.duration);
  const [revealedTiles, setRevealedTiles] = useState<number[]>(initial.revealedTiles);
  const [answerRevealed, setAnswerRevealed] = useState<boolean>(initial.answerRevealed);
  const [timedOut, setTimedOut] = useState<boolean>(false);

  const [builtInCategory, setBuiltInCategory] = useState<BuiltInPuzzleCategory>('All');
  const [loadingBuiltIn, setLoadingBuiltIn] = useState<boolean>(false);
  const [mixCustomAndBuiltIn, setMixCustomAndBuiltIn] = useState<boolean>(false);
  const [queueStatusNote, setQueueStatusNote] = useState<string>('');
  const [playedCustomCountTick, setPlayedCustomCountTick] = useState<number>(0);

  // Custom Picture Bank (IndexedDB)
  const [customPictures, setCustomPictures] = useState<CustomPuzzleItem[]>([]);
  const [bankOpen, setBankOpen] = useState<boolean>(false);
  const [bankLoading, setBankLoading] = useState<boolean>(true);
  const [bankFilter, setBankFilter] = useState<BuiltInPuzzleCategory>('All');
  const [draftImageDataUrl, setDraftImageDataUrl] = useState<string>('');
  const [draftAnswer, setDraftAnswer] = useState<string>('');
  const [draftCategory, setDraftCategory] = useState<CustomPuzzleCategory>('Artista');
  const [draftSaving, setDraftSaving] = useState<boolean>(false);
  const [draftCompressing, setDraftCompressing] = useState<boolean>(false);
  const [draftFeedback, setDraftFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [timeLeft, setTimeLeft] = useState<number>(initial.duration);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hostPeek, setHostPeek] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [chatWinnerInput, setChatWinnerInput] = useState<string>('');
  const [celebration, setCelebration] = useState<{
    winner: string;
    label: string;
    subtitle?: string;
    spokenMessage?: string;
  } | null>(null);

  const totalTiles = gridSize * gridSize;
  const revealedSet = useMemo(() => new Set(revealedTiles), [revealedTiles]);
  const allTilesRevealed = revealedTiles.length >= totalTiles;

  // Hydrate saved Custom Picture Bank from IndexedDB
  useEffect(() => {
    let active = true;
    void getAllCustomPictures()
      .then((items) => {
        if (!active) return;
        setCustomPictures(items);
      })
      .catch(() => {
        if (!active) return;
        setCustomPictures([]);
      })
      .finally(() => {
        if (active) setBankLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist active puzzle photo & round progress cleanly in isolated key
  useEffect(() => {
    try {
      const payload: PicturePuzzleSavedState = {
        imageDataUrl,
        secretAnswer,
        categoryClue,
        gridSize,
        duration,
        revealedTiles,
        answerRevealed,
      };
      localStorage.setItem(STORAGE_KEYS.PICTURE_PUZZLE, JSON.stringify(payload));
    } catch {
      // Ignore quota errors cleanly without touching other keys
    }
  }, [imageDataUrl, secretAnswer, categoryClue, gridSize, duration, revealedTiles, answerRevealed]);

  // Global Reset listener
  useEffect(() => {
    if (resetNonce === lastResetNonceRef.current) return;
    lastResetNonceRef.current = resetNonce;
    playedBuiltInIdsRef.current.clear();
    playedCustomIdsRef.current.clear();
    activeBuiltInIdRef.current = null;
    activeCustomIdRef.current = null;
    builtInReqIdRef.current += 1;
    setBuiltInCategory('All');
    setLoadingBuiltIn(false);
    setQueueStatusNote('');
    setPlayedCustomCountTick((n) => n + 1);
    setImageDataUrl('');
    setSecretAnswer('');
    setCategoryClue('');
    setGridSize(6);
    setDuration(60);
    setRevealedTiles([]);
    setAnswerRevealed(false);
    setTimedOut(false);
    setTimeLeft(60);
    setIsPlaying(false);
    setHostPeek(false);
    setChatWinnerInput('');
    setCelebration(null);
  }, [resetNonce]);

  // Countdown Timer (1-second tick)
  useEffect(() => {
    if (!isPlaying || !imageDataUrl) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        if (prev <= 11) {
          audioEngine.playTimerTick(true);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, imageDataUrl]);

  // Automatic Reveal at 0s (Time's Up): Buzzer + Flip Open All Remaining Tiles + Reveal Answer Banner
  useEffect(() => {
    if (!isPlaying || timeLeft !== 0 || !imageDataUrl) return;
    setIsPlaying(false);
    setTimedOut(true);
    setAnswerRevealed(true);
    setRevealedTiles(Array.from({ length: totalTiles }, (_, i) => i));
    audioEngine.playBuzzer();
  }, [isPlaying, timeLeft, imageDataUrl, totalTiles]);

  // Slow, Paced Random Tile Reveal (~1.7s on 6x6 @ 60s, scaled smoothly for grid/duration)
  const revealIntervalMs = useMemo(() => {
    return Math.max(850, Math.round((duration * 1000) / Math.max(1, totalTiles)));
  }, [duration, totalTiles]);

  useEffect(() => {
    if (!isPlaying || !imageDataUrl) return;
    const id = window.setInterval(() => {
      setRevealedTiles((prev) => {
        const currentSet = new Set(prev);
        const hidden: number[] = [];
        for (let i = 0; i < totalTiles; i++) {
          if (!currentSet.has(i)) hidden.push(i);
        }
        if (hidden.length === 0) {
          return prev;
        }
        const picked = hidden[Math.floor(Math.random() * hidden.length)];
        audioEngine.playTileClick();
        return [...prev, picked];
      });
    }, revealIntervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, imageDataUrl, totalTiles, revealIntervalMs]);

  const loadCustomItemOntoBoard = useCallback(
    (item: CustomPuzzleItem, note = '') => {
      activeCustomIdRef.current = item.id;
      activeBuiltInIdRef.current = null;
      playedCustomIdsRef.current.add(item.id);
      setPlayedCustomCountTick((n) => n + 1);
      setImageDataUrl(item.imageDataUrl);
      setCategoryClue(`Category: ${item.category}`);
      setSecretAnswer(item.answer);
      setRevealedTiles([]);
      setAnswerRevealed(false);
      setTimedOut(false);
      setHostPeek(false);
      setIsPlaying(false);
      setTimeLeft(duration);
      setCelebration(null);
      setUploadError('');
      setQueueStatusNote(note);
      audioEngine.playBrushPop(1.12);
    },
    [duration]
  );

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setUploadError('');
    try {
      const compressed = await compressImageFile(file);
      activeBuiltInIdRef.current = null;
      activeCustomIdRef.current = null;
      setImageDataUrl(compressed);
      setRevealedTiles([]);
      setAnswerRevealed(false);
      setTimedOut(false);
      setHostPeek(false);
      setIsPlaying(false);
      setTimeLeft(duration);
      setQueueStatusNote('');
      audioEngine.playBrushPop(1.12);
    } catch {
      setUploadError('Could not load that image. Please try another photo.');
    }
  };

  const handleNextPuzzle = useCallback(
    async (overrideCategory?: BuiltInPuzzleCategory) => {
      const targetCategory = overrideCategory ?? builtInCategory;

      const customPool =
        targetCategory === 'All'
          ? customPictures
          : customPictures.filter((item) => item.category === targetCategory);
      const unplayedCustom = customPool.filter((item) => !playedCustomIdsRef.current.has(item.id));

      const builtInPool =
        targetCategory === 'All'
          ? BUILT_IN_PUZZLE_BANK
          : BUILT_IN_PUZZLE_BANK.filter((item) => item.category === targetCategory);
      let unplayedBuiltIn = builtInPool.filter((item) => !playedBuiltInIdsRef.current.has(item.id));

      // Decide whether to draw from Custom Bank or Built-in Gallery
      let pickCustom = false;
      if (mixCustomAndBuiltIn && unplayedCustom.length > 0 && unplayedBuiltIn.length > 0) {
        const total = unplayedCustom.length + unplayedBuiltIn.length;
        pickCustom = Math.random() < unplayedCustom.length / total;
      } else if (unplayedCustom.length > 0) {
        // Default confirmed workflow: prioritize custom saved photos first in sequence
        pickCustom = true;
      }

      if (pickCustom && unplayedCustom.length > 0) {
        const nextCustom = unplayedCustom[0];
        const remainingAfter = unplayedCustom.length - 1;
        loadCustomItemOntoBoard(
          nextCustom,
          `Custom Bank (${customPool.length - remainingAfter}/${customPool.length} in ${
            targetCategory === 'All' ? 'All' : targetCategory
          })`
        );
        return;
      }

      if (builtInPool.length === 0) return;

      if (unplayedBuiltIn.length === 0) {
        for (const item of builtInPool) {
          playedBuiltInIdsRef.current.delete(item.id);
        }
        unplayedBuiltIn =
          builtInPool.length > 1
            ? builtInPool.filter((item) => item.id !== activeBuiltInIdRef.current)
            : builtInPool;
      }

      const picked = unplayedBuiltIn[Math.floor(Math.random() * unplayedBuiltIn.length)];
      const reqId = ++builtInReqIdRef.current;
      setLoadingBuiltIn(true);
      setUploadError('');

      try {
        const renderedDataUrl = await renderBuiltInPuzzleImage(picked);
        if (reqId !== builtInReqIdRef.current) return;
        if (!renderedDataUrl) {
          setUploadError('Could not prepare built-in picture. Please try again.');
          return;
        }

        activeBuiltInIdRef.current = picked.id;
        activeCustomIdRef.current = null;
        playedBuiltInIdsRef.current.add(picked.id);
        setImageDataUrl(renderedDataUrl);
        setCategoryClue(picked.clueLabel);
        setSecretAnswer(picked.name);
        setRevealedTiles([]);
        setAnswerRevealed(false);
        setTimedOut(false);
        setHostPeek(false);
        setIsPlaying(false);
        setTimeLeft(duration);
        setCelebration(null);
        setQueueStatusNote(
          customPool.length > 0
            ? 'All saved custom photos in this category played — using Built-in Gallery'
            : ''
        );
        audioEngine.playBrushPop(1.12);
      } catch {
        if (reqId === builtInReqIdRef.current) {
          setUploadError('Could not load built-in picture. Please try again.');
        }
      } finally {
        if (reqId === builtInReqIdRef.current) {
          setLoadingBuiltIn(false);
        }
      }
    },
    [builtInCategory, customPictures, duration, loadCustomItemOntoBoard, mixCustomAndBuiltIn]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleUploadFile(file);
    e.target.value = '';
  };

  const handleSelectCustomBankFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDraftFeedback({ type: 'error', text: 'Please select a valid image (PNG, JPG, WebP).' });
      return;
    }
    setDraftCompressing(true);
    setDraftFeedback(null);
    try {
      const compressed = await compressCustomPuzzleImage(file, 900);
      setDraftImageDataUrl(compressed);
    } catch {
      setDraftFeedback({ type: 'error', text: 'Could not process image. Try another photo.' });
    } finally {
      setDraftCompressing(false);
    }
  };

  const handleSaveCustomToBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftImageDataUrl) {
      setDraftFeedback({ type: 'error', text: 'Please choose a photo file first.' });
      return;
    }
    const cleanAnswer = draftAnswer.trim();
    if (!cleanAnswer) {
      setDraftFeedback({ type: 'error', text: 'Answer / Pangalan is required.' });
      return;
    }

    setDraftSaving(true);
    setDraftFeedback(null);
    try {
      const saved = await saveCustomPicture({
        answer: cleanAnswer,
        category: draftCategory,
        imageDataUrl: draftImageDataUrl,
      });
      setCustomPictures((prev) => [...prev, saved]);
      setDraftImageDataUrl('');
      setDraftAnswer('');
      setDraftFeedback({
        type: 'success',
        text: `Saved "${saved.answer}" to ${saved.category} list!`,
      });
      audioEngine.playConfirmChime();
    } catch {
      setDraftFeedback({
        type: 'error',
        text: 'Could not save to browser storage. Please try again.',
      });
    } finally {
      setDraftSaving(false);
    }
  };

  const handleDeleteCustomFromBank = async (id: string) => {
    try {
      await deleteCustomPicture(id);
      setCustomPictures((prev) => prev.filter((item) => item.id !== id));
      playedCustomIdsRef.current.delete(id);
      setPlayedCustomCountTick((n) => n + 1);
      audioEngine.playBrushPop(0.88);
    } catch {
      setDraftFeedback({ type: 'error', text: 'Failed to delete saved photo.' });
    }
  };

  const handleResetCustomQueue = () => {
    playedCustomIdsRef.current.clear();
    setPlayedCustomCountTick((n) => n + 1);
    setQueueStatusNote('Custom queue order reset from #1');
    audioEngine.playBrushPop(1.08);
  };

  const handleStartPuzzle = useCallback(() => {
    if (!imageDataUrl) return;
    if (isPlaying) {
      setIsPlaying(false);
      audioEngine.playBrushPop(0.92);
      return;
    }
    if (revealedTiles.length >= totalTiles) {
      setRevealedTiles([]);
      setAnswerRevealed(false);
    }
    if (timeLeft <= 0) {
      setTimeLeft(duration);
    }
    setTimedOut(false);
    setIsPlaying(true);
    audioEngine.playBrushPop(1.15);
  }, [imageDataUrl, isPlaying, revealedTiles.length, totalTiles, timeLeft, duration]);

  const handleManualRevealOneTile = useCallback(() => {
    if (!imageDataUrl) return;
    const currentSet = new Set(revealedTiles);
    const hidden: number[] = [];
    for (let i = 0; i < totalTiles; i++) {
      if (!currentSet.has(i)) hidden.push(i);
    }
    if (hidden.length === 0) return;
    const picked = hidden[Math.floor(Math.random() * hidden.length)];
    setRevealedTiles((prev) => [...prev, picked]);
    audioEngine.playTileClick();
  }, [imageDataUrl, revealedTiles, totalTiles]);

  const handleRevealSingleIndex = (tileIdx: number) => {
    if (!imageDataUrl || revealedSet.has(tileIdx)) return;
    setRevealedTiles((prev) => [...prev, tileIdx]);
    audioEngine.playTileClick();
  };

  const revealAllTilesAndFanfare = useCallback(() => {
    const allIndices = Array.from({ length: totalTiles }, (_, i) => i);
    setRevealedTiles(allIndices);
    setAnswerRevealed(true);
    setTimedOut(false);
    setIsPlaying(false);
    audioEngine.playDingDongFanfare();
  }, [totalTiles]);

  const handleRevealFullPicture = () => {
    if (!imageDataUrl) return;
    revealAllTilesAndFanfare();

    const typedWinner = chatWinnerInput.trim();
    const answerDisplay = secretAnswer.trim();
    if (typedWinner) {
      void awardViewerPoints(typedWinner, 10);
      setChatWinnerInput('');
      setCelebration({
        winner: typedWinner,
        label: 'Picture Puzzle',
        subtitle: answerDisplay
          ? `Correct Answer: ${answerDisplay}`
          : categoryClue.trim() || 'Picture Puzzle Winner!',
      });
    }
  };

  const handleOpenCelebration = () => {
    if (!imageDataUrl) return;
    revealAllTilesAndFanfare();
    const typedWinner = chatWinnerInput.trim();
    const answerDisplay = secretAnswer.trim();
    if (typedWinner) {
      void awardViewerPoints(typedWinner, 10);
      setChatWinnerInput('');
      setCelebration({
        winner: typedWinner,
        label: 'Picture Puzzle',
        subtitle: answerDisplay
          ? `Correct Answer: ${answerDisplay}`
          : categoryClue.trim() || 'Picture Puzzle Winner!',
      });
    } else if (answerDisplay) {
      setCelebration({
        winner: answerDisplay,
        label: 'Picture Puzzle Answer',
        subtitle: categoryClue.trim() || 'Picture revealed! Award points in Leaderboard.',
        spokenMessage: `Congratulations! The answer is ${answerDisplay}!`,
      });
    }
  };

  const celebrateChatWinner = useCallback(
    (winnerName: string) => {
      const cleaned = winnerName.trim();
      if (!cleaned) return;
      revealAllTilesAndFanfare();
      setCelebration({
        winner: cleaned,
        label: 'Picture Puzzle',
        subtitle: secretAnswer.trim()
          ? `Correct Answer: ${secretAnswer.trim()}`
          : categoryClue.trim() || 'Picture Puzzle Winner!',
      });
    },
    [revealAllTilesAndFanfare, secretAnswer, categoryClue]
  );

  // NEW GAME (Replay Same Photo): Keep current photo, cleanly re-cover all tiles, reset timer & reveal state
  const handleNewGame = useCallback(() => {
    setCelebration(null);
    setIsPlaying(false);
    setRevealedTiles([]);
    setAnswerRevealed(false);
    setTimedOut(false);
    setHostPeek(false);
    setTimeLeft(duration);
    audioEngine.playBrushPop(1.08);
  }, [duration]);

  const handleClearPhoto = () => {
    setIsPlaying(false);
    setImageDataUrl('');
    setRevealedTiles([]);
    setAnswerRevealed(false);
    setTimedOut(false);
    setHostPeek(false);
    setTimeLeft(duration);
    setQueueStatusNote('');
    audioEngine.playBrushPop(0.85);
  };

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'puzzle' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      handleStartPuzzle();
    }
  }, [gameStartSignal, handleStartPuzzle]);

  const categoryCounts = useMemo(() => {
    const counts: Record<BuiltInPuzzleCategory, number> = {
      All: customPictures.length,
      Hayop: 0,
      Bagay: 0,
      Lugar: 0,
      Artista: 0,
    };
    for (const item of customPictures) {
      counts[item.category] += 1;
    }
    return counts;
  }, [customPictures]);

  const filteredCustomPictures = useMemo(() => {
    if (bankFilter === 'All') return customPictures;
    return customPictures.filter((item) => item.category === bankFilter);
  }, [customPictures, bankFilter]);

  // Trigger re-evaluation of played count when queue updates
  const activeCategoryCustomTotal = categoryCounts[builtInCategory];
  const activeCategoryCustomUnplayed = useMemo(() => {
    void playedCustomCountTick;
    const pool =
      builtInCategory === 'All'
        ? customPictures
        : customPictures.filter((item) => item.category === builtInCategory);
    return pool.filter((item) => !playedCustomIdsRef.current.has(item.id)).length;
  }, [builtInCategory, customPictures, playedCustomCountTick]);

  const gridColsClass =
    gridSize === 4 ? 'grid-cols-4' : gridSize === 8 ? 'grid-cols-8' : 'grid-cols-6';

  return (
    <div className="flex flex-col gap-3.5 h-full">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={customFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/*"
        onChange={handleSelectCustomBankFile}
        className="hidden"
      />

      {/* Top Header & Host Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Picture Puzzle
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Hulaan Kung Sino — tiles flip slowly over time while chat guesses the hidden photo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Grid Difficulty Selector */}
          <div className="flex items-center gap-1 bg-[#090B14]/85 border border-white/10 rounded-xl p-1">
            <Grid3X3 className="w-3.5 h-3.5 text-[#06B6D4] ml-1.5 mr-0.5" />
            {GRID_OPTIONS.map((opt) => (
              <button
                key={opt.size}
                type="button"
                disabled={isPlaying}
                onClick={() => {
                  setGridSize(opt.size);
                  setRevealedTiles([]);
                  setAnswerRevealed(false);
                  setTimedOut(false);
                  audioEngine.playBrushPop(1.04);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                  gridSize === opt.size
                    ? 'bg-[#06B6D4] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Category Selector & NEXT PUZZLE Queue Button (Prioritizes Custom Saved Bank) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#090B14]/90 border border-[#F5B800]/35 rounded-xl p-1">
            <select
              value={builtInCategory}
              disabled={loadingBuiltIn}
              onChange={(e) => setBuiltInCategory(e.target.value as BuiltInPuzzleCategory)}
              aria-label="Puzzle Category"
              className="min-h-[34px] rounded-lg bg-[#121933] border border-white/10 focus:border-[#F5B800] focus:outline-none px-2.5 py-1 text-xs font-bold text-slate-100 cursor-pointer disabled:opacity-50"
            >
              {BUILT_IN_PUZZLE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id} className="bg-[#0B1022] text-white">
                  {cat.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={loadingBuiltIn}
              onClick={() => void handleNextPuzzle()}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 disabled:opacity-55 text-slate-950 text-xs font-black transition-all cursor-pointer whitespace-nowrap"
            >
              {loadingBuiltIn ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Loading...</span>
                </>
              ) : (
                <>
                  <Shuffle className="w-3.5 h-3.5 shrink-0" />
                  <span>{imageDataUrl ? 'NEXT PUZZLE' : 'Load Next Puzzle'}</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Single Photo Upload */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#161E38] hover:bg-[#1E2A4D] border border-[#06B6D4]/50 text-[#67E8F9] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>{imageDataUrl ? 'Quick Upload' : 'Upload Picture'}</span>
          </button>

          {/* START / PAUSE PUZZLE */}
          <button
            type="button"
            disabled={!imageDataUrl}
            onClick={handleStartPuzzle}
            className={`min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl disabled:opacity-40 text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
              isPlaying
                ? 'bg-[#06B6D4] text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.45)]'
                : 'bg-gradient-to-r from-[#FF0033] to-[#D90429] hover:brightness-110 text-white shadow-[0_0_24px_rgba(255,0,51,0.45)]'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 shrink-0" />
                <span>PAUSE PUZZLE</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>START PUZZLE</span>
              </>
            )}
          </button>

          {/* Prominent NEW GAME Button (Replay Same Photo — re-covers tiles cleanly) */}
          <button
            type="button"
            onClick={handleNewGame}
            title="Replay same photo (re-cover tiles & reset timer)"
            className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_22px_rgba(16,185,129,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>NEW GAME</span>
          </button>
        </div>
      </div>

      {/* Main Split: Puzzle Stage + Leaderboard */}
      <div
        className={`grid grid-cols-1 ${
          fullBoardMode ? 'xl:grid-cols-[1fr_270px]' : 'xl:grid-cols-[1fr_290px]'
        } gap-4 flex-1 min-h-0`}
      >
        {/* Left Puzzle Column */}
        <div className="flex flex-col gap-3 min-w-0">
          {/* Host Answer & Clue Setup Strip + Timer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#0B1022]/95 border border-white/10">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <input
                type={hostPeek || answerRevealed ? 'text' : 'password'}
                value={secretAnswer}
                onChange={(e) => setSecretAnswer(e.target.value)}
                placeholder="Secret Answer / Name (hidden on stream)..."
                maxLength={50}
                aria-label="Secret Answer or Name"
                className="flex-1 min-w-[190px] min-h-[38px] rounded-lg bg-[#070A14] border border-white/15 focus:border-[#06B6D4] focus:outline-none px-3 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-500"
              />

              <button
                type="button"
                onClick={() => {
                  setHostPeek((p) => !p);
                  audioEngine.playBrushPop(1.06);
                }}
                title={hostPeek ? 'Hide secret answer input' : 'Peek secret answer input'}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {hostPeek ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{hostPeek ? 'Hide' : 'Peek'}</span>
              </button>

              <input
                type="text"
                value={categoryClue}
                onChange={(e) => setCategoryClue(e.target.value)}
                placeholder="Category / Clue (e.g. Artista, Vlogger)..."
                maxLength={36}
                aria-label="Category or Clue"
                className="w-48 sm:w-56 min-h-[38px] rounded-lg bg-[#070A14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-1.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            {/* Timer & Tile Progress Readout (Clean Text Metadata) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                <span>
                  Tiles:{' '}
                  <strong className="font-mono-tabular text-[#F5B800]">
                    {revealedTiles.length}/{totalTiles}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  Pace:{' '}
                  <strong className="font-mono-tabular text-[#06B6D4]">
                    {(revealIntervalMs / 1000).toFixed(1)}s
                  </strong>
                </span>
              </div>

              <span
                className={`font-mono-tabular text-lg font-extrabold px-2.5 py-0.5 rounded-lg ${
                  timeLeft <= 10 && isPlaying
                    ? 'bg-red-500/20 text-red-400 animate-pulse'
                    : 'bg-white/5 text-white'
                }`}
              >
                {timeLeft}s
              </span>

              <div className="flex items-center gap-1 bg-[#14192E] border border-white/10 rounded-lg p-0.5">
                <Timer className="w-3.5 h-3.5 text-[#06B6D4] ml-1.5" />
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isPlaying}
                    onClick={() => {
                      setDuration(opt.value);
                      setTimeLeft(opt.value);
                      audioEngine.playBrushPop(1.02);
                    }}
                    className={`px-2 py-1 rounded-md text-xs font-bold cursor-pointer disabled:opacity-45 ${
                      duration === opt.value
                        ? 'bg-[#F5B800] text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clue / Revealed Answer / Time's Up Banner */}
          {(categoryClue.trim() || answerRevealed || hostPeek || timedOut || queueStatusNote) && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border transition-colors ${
                timedOut
                  ? 'bg-gradient-to-r from-[#FF0033]/25 via-[#F5B800]/15 to-[#FF0033]/25 border-[#FF0033]/65'
                  : 'bg-[#090B14]/85 border-white/10'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                {timedOut && (
                  <span className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-black text-[#FF4D6D] uppercase tracking-wide">
                    <AlarmClock className="w-4 h-4 shrink-0" />
                    <span>
                      TIME&apos;S UP!
                      {secretAnswer.trim() ? ` Sagot: ${secretAnswer.trim()}` : ' Picture Revealed!'}
                    </span>
                  </span>
                )}

                {!timedOut && categoryClue.trim() && (
                  <span className="font-semibold text-[#67E8F9]">
                    Clue: {categoryClue.trim()}
                  </span>
                )}

                {timedOut && categoryClue.trim() && (
                  <>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="font-semibold text-[#67E8F9]">{categoryClue.trim()}</span>
                  </>
                )}

                {!timedOut && categoryClue.trim() && (answerRevealed || hostPeek) && secretAnswer.trim() && (
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                )}

                {!timedOut && answerRevealed && secretAnswer.trim() && (
                  <span className="font-display text-base sm:text-lg font-black text-[#F5B800] tracking-wide uppercase">
                    Sagot: {secretAnswer.trim()}
                  </span>
                )}

                {!answerRevealed && hostPeek && secretAnswer.trim() && (
                  <span className="font-mono-tabular text-sm font-bold text-[#FDE047]">
                    Host Peek: {secretAnswer.trim()}
                  </span>
                )}

                {queueStatusNote && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-xs text-slate-300">{queueStatusNote}</span>
                  </>
                )}
              </div>

              {imageDataUrl && (
                <button
                  type="button"
                  onClick={handleClearPhoto}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Photo</span>
                </button>
              )}
            </div>
          )}

          {/* Main Puzzle Board Stage */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              const file = e.dataTransfer.files?.[0];
              void handleUploadFile(file);
            }}
            className={`relative flex-1 min-h-[360px] rounded-2xl border-2 flex items-center justify-center p-3 sm:p-4 overflow-hidden transition-colors ${
              isDraggingOver
                ? 'border-[#06B6D4] bg-[#0B1730]'
                : 'border-white/15 bg-[#070B18]/95'
            }`}
          >
            {!imageDataUrl ? (
              /* Clean Upload, Custom Bank, or Built-in Gallery Prompt Before Picture Is Loaded */
              <div className="flex flex-col items-center justify-center text-center max-w-xl px-6 py-8">
                <div className="w-16 h-16 rounded-2xl bg-[#0F1733] border border-[#06B6D4]/45 flex items-center justify-center mb-4 shadow-[0_0_28px_rgba(6,182,212,0.2)]">
                  <ImagePlus className="w-8 h-8 text-[#06B6D4]" />
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white mb-1.5">
                  Load Next Puzzle or Upload a Photo
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mb-5">
                  Play from your saved Custom Picture Bank and Built-in Gallery by category, or
                  upload a quick photo straight to the board.
                </p>
                {uploadError && (
                  <p className="text-xs font-semibold text-red-300 mb-3">{uploadError}</p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={loadingBuiltIn}
                    onClick={() => void handleNextPuzzle()}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 disabled:opacity-55 text-slate-950 text-sm font-black shadow-[0_0_24px_rgba(245,184,0,0.35)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    {loadingBuiltIn ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading...</span>
                      </>
                    ) : (
                      <>
                        <Shuffle className="w-4 h-4" />
                        <span>Load Next Puzzle</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#2563EB] hover:brightness-110 text-white text-sm font-black shadow-[0_0_24px_rgba(6,182,212,0.4)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Picture</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBankOpen(true);
                      window.setTimeout(() => {
                        bankSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }, 80);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#161E38] hover:bg-[#1E2A4D] border border-white/15 text-slate-100 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderPlus className="w-4 h-4 text-[#F5B800]" />
                    <span>Add Custom Pictures ({customPictures.length})</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Photo Wrapped Exactly by 3D Flipping Numbered Mystery Tile Grid */
              <div className="relative inline-block max-w-full shadow-[0_14px_45px_rgba(0,0,0,0.65)] rounded-xl overflow-hidden border border-[#F5B800]/35">
                <img
                  src={imageDataUrl}
                  alt={answerRevealed && secretAnswer ? secretAnswer : 'Mystery puzzle picture'}
                  referrerPolicy="no-referrer"
                  className={`block w-auto max-w-full object-contain select-none ${
                    fullBoardMode
                      ? 'max-h-[calc(100vh-290px)] min-h-[340px]'
                      : 'max-h-[390px] sm:max-h-[450px]'
                  }`}
                />

                {/* Timeout Prominent Scrim Overlay */}
                {timedOut && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-4 pt-10 pb-3.5 text-center pointer-events-none">
                    <p className="font-display text-sm sm:text-base font-black text-[#FF4D6D] uppercase tracking-widest">
                      TIME&apos;S UP!
                    </p>
                    {secretAnswer.trim() && (
                      <p className="font-display text-xl sm:text-2xl font-black text-[#F5B800] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                        Sagot: {secretAnswer.trim()}
                      </p>
                    )}
                  </div>
                )}

                {/* Numbered 3D Tile Overlay Grid */}
                <div className={`absolute inset-0 grid ${gridColsClass}`}>
                  {Array.from({ length: totalTiles }).map((_, idx) => {
                    const isRevealed = revealedSet.has(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isRevealed}
                        onClick={() => handleRevealSingleIndex(idx)}
                        aria-label={`Reveal tile ${idx + 1}`}
                        className="puzzle-tile-scene w-full h-full focus:outline-none cursor-pointer disabled:cursor-default"
                      >
                        <div className={`puzzle-tile-card ${isRevealed ? 'is-revealed' : ''}`}>
                          <div className="puzzle-tile-face flex items-center justify-center bg-gradient-to-br from-[#141D3D] via-[#0D142C] to-[#080C1C] border border-[#F5B800]/35 hover:border-[#06B6D4] transition-colors">
                            <span
                              className={`font-mono-tabular font-extrabold text-[#FDE047] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] select-none ${
                                gridSize === 8
                                  ? 'text-[10px] sm:text-xs'
                                  : gridSize === 6
                                  ? 'text-xs sm:text-sm'
                                  : 'text-sm sm:text-lg'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Corner Brand Watermark */}
            <div className="absolute top-3 right-3 pointer-events-none">
              <CornerWatermark />
            </div>
          </div>

          {/* Bottom Game Action Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!imageDataUrl || allTilesRevealed}
                onClick={handleManualRevealOneTile}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161E3A] hover:bg-[#212D54] disabled:opacity-40 border border-[#06B6D4]/50 text-[#67E8F9] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Manual Reveal 1 Tile</span>
              </button>

              <button
                type="button"
                disabled={!imageDataUrl}
                onClick={handleRevealFullPicture}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-black shadow-[0_0_22px_rgba(245,184,0,0.4)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span>REVEAL FULL PICTURE</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={chatWinnerInput}
                onChange={(e) => setChatWinnerInput(e.target.value)}
                placeholder="Chat winner (optional)..."
                maxLength={32}
                aria-label="Chat Winner Name"
                className="min-h-[42px] rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 w-44 sm:w-48"
              />

              <button
                type="button"
                disabled={!imageDataUrl || (!chatWinnerInput.trim() && !secretAnswer.trim())}
                onClick={handleOpenCelebration}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF0033] to-[#E11D48] hover:brightness-110 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{chatWinnerInput.trim() ? 'Celebrate Winner' : 'Winner Screen'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Viewer Points Leaderboard */}
        <ViewerLeaderboard onCelebrateWinner={celebrateChatWinner} />
      </div>

      {/* Collapsible Below-Board Custom Picture Bank & Saved List */}
      <div
        ref={bankSectionRef}
        className="rounded-2xl bg-[#0B1022]/95 border border-white/10 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setBankOpen((open) => !open)}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <FolderPlus className="w-5 h-5 text-[#F5B800] shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm sm:text-base font-extrabold text-white group-hover:text-[#F5B800] transition-colors">
                  Add Custom Pictures &amp; Saved Bank
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  {bankLoading
                    ? 'Loading saved photos...'
                    : `${customPictures.length} saved · ${activeCategoryCustomUnplayed}/${activeCategoryCustomTotal} unplayed in ${
                        builtInCategory === 'All' ? 'All' : builtInCategory
                      }`}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pre-load labeled photos per category into browser storage for seamless NEXT PUZZLE rounds
              </p>
            </div>
            {bankOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-400 ml-1" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 ml-1" />
            )}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={mixCustomAndBuiltIn}
                onChange={(e) => setMixCustomAndBuiltIn(e.target.checked)}
                className="rounded border-white/25 bg-[#090B14] accent-[#F5B800] cursor-pointer"
              />
              <span>Mix Custom + Built-in Gallery</span>
            </label>

            {customPictures.length > 0 && (
              <button
                type="button"
                onClick={handleResetCustomQueue}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Queue Order</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setBankOpen((open) => !open)}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#161E38] hover:bg-[#1E2A4D] border border-white/10 text-xs font-bold text-[#67E8F9] cursor-pointer whitespace-nowrap"
            >
              <span>{bankOpen ? 'Hide Manager' : 'Manage Custom Photos'}</span>
              {bankOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {bankOpen && (
          <div className="border-t border-white/10 p-4 flex flex-col gap-5">
            {/* Add Custom Picture Form */}
            <form
              onSubmit={(e) => void handleSaveCustomToBank(e)}
              className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-4 items-start bg-[#070A14] border border-white/10 rounded-xl p-4"
            >
              {/* Upload Preview Box */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={draftCompressing}
                  onClick={() => customFileInputRef.current?.click()}
                  className="relative w-full aspect-[4/3] rounded-xl border-2 border-dashed border-[#06B6D4]/45 hover:border-[#06B6D4] bg-[#0B1022] flex flex-col items-center justify-center overflow-hidden transition-colors cursor-pointer"
                >
                  {draftCompressing ? (
                    <div className="flex flex-col items-center gap-1.5 text-xs text-[#67E8F9]">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span>Compressing...</span>
                    </div>
                  ) : draftImageDataUrl ? (
                    <img
                      src={draftImageDataUrl}
                      alt="Custom puzzle draft preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-3 text-center">
                      <Upload className="w-6 h-6 text-[#06B6D4]" />
                      <span className="text-xs font-bold text-slate-200">
                        Upload Picture File
                      </span>
                      <span className="text-[11px] text-slate-400">Auto-resized to 900px</span>
                    </div>
                  )}
                </button>
                {draftImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => customFileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#67E8F9] hover:underline cursor-pointer text-center"
                  >
                    Change selected file
                  </button>
                )}
              </div>

              {/* Answer, Category & Save Controls */}
              <div className="flex flex-col gap-3">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-white">
                    Add Custom Pictures to Game
                  </h3>
                  <p className="text-xs text-slate-400">
                    Label each photo and assign a category. Saved photos persist safely across refreshes.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2.5 items-end">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="custom-puzzle-answer"
                      className="text-xs font-semibold text-slate-300"
                    >
                      Answer / Pangalan (Required)
                    </label>
                    <input
                      id="custom-puzzle-answer"
                      type="text"
                      value={draftAnswer}
                      onChange={(e) => setDraftAnswer(e.target.value)}
                      placeholder="e.g. Vice Ganda, Adobo, Mayon Volcano..."
                      maxLength={50}
                      className="min-h-[42px] rounded-xl bg-[#0B1022] border border-white/15 focus:border-[#06B6D4] focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="custom-puzzle-category"
                      className="text-xs font-semibold text-slate-300"
                    >
                      Category
                    </label>
                    <select
                      id="custom-puzzle-category"
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as CustomPuzzleCategory)}
                      className="min-h-[42px] rounded-xl bg-[#0B1022] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
                    >
                      <option value="Hayop">Hayop (Animals)</option>
                      <option value="Bagay">Bagay (Objects)</option>
                      <option value="Lugar">Lugar (Places)</option>
                      <option value="Artista">Artista / Sikat na Tao</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={draftSaving || draftCompressing}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 disabled:opacity-50 text-slate-950 text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap"
                  >
                    {draftSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 shrink-0 stroke-[2.5]" />
                        <span>Save to Picture List</span>
                      </>
                    )}
                  </button>
                </div>

                {draftFeedback && (
                  <p
                    className={`text-xs font-semibold ${
                      draftFeedback.type === 'error' ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {draftFeedback.text}
                  </p>
                )}
              </div>
            </form>

            {/* My Saved Custom Pictures List */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="font-display text-sm sm:text-base font-extrabold text-white">
                    My Saved Custom Pictures
                  </h4>
                  <span className="text-xs text-slate-400">
                    {filteredCustomPictures.length} shown
                  </span>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1 bg-[#070A14] border border-white/10 rounded-xl p-1">
                  {(['All', 'Hayop', 'Bagay', 'Lugar', 'Artista'] as BuiltInPuzzleCategory[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setBankFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          bankFilter === cat
                            ? 'bg-[#F5B800] text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat} ({categoryCounts[cat]})
                      </button>
                    )
                  )}
                </div>
              </div>

              {filteredCustomPictures.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#070A14]/70 px-4 py-6 text-center text-xs sm:text-sm text-slate-400">
                  {customPictures.length === 0
                    ? 'No custom pictures saved yet. Upload a photo above with an Answer & Category to build your stream bank!'
                    : `No saved custom pictures in "${bankFilter}" yet.`}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredCustomPictures.map((item, idx) => {
                    const isPlayed = playedCustomIdsRef.current.has(item.id);
                    const isActive = activeCustomIdRef.current === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col rounded-xl bg-[#070A14] border overflow-hidden transition-colors ${
                          isActive ? 'border-[#F5B800]/75' : 'border-white/10'
                        }`}
                      >
                        <div className="relative aspect-[4/3] bg-[#0B1022] overflow-hidden">
                          <img
                            src={item.imageDataUrl}
                            alt={item.answer}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-3 flex flex-col gap-2">
                          <div>
                            <p className="font-display text-sm font-extrabold text-white truncate">
                              {item.answer}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {item.category}
                              <span aria-hidden="true"> · </span>#{idx + 1}
                              {isActive ? (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="text-[#F5B800] font-semibold">On Board</span>
                                </>
                              ) : isPlayed ? (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="text-emerald-400">Played</span>
                                </>
                              ) : null}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                loadCustomItemOntoBoard(item, `Loaded "${item.answer}" from bank`)
                              }
                              className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161E38] hover:bg-[#1E2A4D] border border-[#06B6D4]/45 text-[#67E8F9] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Load</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDeleteCustomFromBank(item.id)}
                              aria-label={`Delete ${item.answer}`}
                              className="min-h-[36px] inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <WinnerModal
        winner={celebration?.winner ?? null}
        gameId="puzzle"
        gameLabel={celebration?.label ?? 'Picture Puzzle'}
        fanfareStyle="dingdong"
        subtitle={celebration?.subtitle}
        spokenMessage={celebration?.spokenMessage}
        onClose={() => setCelebration(null)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};

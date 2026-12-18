import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { PINOY_WORD_BANK, WordItem } from '../data/wordBank';
import { WordCategory } from '../types';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { CornerWatermark } from '../components/CornerWatermark';
import { ViewerLeaderboard } from '../components/ViewerLeaderboard';
import { WinnerModal } from '../components/WinnerModal';

const CATEGORIES: WordCategory[] = ['All', 'Pagkain', 'Hayop', 'Bagay', 'Artista', 'Lugar'];

function scrambleWord(word: string): string[] {
  const letters = word.replace(/[^A-Z0-9]/gi, '').split('');
  if (letters.length <= 1) return letters;
  const shuffled = [...letters];
  for (let attempt = 0; attempt < 5; attempt++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    if (shuffled.join('') !== letters.join('')) break;
  }
  return shuffled;
}

export const WordsGame: React.FC = () => {
  const { gameStartSignal, awardViewerPoints } = useHub();
  const lastHandledNonceRef = useRef<number>(0);

  const [category, setCategory] = useState<WordCategory>('All');
  const [currentItem, setCurrentItem] = useState<WordItem>(() => PINOY_WORD_BANK[1]);
  const [scrambledTiles, setScrambledTiles] = useState<string[]>(() =>
    scrambleWord(PINOY_WORD_BANK[1].word)
  );
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);
  const [showClue, setShowClue] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [chatWinnerInput, setChatWinnerInput] = useState('');
  const [celebration, setCelebration] = useState<{
    winner: string;
    label: string;
    subtitle?: string;
    spokenMessage?: string;
  } | null>(null);

  const [duration, setDuration] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  const letterPositions = useMemo(() => {
    const positions: number[] = [];
    currentItem.word.split('').forEach((ch, idx) => {
      if (/[A-Z0-9]/i.test(ch)) positions.push(idx);
    });
    return positions;
  }, [currentItem.word]);

  const startNewWord = useCallback(
    (chosenCat?: WordCategory) => {
      const activeCat = chosenCat ?? category;
      const pool =
        activeCat === 'All'
          ? PINOY_WORD_BANK
          : PINOY_WORD_BANK.filter((item) => item.category === activeCat);
      const picked = pool[Math.floor(Math.random() * pool.length)] || PINOY_WORD_BANK[0];
      setCurrentItem(picked);
      setScrambledTiles(scrambleWord(picked.word));
      setRevealedIndices([]);
      setShowClue(false);
      setAnswerRevealed(false);
      setTimeLeft(duration);
      setTimerRunning(true);
      audioEngine.playShuffle();
    },
    [category, duration]
  );

  const handleNewGame = useCallback(() => {
    setCelebration(null);
    startNewWord();
  }, [startNewWord]);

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

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'words' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      startNewWord();
    }
  }, [gameStartSignal, startNewWord]);

  const revealProgressiveHint = () => {
    const remaining = letterPositions.filter((idx) => !revealedIndices.includes(idx));
    if (remaining.length === 0) {
      setShowClue(true);
      return;
    }
    const nextIdx = remaining[Math.floor(Math.random() * remaining.length)];
    setRevealedIndices((prev) => [...prev, nextIdx]);
    if (!showClue && remaining.length <= Math.ceil(letterPositions.length / 2)) {
      setShowClue(true);
    }
    audioEngine.playTileClick();
  };

  const celebrateChatWinner = useCallback(
    (winnerName: string) => {
      const cleaned = winnerName.trim();
      if (!cleaned) return;
      setRevealedIndices(letterPositions);
      setAnswerRevealed(true);
      setShowClue(true);
      setTimerRunning(false);
      setCelebration({
        winner: cleaned,
        label: 'Words on Stream',
        subtitle: `Unscrambled Word: ${currentItem.word}`,
      });
    },
    [currentItem.word, letterPositions]
  );

  const revealFullAnswer = () => {
    setRevealedIndices(letterPositions);
    setAnswerRevealed(true);
    setShowClue(true);
    setTimerRunning(false);
    const typedWinner = chatWinnerInput.trim();
    if (typedWinner) {
      void awardViewerPoints(typedWinner, 10);
      setChatWinnerInput('');
      setCelebration({
        winner: typedWinner,
        label: 'Words on Stream',
        subtitle: `Unscrambled Word: ${currentItem.word}`,
      });
    } else {
      setCelebration({
        winner: currentItem.word,
        label: 'Words on Stream Answer',
        subtitle: currentItem.hint,
        spokenMessage: `Congratulations! The answer is ${currentItem.word}!`,
      });
    }
  };

  const reshuffleTiles = () => {
    setScrambledTiles(scrambleWord(currentItem.word));
    audioEngine.playShuffle();
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Words on Stream
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Unscramble the Pinoy &amp; English mystery word before time runs out
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => {
              const next = e.target.value as WordCategory;
              setCategory(next);
              startNewWord(next);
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
            onClick={handleNewGame}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#22C55E] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_22px_rgba(16,185,129,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>NEW GAME</span>
          </button>
        </div>
      </div>

      {/* Main Split: Scramble Stage + Leaderboard */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_290px] gap-4 flex-1 min-h-0">
        {/* Scramble Arena */}
        <div className="relative rounded-2xl bg-[#0C1020]/90 border border-white/15 p-5 sm:p-7 flex flex-col justify-between gap-6">
          {/* Top Bar: Category, Timer & Corner Watermark */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#F5B800] tracking-wide">
                Category: {currentItem.category}
              </span>
              <span className="text-slate-600">·</span>
              <div className="flex items-center gap-1.5">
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
                  <option value={45}>45s</option>
                  <option value={60}>60s</option>
                  <option value={90}>90s</option>
                </select>
              </div>
            </div>

            <CornerWatermark />
          </div>

          {/* Scrambled Letter Tiles */}
          <div className="space-y-6 my-auto">
            <div className="text-center space-y-3">
              <p className="text-xs font-semibold text-slate-400 tracking-wide">
                Scrambled Letters
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                {scrambledTiles.map((letter, idx) => (
                  <div
                    key={`${idx}-${letter}`}
                    className="w-11 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-b from-[#1D2442] to-[#12172B] border-2 border-[#06B6D4]/60 shadow-[0_6px_0_#083344] flex items-center justify-center font-display text-xl sm:text-2xl font-extrabold text-white select-none animate-float-slow"
                    style={{ animationDelay: `${(idx % 5) * 0.14}s` }}
                  >
                    {letter}
                  </div>
                ))}
              </div>
            </div>

            {/* Answer Slots with Progressive Hints */}
            <div className="text-center space-y-3">
              <p className="text-xs font-semibold text-slate-400 tracking-wide">
                Answer Board
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {currentItem.word.split('').map((ch, idx) => {
                  if (ch === ' ') {
                    return <div key={idx} className="w-5 sm:w-7" />;
                  }
                  if (ch === '-') {
                    return (
                      <div
                        key={idx}
                        className="w-5 h-11 flex items-center justify-center font-display text-2xl font-bold text-[#F5B800]"
                      >
                        -
                      </div>
                    );
                  }
                  const isShown = answerRevealed || revealedIndices.includes(idx);
                  return (
                    <div
                      key={idx}
                      className={`w-10 h-11 sm:w-12 sm:h-13 rounded-xl border-2 flex items-center justify-center font-display text-lg sm:text-2xl font-extrabold transition-all duration-200 ${
                        answerRevealed
                          ? 'bg-[#F5B800]/20 border-[#F5B800] text-[#FDE047]'
                          : isShown
                          ? 'bg-[#8B5CF6]/25 border-[#A78BFA] text-white'
                          : 'bg-[#090B14] border-white/15 text-transparent'
                      }`}
                    >
                      {isShown ? ch : '_'}
                    </div>
                  );
                })}
              </div>

              {(showClue || answerRevealed) && (
                <p className="text-xs sm:text-sm text-[#67E8F9] font-medium pt-1">
                  Clue: {currentItem.hint}
                </p>
              )}
            </div>
          </div>

          {/* Bottom Game Action Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={reshuffleTiles}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-[#06B6D4]" />
              <span>Reshuffle Tiles</span>
            </button>

            <button
              type="button"
              onClick={revealProgressiveHint}
              disabled={answerRevealed}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 disabled:opacity-40 border border-[#8B5CF6]/50 text-xs sm:text-sm font-semibold text-[#DDD6FE] transition-colors cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-[#F5B800]" />
              <span>Reveal Hint</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClue(!showClue)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <span>{showClue ? 'Hide Clue' : 'Show Clue'}</span>
            </button>

            <input
              type="text"
              value={chatWinnerInput}
              onChange={(e) => setChatWinnerInput(e.target.value)}
              placeholder="Chat winner (optional)..."
              maxLength={32}
              className="rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 w-44"
            />

            <button
              type="button"
              onClick={revealFullAnswer}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-extrabold transition-all cursor-pointer"
            >
              {chatWinnerInput.trim() ? <Trophy className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{chatWinnerInput.trim() ? 'Reveal & Celebrate' : 'Reveal Answer'}</span>
            </button>
          </div>
        </div>

        {/* Viewer Points Leaderboard */}
        <ViewerLeaderboard onCelebrateWinner={celebrateChatWinner} />
      </div>

      <WinnerModal
        winner={celebration?.winner ?? null}
        gameId="words"
        gameLabel={celebration?.label ?? 'Words on Stream'}
        fanfareStyle="dingdong"
        subtitle={celebration?.subtitle}
        spokenMessage={celebration?.spokenMessage}
        onClose={() => setCelebration(null)}
        onNewGame={handleNewGame}
      />
    </div>
  );
};

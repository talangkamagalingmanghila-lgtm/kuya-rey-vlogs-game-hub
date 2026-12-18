import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  UserMinus,
  Volume2,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { DEFAULT_FACE_OVERLAY_URL, GameId } from '../types';
import { audioEngine } from '../utils/audioEngine';
import { fireGrandWinnerCelebration } from '../utils/confetti';

interface Props {
  winner: string | null;
  gameLabel: string;
  gameId?: GameId;
  fanfareStyle?: 'victory' | 'trumpet' | 'dingdong';
  subtitle?: string;
  spokenMessage?: string;
  onClose: () => void;
  onRemoveWinner?: (winner: string) => void;
  onNewGame?: () => void;
}

const PRESENT_CHECK_SECONDS = 16;

function inferGameId(gameLabel: string): GameId {
  const lower = gameLabel.toLowerCase();
  if (lower.includes('duck')) return 'duck';
  if (lower.includes('bunot')) return 'bunotan';
  if (lower.includes('gartic')) return 'gartic';
  if (lower.includes('puzzle') || lower.includes('hulaan')) return 'puzzle';
  if (lower.includes('ball') || lower.includes('plinko')) return 'ball';
  if (lower.includes('zombie')) return 'zombie';
  if (lower.includes('word')) return 'words';
  return 'roleta';
}

function getAutoScaledNameClass(name: string): string {
  const len = name.trim().length;
  if (len <= 10) return 'text-4xl sm:text-6xl';
  if (len <= 16) return 'text-3xl sm:text-5xl';
  if (len <= 24) return 'text-2xl sm:text-4xl';
  return 'text-xl sm:text-3xl';
}

export const WinnerModal: React.FC<Props> = ({
  winner,
  gameLabel,
  gameId,
  fanfareStyle = 'victory',
  subtitle,
  spokenMessage,
  onClose,
  onRemoveWinner,
  onNewGame,
}) => {
  const {
    hubConfig,
    triggerMascotCheer,
    recordWinner,
    winnerCutoutUrl,
    uploadWinnerCutout,
  } = useHub();

  const [secondsLeft, setSecondsLeft] = useState<number>(PRESENT_CHECK_SECONDS);
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [status, setStatus] = useState<'checking' | 'confirmed' | 'timeout'>('checking');

  const cutoutInputRef = useRef<HTMLInputElement | null>(null);
  const savedKeyRef = useRef<string>('');
  const resolvedGameId = gameId ?? inferGameId(gameLabel);

  // Trigger reveal celebration, fanfare, Tagalog Congrats voice, and reset 16s Present Check timer
  useEffect(() => {
    if (!winner) {
      savedKeyRef.current = '';
      return;
    }

    setSecondsLeft(PRESENT_CHECK_SECONDS);
    setTimerPaused(false);
    setStatus('checking');
    savedKeyRef.current = '';

    triggerMascotCheer(winner);
    fireGrandWinnerCelebration();

    if (fanfareStyle === 'trumpet') {
      audioEngine.playTrumpetFanfare();
    } else if (fanfareStyle === 'dingdong') {
      audioEngine.playDingDongFanfare();
    } else {
      audioEngine.playVictory();
    }

    audioEngine.announceTagalogCongrats(spokenMessage, 480);

    return () => {
      audioEngine.cancelSpeech();
    };
  }, [winner, gameLabel, fanfareStyle, spokenMessage, triggerMascotCheer]);

  // 16-Second Present Check Countdown with final-5s ticking & 0s Time's-Up buzzer
  useEffect(() => {
    if (!winner || status !== 'checking' || timerPaused) return;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setStatus('timeout');
          audioEngine.playBuzzer();
          return 0;
        }
        const next = prev - 1;
        if (next <= 5 && next >= 1) {
          audioEngine.playTimerTick(true);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [winner, status, timerPaused]);

  if (!winner) return null;

  const saveWinnerOnce = () => {
    const key = `${resolvedGameId}::${winner}`;
    if (savedKeyRef.current !== key) {
      savedKeyRef.current = key;
      recordWinner(winner, resolvedGameId, gameLabel);
    }
  };

  const handleConfirmPresent = () => {
    if (status === 'confirmed') {
      handleClose();
      return;
    }
    setStatus('confirmed');
    setTimerPaused(true);
    saveWinnerOnce();
    audioEngine.playConfirmChime();
    fireGrandWinnerCelebration();
  };

  const handleRemoveAndDrawAgain = () => {
    audioEngine.cancelSpeech();
    audioEngine.playBrushPop(0.85);
    if (onRemoveWinner) {
      onRemoveWinner(winner);
    }
    onClose();
  };

  const handleTogglePause = () => {
    if (status === 'confirmed') return;
    audioEngine.playBrushPop(1.0);
    if (status === 'timeout') {
      setSecondsLeft(PRESENT_CHECK_SECONDS);
      setStatus('checking');
      setTimerPaused(false);
      return;
    }
    setTimerPaused((prev) => !prev);
  };

  const handleResetTimer = () => {
    audioEngine.playBrushPop(1.1);
    setSecondsLeft(PRESENT_CHECK_SECONDS);
    setStatus('checking');
    setTimerPaused(false);
  };

  const handleClose = () => {
    if (status !== 'timeout') {
      saveWinnerOnce();
    }
    audioEngine.cancelSpeech();
    onClose();
  };

  const handleNewGame = () => {
    if (status !== 'timeout') {
      saveWinnerOnce();
    }
    audioEngine.cancelSpeech();
    audioEngine.playBrushPop(1.1);
    if (onNewGame) {
      onNewGame();
    } else {
      onClose();
    }
  };

  const handleUploadCutout = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadWinnerCutout(file);
      audioEngine.playBrushPop(1.12);
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / PRESENT_CHECK_SECONDS) * 100));
  const isUrgent = status === 'checking' && secondsLeft <= 5 && secondsLeft > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Winner announcement"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-3 py-3 sm:py-4 overflow-hidden bg-[#040714]/92"
    >
      {/* Radiant Rotating Full-Screen Spotlight Burst */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="w-[155vmax] h-[155vmax] rounded-full opacity-40 animate-spotlight-rays"
          style={{
            background:
              status === 'confirmed'
                ? 'repeating-conic-gradient(from 0deg, rgba(16,185,129,0.34) 0deg 12deg, transparent 12deg 28deg, rgba(245,184,0,0.28) 28deg 40deg, transparent 40deg 56deg)'
                : status === 'timeout'
                ? 'repeating-conic-gradient(from 0deg, rgba(239,68,68,0.28) 0deg 12deg, transparent 12deg 30deg, rgba(245,184,0,0.16) 30deg 42deg, transparent 42deg 60deg)'
                : 'repeating-conic-gradient(from 0deg, rgba(245,184,0,0.34) 0deg 12deg, transparent 12deg 28deg, rgba(37,99,235,0.28) 28deg 40deg, transparent 40deg 56deg, rgba(225,29,72,0.24) 56deg 68deg, transparent 68deg 84deg)',
            maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 14%, rgba(0,0,0,0) 68%)',
            WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 14%, rgba(0,0,0,0) 68%)',
          }}
        />
      </div>

      {/* Top Overlay Utility Controls (Replay Voice, Swap Cutout Photo, Close) */}
      <div className="relative z-30 w-full max-w-5xl flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0B1124]/90 border border-[#F5B800]/45">
          <Trophy className="w-4 h-4 text-[#F5B800]" />
          <span className="font-display text-xs sm:text-sm font-extrabold text-white tracking-wide uppercase">
            {hubConfig.channelName} • {gameLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => audioEngine.announceTagalogCongrats(spokenMessage, 0)}
            title="Replay Congrats Voice ('Congrats! Ang swerte mo naman!')"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1124]/90 hover:bg-[#162040] border border-[#06B6D4]/45 text-[#67E8F9] text-xs font-bold transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Replay Voice</span>
          </button>

          <input
            ref={cutoutInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/*"
            onChange={handleUploadCutout}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => cutoutInputRef.current?.click()}
            title="Upload custom host transparent cutout PNG (saved in browser)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1124]/90 hover:bg-[#162040] border border-white/15 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#F5B800]" />
            <span className="hidden sm:inline">Change Photo</span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close winner modal"
            className="p-2 rounded-xl bg-[#0B1124]/90 hover:bg-white/15 border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CENTER HERO STAGE: Large 70–80% Screen-Height Host Cutout Holding Metallic Gold-and-Blue Winner Placard */}
      <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-center min-h-0 my-1">
        {/* Vibrant Top Headline */}
        <div className="animate-congrats-3d text-center mb-1 z-20 pointer-events-none">
          <p className="font-display text-2xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#FEF08A] via-[#F5B800] to-[#38BDF8] drop-shadow-[0_4px_24px_rgba(245,184,0,0.85)] leading-none">
            CONGRATS! ANG SWERTE MO NAMAN!
          </p>
        </div>

        {/* Large Cutout Wrapper (~74% of viewport height) */}
        <div className="relative flex items-end justify-center h-[68vh] sm:h-[73vh] max-h-[760px] min-h-[380px] w-full max-w-[680px]">
          {/* Soft Spotlight Halo directly behind Host */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[10%] left-1/2 -translate-x-1/2 w-[360px] sm:w-[480px] h-[360px] sm:h-[480px] rounded-full opacity-55"
            style={{
              background:
                status === 'confirmed'
                  ? 'radial-gradient(circle, rgba(16,185,129,0.55) 0%, rgba(245,184,0,0.18) 45%, transparent 72%)'
                  : 'radial-gradient(circle, rgba(245,184,0,0.52) 0%, rgba(37,99,235,0.28) 48%, transparent 74%)',
            }}
          />

          {/* Host Cutout PNG (Prominent 70-80% Screen Height) */}
          <img
            src={winnerCutoutUrl}
            alt={`${hubConfig.channelName} presenting winner`}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const target = e.currentTarget as HTMLImageElement;
              if (!target.dataset.fallbackApplied) {
                target.dataset.fallbackApplied = '1';
                target.src = DEFAULT_FACE_OVERLAY_URL;
              }
            }}
            className="relative z-10 h-full w-auto max-w-[92vw] object-contain object-bottom select-none pointer-events-none animate-host-cutout drop-shadow-[0_14px_42px_rgba(0,0,0,0.85)]"
            style={{
              filter:
                'drop-shadow(0 0 28px rgba(245, 184, 0, 0.38)) drop-shadow(0 16px 32px rgba(0, 0, 0, 0.78))',
            }}
          />

          {/* HELD METALLIC GOLD-AND-BLUE WINNER PLACARD (overlapping hands/waist at bottom 20%–35%) */}
          <div className="absolute bottom-[19%] sm:bottom-[21%] left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-[540px]">
            <div
              className={`relative rounded-2xl p-[4px] animate-placard-hold transition-colors duration-300 ${
                status === 'confirmed'
                  ? 'bg-gradient-to-br from-[#A7F3D0] via-[#10B981] to-[#047857] shadow-[0_24px_54px_rgba(0,0,0,0.85),0_0_55px_rgba(16,185,129,0.6)]'
                  : status === 'timeout'
                  ? 'bg-gradient-to-br from-[#FCA5A5] via-[#EF4444] to-[#991B1B] shadow-[0_24px_54px_rgba(0,0,0,0.85),0_0_45px_rgba(239,68,68,0.55)]'
                  : 'bg-gradient-to-br from-[#FEF08A] via-[#F5B800] to-[#B45309] shadow-[0_24px_54px_rgba(0,0,0,0.88),0_0_50px_rgba(245,184,0,0.52)]'
              }`}
            >
              {/* Glossy Inner Board Plate */}
              <div
                className={`relative overflow-hidden rounded-[13px] px-5 sm:px-7 py-4 sm:py-5 text-center border border-white/25 transition-colors duration-300 ${
                  status === 'confirmed'
                    ? 'bg-gradient-to-b from-[#065F46] via-[#047857] to-[#022C22]'
                    : status === 'timeout'
                    ? 'bg-gradient-to-b from-[#7F1D1D] via-[#450A0A] to-[#260606]'
                    : 'bg-gradient-to-b from-[#1D4ED8] via-[#172554] to-[#09122E]'
                }`}
              >
                {/* Glossy Metallic Diagonal Glass Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -left-16 w-[140%] h-24 -rotate-6 bg-gradient-to-b from-white/22 via-white/8 to-transparent"
                />

                {/* 4 Corner Metallic Gold Rivets */}
                <span className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#B45309] shadow-inner" />
                <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#B45309] shadow-inner" />
                <span className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#B45309] shadow-inner" />
                <span className="absolute bottom-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#B45309] shadow-inner" />

                {/* Glowing "WINNER!" Top Badge */}
                <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1 rounded-full bg-gradient-to-r from-[#F5B800] via-[#FEF08A] to-[#F59E0B] text-slate-950 font-display text-xs sm:text-sm font-black tracking-widest uppercase shadow-[0_0_24px_rgba(245,184,0,0.75)] mb-2.5">
                  <Crown className="w-4 h-4 text-[#B45309] fill-[#F59E0B]" />
                  <span>WINNER!</span>
                  <Crown className="w-4 h-4 text-[#B45309] fill-[#F59E0B]" />
                </div>

                {/* Auto-Scaling Huge Bold High-Contrast Winner Name */}
                <h3
                  className={`relative z-10 font-display font-black text-white uppercase tracking-tight leading-[1.08] break-words px-1 ${getAutoScaledNameClass(
                    winner
                  )}`}
                  style={{
                    textShadow:
                      '0 3px 0 #020617, 0 6px 18px rgba(0,0,0,0.88), 0 0 28px rgba(254,240,138,0.45)',
                  }}
                >
                  {winner}
                </h3>

                {subtitle && (
                  <p className="relative z-10 mt-2 inline-block px-3 py-0.5 rounded-lg bg-black/35 border border-white/15 text-xs sm:text-sm font-bold text-[#FEF08A]">
                    {subtitle}
                  </p>
                )}

                {/* Bold Angled CONFIRMED! Stamp */}
                {status === 'confirmed' && (
                  <div className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 px-3 py-1 rounded-lg border-[3px] border-[#A7F3D0] bg-emerald-950/90 text-[#6EE7B7] font-display text-xs sm:text-base font-black tracking-widest uppercase shadow-[0_0_24px_rgba(16,185,129,0.7)] animate-stamp-slam">
                    CONFIRMED!
                  </div>
                )}

                {/* Bold Angled TIME'S UP! Stamp */}
                {status === 'timeout' && (
                  <div className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 px-3 py-1 rounded-lg border-[3px] border-red-300 bg-red-950/95 text-red-200 font-display text-xs sm:text-sm font-black tracking-widest uppercase shadow-[0_0_24px_rgba(239,68,68,0.7)] animate-stamp-slam">
                    NOT PRESENT
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM DOCK: 16-Second "Present Check" Countdown Timer + 1-Click Host Action Buttons */}
      <div className="relative z-30 w-full max-w-2xl rounded-2xl bg-[#0A0F22]/96 border border-white/15 px-4 py-3 shadow-[0_14px_45px_rgba(0,0,0,0.8)] space-y-2.5">
        {/* 16s Countdown Row & Progress Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Clock
              className={`w-4 h-4 shrink-0 ${
                status === 'confirmed'
                  ? 'text-emerald-400'
                  : status === 'timeout' || isUrgent
                  ? 'text-red-400 animate-pulse'
                  : 'text-[#F5B800]'
              }`}
            />
            <span
              className={`font-display text-xs sm:text-sm font-black uppercase tracking-wider truncate ${
                status === 'confirmed'
                  ? 'text-emerald-300'
                  : status === 'timeout'
                  ? 'text-red-300'
                  : isUrgent
                  ? 'text-red-300 animate-pulse'
                  : 'text-[#FDE047]'
              }`}
            >
              {status === 'confirmed'
                ? 'CONFIRMED! WINNER SAVED TO HISTORY'
                : status === 'timeout'
                ? "TIME'S UP! (Not Present)"
                : timerPaused
                ? 'TIMER PAUSED • MAG-PRESENT NA SA CHAT!'
                : 'MAG-PRESENT NA SA CHAT!'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`font-mono-tabular text-xl sm:text-2xl font-black px-2.5 py-0.5 rounded-lg border ${
                status === 'confirmed'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : status === 'timeout' || isUrgent
                  ? 'bg-red-500/25 border-red-400/60 text-red-200 animate-pulse'
                  : 'bg-[#131B36] border-[#F5B800]/40 text-white'
              }`}
            >
              {secondsLeft}s
            </span>
          </div>
        </div>

        {/* Smooth 16s Countdown Progress Track */}
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              status === 'confirmed'
                ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                : status === 'timeout' || isUrgent
                ? 'bg-gradient-to-r from-red-500 to-rose-400'
                : 'bg-gradient-to-r from-[#F5B800] via-[#FDE047] to-[#06B6D4]'
            }`}
            style={{ width: `${status === 'confirmed' ? 100 : progressPct}%` }}
          />
        </div>

        {/* 1-Click Host Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {/* 1. PRESENT! (Confirm Winner) */}
          <button
            type="button"
            onClick={handleConfirmPresent}
            className={`flex-1 min-w-[165px] min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
              status === 'confirmed'
                ? 'bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.5)]'
                : 'bg-gradient-to-r from-[#10B981] to-[#059669] hover:brightness-110 text-white shadow-[0_0_24px_rgba(16,185,129,0.45)]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {status === 'confirmed' ? 'CONFIRMED! (Next)' : 'PRESENT! (Confirm)'}
            </span>
          </button>

          {/* 2. NEW GAME (Prominent Fresh Round Reset) */}
          <button
            type="button"
            onClick={handleNewGame}
            className="flex-1 min-w-[140px] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F97316] via-[#F59E0B] to-[#FACC15] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_22px_rgba(249,115,22,0.5)] transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>NEW GAME</span>
          </button>

          {/* 3. Remove & Draw Again */}
          {onRemoveWinner && (
            <button
              type="button"
              onClick={handleRemoveAndDrawAgain}
              className="flex-1 min-w-[160px] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#FF0033] hover:brightness-110 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_20px_rgba(225,29,72,0.45)] transition-all cursor-pointer"
            >
              <UserMinus className="w-4 h-4 shrink-0" />
              <span>Remove &amp; Redraw</span>
            </button>
          )}

          {/* 4. Pause / Resume & Reset 16s */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={status === 'confirmed'}
              onClick={handleTogglePause}
              className={`min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                timerPaused
                  ? 'bg-[#06B6D4] border-[#67E8F9] text-slate-950'
                  : 'bg-[#161E38] hover:bg-[#1E294B] border-white/15 text-slate-100'
              }`}
            >
              {timerPaused ? (
                <Play className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              <span>{timerPaused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetTimer}
              title="Reset Present Check to 16 seconds"
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161E38] hover:bg-[#1E294B] border border-[#F5B800]/35 text-[#FDE047] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>16s</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

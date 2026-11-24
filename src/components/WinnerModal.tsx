import React, { useEffect } from 'react';
import { Crown, Sparkles, Trophy, UserMinus, X } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { fireGrandWinnerCelebration } from '../utils/confetti';

interface Props {
  winner: string | null;
  gameLabel: string;
  subtitle?: string;
  spokenMessage?: string;
  onClose: () => void;
  onRemoveWinner?: (winner: string) => void;
}

export const WinnerModal: React.FC<Props> = ({
  winner,
  gameLabel,
  subtitle,
  spokenMessage,
  onClose,
  onRemoveWinner,
}) => {
  const { hubConfig, triggerMascotCheer } = useHub();

  useEffect(() => {
    if (!winner) return;

    triggerMascotCheer(winner);
    fireGrandWinnerCelebration();
    audioEngine.playVictory();
    audioEngine.announceWinner(winner, spokenMessage);
  }, [winner, spokenMessage, triggerMascotCheer]);

  if (!winner) return null;

  const handleClose = () => {
    audioEngine.cancelSpeech();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Winner announcement"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden bg-[#04060F]/88"
    >
      {/* Radiant Rotating Spotlight Burst Behind Winner Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="w-[140vmax] h-[140vmax] rounded-full opacity-35 animate-spotlight-rays"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(245,184,0,0.28) 0deg 12deg, transparent 12deg 28deg, rgba(225,29,72,0.22) 28deg 40deg, transparent 40deg 56deg, rgba(6,182,212,0.2) 56deg 68deg, transparent 68deg 84deg)',
            maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0) 64%)',
            WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0) 64%)',
          }}
        />
      </div>

      {/* Central Celebration Stage Card */}
      <div className="relative z-10 max-w-lg w-full rounded-3xl bg-gradient-to-b from-[#1D2342] via-[#131830] to-[#0A0D1C] border-2 border-[#F5B800] p-6 sm:p-8 text-center shadow-[0_0_90px_rgba(245,184,0,0.42),0_0_40px_rgba(225,29,72,0.28)] animate-winner-card">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close winner modal"
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center">
          {/* Explosive 3D CONGRATS Headline */}
          <div className="animate-congrats-3d mb-4">
            <p className="font-display text-3xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#FEF08A] via-[#F5B800] to-[#FF3366] drop-shadow-[0_4px_24px_rgba(245,184,0,0.75)]">
              🎉 CONGRATS! 🎉
            </p>
          </div>

          {/* Channel Avatar & Trophy Crown */}
          <div className="relative mb-4">
            <div className="w-22 h-22 rounded-full overflow-hidden border-[3px] border-[#F5B800] shadow-[0_0_32px_rgba(245,184,0,0.55)]">
              <img
                src={hubConfig.avatarUrl}
                alt={hubConfig.channelName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-gradient-to-br from-[#FF0033] to-[#BE123C] border-2 border-[#F5B800] flex items-center justify-center shadow-lg">
              <Crown className="w-5 h-5 text-[#FDE047]" />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#06B6D4]/15 border border-[#06B6D4]/45 text-xs font-extrabold text-[#67E8F9] uppercase tracking-wider mb-2">
            <Trophy className="w-3.5 h-3.5 text-[#F5B800]" />
            <span>{gameLabel} Winner</span>
          </div>

          {/* Massive Golden Gradient Winner Name */}
          <h3 className="font-display text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#FFFBEB] via-[#FDE047] to-[#F59E0B] drop-shadow-[0_4px_20px_rgba(245,184,0,0.5)] break-words max-w-full leading-tight mb-2">
            {winner}
          </h3>

          {subtitle && (
            <p className="text-sm font-bold text-white/90 bg-white/5 border border-white/10 rounded-xl px-3.5 py-1.5 mb-2">
              {subtitle}
            </p>
          )}

          <p className="text-xs sm:text-sm text-slate-200 flex items-center gap-1.5 mb-6">
            <Sparkles className="w-4 h-4 text-[#F5B800]" />
            <span>Congratulations from {hubConfig.channelName}!</span>
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full">
            {onRemoveWinner && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.cancelSpeech();
                  onRemoveWinner(winner);
                  onClose();
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#FF0033] hover:brightness-110 text-white text-xs sm:text-sm font-extrabold shadow-[0_0_20px_rgba(225,29,72,0.45)] transition-all cursor-pointer"
              >
                <UserMinus className="w-4 h-4" />
                <span>Remove &amp; Continue</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className={`flex-1 inline-flex items-center justify-center px-5 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                onRemoveWinner
                  ? 'bg-white/10 hover:bg-white/15 border border-white/20 text-slate-100'
                  : 'bg-gradient-to-r from-[#F5B800] to-[#EA580C] hover:brightness-110 text-slate-950 shadow-[0_0_24px_rgba(245,184,0,0.45)]'
              }`}
            >
              {onRemoveWinner ? 'Keep in List' : 'Next Round'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

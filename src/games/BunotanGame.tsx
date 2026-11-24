import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Gift, Shuffle, Sparkles, Users } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { WinnerModal } from '../components/WinnerModal';

const CARD_ACCENTS = [
  'from-[#FF0033] to-[#99001F]',
  'from-[#F5B800] to-[#B45309]',
  'from-[#06B6D4] to-[#0E7490]',
  'from-[#8B5CF6] to-[#5B21B6]',
  'from-[#EC4899] to-[#9D174D]',
  'from-[#10B981] to-[#047857]',
];

export const BunotanGame: React.FC = () => {
  const {
    participants,
    hubConfig,
    autoRemoveWinner,
    removeParticipantByName,
    gameStartSignal,
    loadSampleParticipants,
  } = useHub();

  const [isDrawing, setIsDrawing] = useState(false);
  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [revealedName, setRevealedName] = useState<string | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [recentWinners, setRecentWinners] = useState<string[]>([]);

  const lastHandledNonceRef = useRef<number>(0);
  const drawingRef = useRef<boolean>(false);

  const cardCount = Math.min(Math.max(participants.length, 6), 12);

  const drawWinner = useCallback(
    (cardIndex?: number) => {
      if (drawingRef.current || participants.length === 0) return;

      drawingRef.current = true;
      setIsDrawing(true);
      setRevealedName(null);
      setWinner(null);
      setSelectedCardIdx(null);

      let ticks = 0;
      const shuffleInterval = setInterval(() => {
        ticks += 1;
        setShuffleTick((t) => t + 1);
        audioEngine.playShuffle();
        if (ticks >= 10) {
          clearInterval(shuffleInterval);
          audioEngine.playDrumroll();

          const pickedCard =
            typeof cardIndex === 'number'
              ? cardIndex
              : Math.floor(Math.random() * cardCount);

          setTimeout(() => {
            const winIdx = Math.floor(Math.random() * participants.length);
            const pickedName = participants[winIdx];
            setSelectedCardIdx(pickedCard);
            setRevealedName(pickedName);
            setWinner(pickedName);
            setRecentWinners((prev) => [pickedName, ...prev.slice(0, 5)]);
            drawingRef.current = false;
            setIsDrawing(false);
          }, 560);
        }
      }, 105);
    },
    [participants, cardCount]
  );

  useEffect(() => {
    if (
      gameStartSignal &&
      gameStartSignal.game === 'bunotan' &&
      gameStartSignal.nonce !== lastHandledNonceRef.current
    ) {
      lastHandledNonceRef.current = gameStartSignal.nonce;
      drawWinner();
    }
  }, [gameStartSignal, drawWinner]);

  const handleCloseModal = () => {
    if (winner && autoRemoveWinner) {
      removeParticipantByName(winner);
    }
    setWinner(null);
  };

  return (
    <div className="flex flex-col gap-5 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Bunotan Mystery Raffle
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Shuffle the raffle box or pick any mystery card from{' '}
            <span className="font-mono-tabular text-[#F5B800] font-bold">
              {participants.length}
            </span>{' '}
            entries
          </p>
        </div>

        <button
          type="button"
          disabled={isDrawing || participants.length === 0}
          onClick={() => drawWinner()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-[#F97316] hover:brightness-110 disabled:opacity-40 text-slate-950 text-sm font-extrabold shadow-[0_0_24px_rgba(245,184,0,0.4)] transition-all cursor-pointer"
        >
          <Shuffle className={`w-4 h-4 ${isDrawing ? 'animate-spin' : ''}`} />
          <span>{isDrawing ? 'Shuffling Raffle Box...' : 'SHUFFLE & BUNOT'}</span>
        </button>
      </div>

      {/* Mystery Cards Grid */}
      {participants.length === 0 ? (
        <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center text-center border border-dashed border-white/15 rounded-2xl p-8 bg-[#090B14]/40">
          <Users className="w-10 h-10 text-[#F5B800] mb-3" />
          <h3 className="font-display text-xl font-bold text-white mb-1">
            Raffle Box is Empty
          </h3>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Add viewer names in Sulatan ng Pangalan to fill the mystery raffle drum.
          </p>
          <button
            type="button"
            onClick={loadSampleParticipants}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5B800] text-slate-950 text-sm font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Sample Entries</span>
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {Array.from({ length: cardCount }).map((_, idx) => {
              const isSelected = selectedCardIdx === idx && revealedName;
              const gradient = CARD_ACCENTS[(idx + shuffleTick) % CARD_ACCENTS.length];
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isDrawing}
                  onClick={() => drawWinner(idx)}
                  className={`relative h-32 sm:h-36 rounded-2xl border p-4 flex flex-col items-center justify-center gap-2 transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'bg-[#171C36] border-[#F5B800] shadow-[0_0_32px_rgba(245,184,0,0.45)] scale-[1.03]'
                      : isDrawing
                      ? `bg-gradient-to-br ${gradient} border-white/30 animate-pulse`
                      : 'bg-[#12172B]/90 hover:bg-[#19203B] border-white/15 hover:border-[#06B6D4]/60 hover:-translate-y-1'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Gift className="w-6 h-6 text-[#F5B800]" />
                      <span className="font-display text-base sm:text-lg font-extrabold text-white text-center line-clamp-2">
                        {revealedName}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-[#F5B800]/50 bg-[#090B14]">
                        <img
                          src={hubConfig.avatarUrl}
                          alt="Mystery card"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-90"
                        />
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-slate-300">
                        CARD #{idx + 1}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Recent Bunotan Winners */}
          {recentWinners.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold">
                <Box className="w-3.5 h-3.5 text-[#06B6D4]" />
                Recent Bunot:
              </span>
              {recentWinners.map((name, i) => (
                <span
                  key={`${i}-${name}`}
                  className="font-medium text-slate-200"
                >
                  {i > 0 && <span className="text-slate-600 mr-2">·</span>}
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <WinnerModal
        winner={winner}
        gameLabel="Bunotan"
        onClose={handleCloseModal}
        onRemoveWinner={(name) => removeParticipantByName(name)}
      />
    </div>
  );
};

import React, { useState } from 'react';
import { Award, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';

interface Props {
  onCelebrateWinner?: (viewerName: string) => void;
}

export const ViewerLeaderboard: React.FC<Props> = ({ onCelebrateWinner }) => {
  const { leaderboard, awardViewerPoints, removeLeaderboardEntry, resetLeaderboard } = useHub();
  const [viewerName, setViewerName] = useState('');
  const [pointsAmount, setPointsAmount] = useState(10);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleAward = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = viewerName.trim();
    if (!cleaned) return;
    await awardViewerPoints(cleaned, pointsAmount);
    if (onCelebrateWinner) {
      onCelebrateWinner(cleaned);
    } else {
      audioEngine.playReveal();
    }
    setViewerName('');
  };

  return (
    <div className="bg-[#111528]/90 border border-white/10 rounded-2xl p-4 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#F5B800]" />
          <h3 className="font-display text-sm font-bold text-white">Viewer Points Leaderboard</h3>
        </div>
        {leaderboard.length > 0 && (
          confirmReset ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  await resetLeaderboard();
                  setConfirmReset(false);
                }}
                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 rounded bg-white/10 text-slate-300 text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              title="Reset leaderboard"
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )
        )}
      </div>

      {/* Award Points Form */}
      <form onSubmit={handleAward} className="space-y-2">
        <input
          type="text"
          value={viewerName}
          onChange={(e) => setViewerName(e.target.value)}
          placeholder="Chat winner name..."
          maxLength={40}
          className="w-full rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <div className="flex items-center gap-1.5">
          {[10, 25, 50].map((pts) => (
            <button
              key={pts}
              type="button"
              onClick={() => setPointsAmount(pts)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border transition-colors cursor-pointer ${
                pointsAmount === pts
                  ? 'bg-[#F5B800]/20 border-[#F5B800] text-[#FDE047]'
                  : 'bg-[#181E35] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              +{pts}
            </button>
          ))}
          <button
            type="submit"
            disabled={!viewerName.trim()}
            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#F5B800] hover:bg-[#eab308] disabled:opacity-40 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Award</span>
          </button>
        </div>
      </form>

      {/* Standings List */}
      <div className="flex-1 min-h-[160px] max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
        {leaderboard.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl px-3">
            <Award className="w-5 h-5 text-slate-500 mx-auto mb-1.5" />
            Award points to chat viewers who guess correctly!
          </div>
        ) : (
          leaderboard.map((entry, idx) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#181E35]/80 border border-white/5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`font-mono-tabular font-bold w-5 text-center ${
                    idx === 0
                      ? 'text-[#F5B800]'
                      : idx === 1
                      ? 'text-slate-200'
                      : idx === 2
                      ? 'text-amber-500'
                      : 'text-slate-500'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="text-slate-100 font-semibold truncate">{entry.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-tabular font-bold text-[#06B6D4]">
                  {entry.points} pts
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void awardViewerPoints(entry.name, 10);
                    onCelebrateWinner?.(entry.name);
                  }}
                  title="Add +10 points & Celebrate"
                  className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-[#F5B800]/20 text-[#F5B800] font-mono-tabular text-[11px] cursor-pointer"
                >
                  +10
                </button>
                <button
                  type="button"
                  onClick={() => void removeLeaderboardEntry(entry.id)}
                  aria-label={`Remove ${entry.name} from leaderboard`}
                  className="p-1 rounded text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

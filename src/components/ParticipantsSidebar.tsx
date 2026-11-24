import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';

export const ParticipantsSidebar: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    participants,
    addParticipantsFromText,
    shuffleParticipants,
    clearParticipants,
    removeParticipantAt,
    loadSampleParticipants,
    autoRemoveWinner,
    setAutoRemoveWinner,
  } = useHub();

  const [bulkText, setBulkText] = useState('');
  const [filterText, setFilterText] = useState('');

  const handleAdd = () => {
    if (!bulkText.trim()) return;
    addParticipantsFromText(bulkText);
    setBulkText('');
  };

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const mapped = participants.map((name, index) => ({ name, index }));
    if (!q) return mapped;
    return mapped.filter((item) => item.name.toLowerCase().includes(q));
  }, [participants, filterText]);

  const displayedEntries = filteredEntries.slice(0, 250);
  const hiddenCount = Math.max(0, filteredEntries.length - displayedEntries.length);

  if (!sidebarOpen) return null;

  return (
    <aside
      aria-label="Sulatan ng Pangalan"
      className="w-full lg:w-[340px] xl:w-[365px] shrink-0 bg-[#101426]/92 backdrop-blur-xl border border-white/10 rounded-2xl p-4 flex flex-col gap-3.5 max-h-[calc(100vh-185px)] shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#06B6D4] shrink-0" />
            <h2 className="font-display text-base font-bold text-white truncate">
              Sulatan ng Pangalan
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Total Entries:{' '}
            <span className="font-mono-tabular font-bold text-[#F5B800]">
              {participants.length}
            </span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span>Synced to Roleta, Duck Race &amp; Bunotan</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          title="Collapse sidebar"
          aria-label="Collapse participants sidebar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bulk Paste / Quick Add */}
      <div className="space-y-2">
        <textarea
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          rows={3}
          placeholder="Paste unlimited names here (one per line or comma-separated)..."
          className="w-full rounded-xl bg-[#090B14]/90 border border-white/15 focus:border-[#06B6D4] focus:outline-none px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 resize-y"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAdd}
            disabled={!bulkText.trim()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#06B6D4] hover:bg-[#0891B2] disabled:opacity-40 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Names</span>
          </button>
          <button
            type="button"
            onClick={shuffleParticipants}
            disabled={participants.length < 2}
            title="Shuffle list"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#1A2038] hover:bg-[#232B4A] disabled:opacity-40 border border-white/10 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#F5B800]" />
            <span>Shuffle</span>
          </button>
          <button
            type="button"
            onClick={clearParticipants}
            disabled={participants.length === 0}
            title="Clear all names"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Auto-Remove Winner Toggle */}
      <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0E1A]/80 border border-white/10 cursor-pointer select-none">
        <div className="flex items-center gap-2 text-xs text-slate-200">
          <UserMinus className="w-3.5 h-3.5 text-[#F5B800] shrink-0" />
          <span>Auto-remove winner after round</span>
        </div>
        <input
          type="checkbox"
          checked={autoRemoveWinner}
          onChange={(e) => setAutoRemoveWinner(e.target.checked)}
          className="w-4 h-4 accent-[#FF0033] cursor-pointer"
        />
      </label>

      {/* Filter */}
      {participants.length > 8 && (
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Search entries..."
          className="w-full rounded-lg bg-[#090B14]/70 border border-white/10 focus:border-[#06B6D4] focus:outline-none px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
        />
      )}

      {/* Participant List */}
      <div className="flex-1 min-h-[160px] overflow-y-auto pr-1 space-y-1">
        {participants.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 border border-dashed border-white/10 rounded-xl">
            <p className="text-xs text-slate-400 mb-3">
              No participants yet. Paste names above or use chat command{' '}
              <span className="font-mono-tabular text-[#06B6D4]">add Juan, Maria</span>.
            </p>
            <button
              type="button"
              onClick={loadSampleParticipants}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5B800]" />
              <span>Load Sample Viewers</span>
            </button>
          </div>
        ) : (
          <>
            {displayedEntries.map((item) => (
              <div
                key={`${item.index}-${item.name}`}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#161B2E]/70 hover:bg-[#1E2540] border border-white/5 text-xs group transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-tabular text-[11px] text-slate-500 w-7 shrink-0">
                    #{item.index + 1}
                  </span>
                  <span className="text-slate-100 font-medium truncate">{item.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeParticipantAt(item.index)}
                  aria-label={`Remove ${item.name}`}
                  className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {hiddenCount > 0 && (
              <p className="text-center text-[11px] text-slate-400 py-2 font-mono-tabular">
                + {hiddenCount} more entries ready in active game pool
              </p>
            )}
          </>
        )}
      </div>
    </aside>
  );
};

import React, { useState } from 'react';
import { Crown, Send, Terminal } from 'lucide-react';
import { useHub } from '../context/HubContext';

const QUICK_CHIPS = [
  { label: '/roleta', cmd: '/roleta' },
  { label: '/duck', cmd: '/duck' },
  { label: '/bunotan', cmd: '/bunotan' },
  { label: '/gartic', cmd: '/gartic' },
  { label: '/puzzle', cmd: '/puzzle' },
  { label: '/ball', cmd: '/ball' },
  { label: '/zombie', cmd: '/zombie' },
  { label: '/words', cmd: '/words' },
  { label: 'start', cmd: 'start' },
];

export const CommandBar: React.FC<{ onOpenAdminAuth: () => void }> = ({ onOpenAdminAuth }) => {
  const {
    setActiveGame,
    addParticipantsFromText,
    triggerActiveGameStart,
    commandLogs,
    pushCommandLog,
  } = useHub();

  const [input, setInput] = useState('');

  const executeCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    if (lower === '/roleta' || lower === 'roleta') {
      setActiveGame('roleta');
      pushCommandLog(trimmed, 'Switched stage to Roleta (Spin the Wheel).', 'success');
      return;
    }
    if (lower === '/duck' || lower === 'duck' || lower === 'duck race' || lower === '/duck race') {
      setActiveGame('duck');
      pushCommandLog(trimmed, 'Switched stage to Duck Race.', 'success');
      return;
    }
    if (lower === '/bunotan' || lower === 'bunotan' || lower === 'bunot' || lower === '/bunot') {
      setActiveGame('bunotan');
      pushCommandLog(trimmed, 'Switched stage to Bunotan (Raffle Box).', 'success');
      return;
    }
    if (lower === '/gartic' || lower === 'gartic') {
      setActiveGame('gartic');
      pushCommandLog(trimmed, 'Switched stage to Gartic on Stream.', 'success');
      return;
    }
    if (
      lower === '/puzzle' ||
      lower === 'puzzle' ||
      lower === 'picture puzzle' ||
      lower === '/hulaan' ||
      lower === 'hulaan'
    ) {
      setActiveGame('puzzle');
      pushCommandLog(trimmed, 'Switched stage to Picture Puzzle.', 'success');
      return;
    }
    if (
      lower === '/ball' ||
      lower === 'ball' ||
      lower === 'ball drop' ||
      lower === '/balldrop' ||
      lower === '/plinko' ||
      lower === 'plinko'
    ) {
      setActiveGame('ball');
      pushCommandLog(trimmed, 'Switched stage to Ball Drop (3D Plinko).', 'success');
      return;
    }
    if (
      lower === '/zombie' ||
      lower === 'zombie' ||
      lower === 'zombie attack' ||
      lower === '/pvz' ||
      lower === 'pvz'
    ) {
      setActiveGame('zombie');
      pushCommandLog(trimmed, 'Switched stage to Zombie Attack.', 'success');
      return;
    }
    if (lower === '/words' || lower === 'words') {
      setActiveGame('words');
      pushCommandLog(trimmed, 'Switched stage to Words on Stream.', 'success');
      return;
    }
    if (lower === 'start' || lower === 'spin' || lower === '/start' || lower === '/spin') {
      triggerActiveGameStart();
      pushCommandLog(trimmed, 'Triggered active game start!', 'success');
      return;
    }
    if (lower.startsWith('add ')) {
      const namesPayload = trimmed.slice(4).trim();
      const added = addParticipantsFromText(namesPayload);
      if (added > 0) {
        pushCommandLog(
          trimmed,
          `Added ${added} ${added === 1 ? 'participant' : 'participants'} to Sulatan ng Pangalan.`,
          'success'
        );
      } else {
        pushCommandLog(trimmed, 'Provide at least one name after "add".', 'warning');
      }
      return;
    }

    pushCommandLog(
      trimmed,
      'Unknown command. Try /roleta, /duck, /bunotan, /gartic, /puzzle, /ball, /words, "add Name1, Name2", or "start".',
      'warning'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeCommand(input);
    setInput('');
  };

  const latestLog = commandLogs[0];

  return (
    <section
      aria-label="Smart Chat-to-Play Command Bar"
      className="relative z-20 border-t border-white/10 bg-[#0B0E1A]/90 backdrop-blur-xl px-4 lg:px-6 py-2.5"
    >
      <div className="max-w-[1680px] mx-auto flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {/* Command Input */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 flex items-center">
            <Terminal className="w-4 h-4 text-[#06B6D4] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Type command: /roleta, /duck, /bunotan, /gartic, /puzzle, /ball, /zombie, /words, "add Juan, Maria", or "start"'
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#13182B] border border-white/15 focus:border-[#06B6D4] focus:outline-none text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#0891B2] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Run</span>
          </button>
        </form>

        {/* Quick-Action Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.cmd}
              type="button"
              onClick={() => executeCommand(chip.cmd)}
              className="px-2.5 py-1.5 rounded-lg bg-[#161B2E] hover:bg-[#1E2642] border border-white/10 hover:border-[#F5B800]/50 text-xs font-mono-tabular text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setInput('add ')}
            className="px-2.5 py-1.5 rounded-lg bg-[#161B2E] hover:bg-[#1E2642] border border-white/10 hover:border-[#06B6D4]/50 text-xs font-mono-tabular text-[#67E8F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            add [names]
          </button>
        </div>

        {/* Live Confirmation Status */}
        {latestLog && (
          <div
            className={`text-xs px-3 py-1.5 rounded-lg border truncate max-w-full lg:max-w-[300px] ${
              latestLog.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : latestLog.type === 'warning'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
            title={latestLog.message}
          >
            {latestLog.message}
          </div>
        )}

        {/* Subtle Secret Developer Super Admin Trigger */}
        <button
          type="button"
          onClick={onOpenAdminAuth}
          aria-label="Developer Admin Access"
          title="v2.5"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono-tabular text-slate-500/70 hover:text-[#F5B800] transition-colors shrink-0 self-end lg:self-center cursor-pointer"
        >
          <Crown className="w-3 h-3" />
          <span>v2.5</span>
        </button>
      </div>
    </section>
  );
};

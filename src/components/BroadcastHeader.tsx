import React from 'react';
import {
  Lock,
  Paintbrush,
  Palette,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { BG_THEMES, BgThemeId, DEFAULT_AVATAR_URL, DEFAULT_MASCOT_FACE_URL, GAME_TABS, MascotSize } from '../types';

interface Props {
  onOpenAuth: () => void;
  onOpenBranding: () => void;
}

const MASCOT_SIZES: { id: MascotSize; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Med' },
  { id: 'hidden', label: 'Hidden' },
];

export const BroadcastHeader: React.FC<Props> = ({ onOpenAuth, onOpenBranding }) => {
  const {
    hubConfig,
    activeGame,
    setActiveGame,
    bgTheme,
    setBgTheme,
    muted,
    toggleMute,
    sidebarOpen,
    setSidebarOpen,
    participants,
    isSuperAdmin,
    canCustomizeBranding,
    mascotSize,
    setMascotSize,
    toggleMascotEnabled,
  } = useHub();

  const mascotVisible = mascotSize !== 'hidden';

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0E1A]/92 backdrop-blur-xl shadow-[0_6px_30px_rgba(0,0,0,0.45)]">
      <div className="max-w-[1680px] mx-auto px-4 lg:px-6 py-3 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
        {/* Brand Zone: Circular YouTube Avatar inside animated YouTube-red & gold ring + Channel Title */}
        <div className="flex items-center gap-3.5 shrink-0">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full animate-ring-spin"
              style={{
                background:
                  'conic-gradient(from 0deg, #FF0033, #F5B800, #FF0033, #06B6D4, #F5B800, #FF0033)',
                padding: '2.5px',
              }}
            >
              <div className="w-full h-full rounded-full bg-[#090B14]" />
            </div>
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-slate-900 border border-white/20">
              <img
                src={hubConfig.avatarUrl}
                alt={`${hubConfig.channelName} avatar`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_URL;
                }}
              />
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap truncate max-w-[210px] sm:max-w-xs">
                {hubConfig.channelName}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
              <Youtube className="w-3.5 h-3.5 text-[#FF0033] shrink-0" />
              <span className="font-medium text-[#F5B800]">Official Livestream Game Hub</span>
            </div>
          </div>
        </div>

        {/* Universal Quick-Switch Game Buttons */}
        <nav
          aria-label="Stream Games"
          className="flex items-center gap-1.5 bg-[#12172A]/95 border border-[#F5B800]/25 p-1 rounded-xl overflow-x-auto max-w-full shadow-[0_0_24px_rgba(6,182,212,0.12)]"
        >
          {GAME_TABS.map((tab) => {
            const isActive = activeGame === tab.id;
            const isLocked = hubConfig.lockedGames[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGame(tab.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#FF0033] to-[#D90429] border-[#F5B800]/70 text-white shadow-[0_0_20px_rgba(255,0,51,0.55)]'
                    : 'border-transparent text-slate-200 hover:text-white hover:bg-white/10 hover:border-[#06B6D4]/45 hover:shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                }`}
              >
                <span>{tab.label}</span>
                {isLocked && (
                  <Lock className="w-3.5 h-3.5 text-[#F5B800] shrink-0" aria-label="Locked tier" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Studio Controls & Host Mascot Quick Switch */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Background Theme Switcher */}
          <label className="flex items-center gap-1.5 bg-[#12172A] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer hover:border-[#06B6D4]/50 transition-colors">
            <Palette className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
            <span className="sr-only">Background Theme</span>
            <select
              value={bgTheme}
              onChange={(e) => setBgTheme(e.target.value as BgThemeId)}
              className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer"
              aria-label="Background Theme"
            >
              {BG_THEMES.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0F1322] text-slate-100">
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          {/* Host Avatar Quick ON/OFF + Size Switcher */}
          <div className="flex items-center gap-1 bg-[#12172A] border border-white/10 rounded-lg p-1">
            <button
              type="button"
              onClick={toggleMascotEnabled}
              title={mascotVisible ? 'Hide Host Avatar Mascot' : 'Show Host Avatar Mascot'}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mascotVisible
                  ? 'bg-[#FF0033]/20 border border-[#FF0033]/50 text-[#FDE047]'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <img
                src={hubConfig.mascotFaceUrl || DEFAULT_MASCOT_FACE_URL}
                alt=""
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded-full object-cover object-top"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_URL;
                }}
              />
              {mascotVisible ? (
                <UserCheck className="w-3 h-3 text-[#F5B800]" />
              ) : (
                <UserX className="w-3 h-3 text-slate-400" />
              )}
              <span>Host Avatar: {mascotVisible ? 'ON' : 'OFF'}</span>
            </button>

            <div className="hidden sm:flex items-center gap-0.5 pl-1 border-l border-white/10">
              {MASCOT_SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setMascotSize(s.id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                    mascotSize === s.id
                      ? 'bg-[#F5B800] text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Mute Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            aria-label={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            className={`p-2 rounded-lg border transition-colors cursor-pointer ${
              muted
                ? 'bg-red-500/15 border-red-500/40 text-red-300'
                : 'bg-[#12172A] border-white/10 text-slate-200 hover:border-[#F5B800]/50'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#F5B800]" />}
          </button>

          {/* Customize Branding (Super Admin Only) */}
          {canCustomizeBranding && (
            <button
              type="button"
              onClick={onOpenBranding}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5B800]/15 border border-[#F5B800]/40 text-[#F5B800] hover:bg-[#F5B800]/25 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Branding</span>
            </button>
          )}

          {/* Collapsible Participants Sidebar Toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sidebarOpen
                ? 'bg-[#06B6D4]/15 border-[#06B6D4]/50 text-[#67E8F9]'
                : 'bg-[#12172A] border-white/10 text-slate-200 hover:border-white/25'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Entries</span>
            <span className="font-mono-tabular text-[#F5B800]">{participants.length}</span>
          </button>

          {/* Super Admin Account Chip (only shown when Developer Super Admin is signed in) */}
          {isSuperAdmin && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-[#8B5CF6]/20 border-[#A78BFA]/50 text-white hover:bg-[#8B5CF6]/30 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F5B800]" />
              <span>Super Admin</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

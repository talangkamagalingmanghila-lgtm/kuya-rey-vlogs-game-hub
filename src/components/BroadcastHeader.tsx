import React, { useEffect, useRef, useState } from 'react';
import {
  Expand,
  Image as ImageIcon,
  Lock,
  Maximize,
  Mic,
  Minimize,
  Music,
  Paintbrush,
  Palette,
  Play,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserCheck,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  BG_THEMES,
  BgThemeId,
  DEFAULT_AVATAR_URL,
  DEFAULT_MASCOT_FACE_URL,
  GAME_TABS,
  MascotSize,
} from '../types';
import { audioEngine } from '../utils/audioEngine';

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
    bgmEnabled,
    toggleBgm,
    bgmVolume,
    setBgmVolume,
    customBgmName,
    uploadCustomBgm,
    clearCustomBgm,
    customCongratsVoiceName,
    uploadCustomCongratsVoice,
    clearCustomCongratsVoice,
    winnerCutoutUrl,
    isCustomWinnerCutout,
    uploadWinnerCutout,
    resetWinnerCutout,
    sidebarOpen,
    setSidebarOpen,
    fullBoardMode,
    toggleFullBoardMode,
    participants,
    isSuperAdmin,
    canCustomizeBranding,
    mascotSize,
    setMascotSize,
    toggleMascotEnabled,
  } = useHub();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const congratsFileInputRef = useRef<HTMLInputElement | null>(null);
  const cutoutFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioMenuRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [winnerAudioMenuOpen, setWinnerAudioMenuOpen] = useState(false);

  useEffect(() => {
    const syncFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  useEffect(() => {
    if (!winnerAudioMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (audioMenuRef.current && !audioMenuRef.current.contains(e.target as Node)) {
        setWinnerAudioMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [winnerAudioMenuOpen]);

  const toggleBrowserFullscreen = async () => {
    audioEngine.playBrushPop(1.05);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback if iframe blocks Fullscreen API: toggle Full Board mode instead
      toggleFullBoardMode();
    }
  };

  const handleUploadBgmChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadCustomBgm(file);
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadCongratsChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadCustomCongratsVoice(file);
      audioEngine.playBrushPop(1.12);
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadCutoutChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const mascotVisible = mascotSize !== 'hidden';

  if (fullBoardMode) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0E1A]/94 backdrop-blur-xl shadow-[0_6px_30px_rgba(0,0,0,0.45)]">
      <div className="max-w-[1680px] mx-auto px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Brand Zone: Circular YouTube Avatar inside animated YouTube-red & gold ring + Channel Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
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
            <div className="relative w-9 h-9 rounded-full overflow-hidden bg-slate-900 border border-white/20">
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
            <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap truncate max-w-[190px] sm:max-w-[230px]">
              {hubConfig.channelName}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
              <Youtube className="w-3.5 h-3.5 text-[#FF0033] shrink-0" />
              <span className="font-medium text-[#F5B800]">Official Livestream Game Hub</span>
            </div>
          </div>
        </div>

        {/* Universal Quick-Switch Game Buttons */}
        <nav
          aria-label="Stream Games"
          className="flex items-center gap-1 bg-[#12172A]/95 border border-[#F5B800]/25 p-1 rounded-xl overflow-x-auto max-w-full shadow-[0_0_24px_rgba(6,182,212,0.12)]"
        >
          {GAME_TABS.map((tab) => {
            const isActive = activeGame === tab.id;
            const isLocked = Boolean(hubConfig.lockedGames[tab.id]);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  audioEngine.playBrushPop(1.0);
                  setActiveGame(tab.id);
                }}
                className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#FF0033] to-[#D90429] border-[#F5B800]/70 text-white shadow-[0_0_20px_rgba(255,0,51,0.55)]'
                    : 'border-transparent text-slate-200 hover:text-white hover:bg-white/10 hover:border-[#06B6D4]/45'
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

        {/* Studio Controls: Theme, Host Avatar, Built-in BGM + Volume + Upload MP3, Master SFX, Entries, Full Board, Full Screen */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {/* Background Theme Switcher */}
          <label className="flex items-center gap-1.5 bg-[#12172A] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 cursor-pointer hover:border-[#06B6D4]/50 transition-colors">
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
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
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
              <span className="hidden 2xl:inline">Avatar:</span>
              <span>{mascotVisible ? 'ON' : 'OFF'}</span>
            </button>

            <div className="hidden md:flex items-center gap-0.5 pl-1 border-l border-white/10">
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

          {/* Built-In BGM On/Off + Volume Slider + Custom MP3 + Winner Congrats Voice + Master SFX Mute */}
          <div
            ref={audioMenuRef}
            className="relative flex items-center gap-1.5 bg-[#12172A] border border-white/10 rounded-lg px-2 py-1"
          >
            <button
              type="button"
              onClick={toggleBgm}
              title={
                bgmEnabled
                  ? `Turn Off BGM (${customBgmName || 'Built-In Game Show Loop'})`
                  : 'Turn On Built-In Game Show BGM'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                bgmEnabled
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : 'bg-white/5 border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5 shrink-0" />
              <span>BGM {bgmEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(bgmVolume * 100)}
              onChange={(e) => setBgmVolume(Number(e.target.value) / 100)}
              aria-label="BGM Volume"
              title={`BGM Volume: ${Math.round(bgmVolume * 100)}%`}
              className="w-16 sm:w-20 accent-[#F5B800] cursor-pointer h-1.5"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/*"
              onChange={handleUploadBgmChange}
              className="hidden"
            />
            <input
              ref={congratsFileInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/*"
              onChange={handleUploadCongratsChange}
              className="hidden"
            />
            <input
              ref={cutoutFileInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg,image/*"
              onChange={handleUploadCutoutChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={
                customBgmName
                  ? `Custom BGM: ${customBgmName} (Click to replace)`
                  : 'Upload Custom MP3 Background Music'
              }
              className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                customBgmName
                  ? 'bg-[#06B6D4]/20 text-[#67E8F9] border border-[#06B6D4]/40'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Upload className="w-3 h-3 shrink-0" />
              <span className="hidden xl:inline">MP3</span>
            </button>

            {customBgmName && (
              <button
                type="button"
                onClick={clearCustomBgm}
                title="Switch back to built-in game-show BGM"
                aria-label="Revert to built-in BGM"
                className="p-0.5 rounded text-slate-400 hover:text-red-300 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            <div className="w-px h-4 bg-white/10" />

            {/* Winner Congrats Voice MP3 & Host Cutout Popover Trigger */}
            <button
              type="button"
              onClick={() => {
                audioEngine.playBrushPop(1.06);
                setWinnerAudioMenuOpen((prev) => !prev);
              }}
              title="Winner Voice ('Congrats! Ang swerte mo naman!') & Host Cutout Settings"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                winnerAudioMenuOpen || customCongratsVoiceName || isCustomWinnerCutout
                  ? 'bg-[#F5B800]/20 border border-[#F5B800]/50 text-[#FDE047]'
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Congrats MP3</span>
            </button>

            <div className="w-px h-4 bg-white/10" />

            {/* Master SFX Mute/Unmute Toggle */}
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute Game Sound Effects (SFX)' : 'Mute Game Sound Effects (SFX)'}
              aria-label={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                muted
                  ? 'bg-red-500/20 border border-red-500/45 text-red-300'
                  : 'text-[#FDE047] hover:bg-white/10 border border-transparent'
              }`}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#F5B800] shrink-0" />
              )}
              <span>SFX</span>
            </button>

            {/* Popover: Custom Congrats MP3 & Host Winner Cutout PNG */}
            {winnerAudioMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 rounded-2xl bg-[#0D1224] border border-[#F5B800]/40 shadow-[0_18px_50px_rgba(0,0,0,0.75)] p-3.5 space-y-3.5">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-display text-xs font-extrabold text-[#FDE047] uppercase tracking-wider">
                    Winner Reveal Audio &amp; Photo
                  </span>
                  <button
                    type="button"
                    onClick={() => setWinnerAudioMenuOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Custom Congrats Voice MP3 */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white">
                      Congrats Voice (&quot;Ang swerte mo naman!&quot;)
                    </span>
                    <button
                      type="button"
                      onClick={() => audioEngine.announceTagalogCongrats(undefined, 0)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Test</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {customCongratsVoiceName
                      ? `Custom MP3: ${customCongratsVoiceName}`
                      : 'Using built-in Tagalog Web Speech voice'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => congratsFileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#06B6D4]/20 hover:bg-[#06B6D4]/30 border border-[#06B6D4]/45 text-[#67E8F9] text-[11px] font-bold cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload Custom Congrats MP3</span>
                    </button>
                    {customCongratsVoiceName && (
                      <button
                        type="button"
                        onClick={clearCustomCongratsVoice}
                        title="Revert to built-in Tagalog voice"
                        className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Host Winner Cutout PNG */}
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white">
                      Host Winner Cutout Photo
                    </span>
                    <img
                      src={winnerCutoutUrl}
                      alt="Host cutout preview"
                      className="w-8 h-10 object-contain rounded bg-white/5 border border-white/10"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => cutoutFileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5B800]/15 hover:bg-[#F5B800]/25 border border-[#F5B800]/45 text-[#FDE047] text-[11px] font-bold cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Upload Custom Cutout PNG</span>
                    </button>
                    {isCustomWinnerCutout && (
                      <button
                        type="button"
                        onClick={resetWinnerCutout}
                        title="Reset to default Kuya Rey cutout"
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Customize Branding (Super Admin Only) */}
          {canCustomizeBranding && (
            <button
              type="button"
              onClick={onOpenBranding}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5B800]/15 border border-[#F5B800]/40 text-[#F5B800] hover:bg-[#F5B800]/25 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Branding</span>
            </button>
          )}

          {/* Collapsible Participants Sidebar Toggle (Entries Counter) */}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sidebarOpen
                ? 'bg-[#06B6D4]/15 border-[#06B6D4]/50 text-[#67E8F9]'
                : 'bg-[#12172A] border-white/10 text-slate-200 hover:border-white/25'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Entries</span>
            <span className="font-mono-tabular text-[#F5B800] font-bold">{participants.length}</span>
          </button>

          {/* Full Board Mode (Pure Stage, hides sidebar/header/command bar) */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playBrushPop(1.08);
              toggleFullBoardMode();
            }}
            title="Expand active game to 100% Full Board broadcast mode (ESC to exit)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#12172A] hover:bg-[#1B2340] border border-[#F5B800]/35 text-[#FDE047] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Expand className="w-3.5 h-3.5 shrink-0" />
            <span>Full Board</span>
          </button>

          {/* Browser Full Screen API Toggle */}
          <button
            type="button"
            onClick={() => void toggleBrowserFullscreen()}
            title={isFullscreen ? 'Exit Full Screen' : 'Enter Browser Full Screen'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFullscreen
                ? 'bg-[#FF0033]/20 border-[#FF0033]/55 text-red-200'
                : 'bg-[#12172A] hover:bg-[#1B2340] border-white/15 text-slate-200'
            }`}
          >
            {isFullscreen ? (
              <Minimize className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit FS' : 'Full Screen'}</span>
          </button>

          {/* Super Admin Account Chip */}
          {isSuperAdmin && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border bg-[#8B5CF6]/20 border-[#A78BFA]/50 text-white hover:bg-[#8B5CF6]/30 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F5B800]" />
              <span>Admin</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

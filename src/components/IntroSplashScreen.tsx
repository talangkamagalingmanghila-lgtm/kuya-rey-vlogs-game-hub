import React, { useEffect, useState } from 'react';
import { Play, Sparkles, Youtube } from 'lucide-react';
import { STORAGE_KEYS, useHub } from '../context/HubContext';
import { audioEngine } from '../utils/audioEngine';
import { fireGoldenIntroConfetti } from '../utils/confetti';

export const IntroSplashScreen: React.FC = () => {
  const {
    authReady,
    isSuperAdmin,
    hubConfig,
    localVoiceoverUrl,
    setSuperAdminPanelOpen,
    startBgmOnHubEnter,
  } = useHub();

  // Skip intro splash on accidental refresh within the same live tab session so progress resumes seamlessly
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.SESSION_ENTERED) === '1';
    } catch {
      return false;
    }
  });
  const [celebrating, setCelebrating] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  // If the logged-in user is Super Admin, skip the splash screen and open Super Admin Panel directly
  useEffect(() => {
    if (authReady && isSuperAdmin) {
      setDismissed(true);
      setSuperAdminPanelOpen(true);
    }
  }, [authReady, isSuperAdmin, setSuperAdminPanelOpen]);

  // Wait briefly for initial auth state so Super Admin never sees a splash flash
  if (!authReady || isSuperAdmin || dismissed) return null;

  const handleEnter = () => {
    if (celebrating) return;
    setCelebrating(true);

    const voiceSource = hubConfig.welcomeVoiceUrl || localVoiceoverUrl;
    audioEngine.playIntroFanfare();
    audioEngine.announceWelcome(hubConfig.channelName, voiceSource);
    fireGoldenIntroConfetti();

    // Auto-start game-show BGM softly right after user enters Stream Hub
    startBgmOnHubEnter();

    setTimeout(() => {
      setFadingOut(true);
    }, 1850);

    setTimeout(() => {
      setDismissed(true);
    }, 2350);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stream Hub Welcome Screen"
      className={`fixed inset-0 z-50 flex items-center justify-center p-6 overflow-hidden transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 45%, rgba(255, 0, 51, 0.22) 0%, rgba(16, 20, 38, 0.96) 52%, rgba(7, 9, 19, 0.99) 100%)',
        backdropFilter: 'blur(18px)',
      }}
    >
      {/* Expanding Neon Shockwaves on Click */}
      {celebrating && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
          <div className="absolute w-72 h-72 rounded-full border-4 border-[#F5B800] shadow-[0_0_60px_rgba(245,184,0,0.9)] animate-shockwave" />
          <div
            className="absolute w-72 h-72 rounded-full border-4 border-[#FF0033] shadow-[0_0_60px_rgba(255,0,51,0.9)] animate-shockwave"
            style={{ animationDelay: '0.16s' }}
          />
          <div
            className="absolute w-72 h-72 rounded-full border-4 border-[#06B6D4] shadow-[0_0_60px_rgba(6,182,212,0.9)] animate-shockwave"
            style={{ animationDelay: '0.32s' }}
          />
        </div>
      )}

      {!celebrating ? (
        <div className="relative z-10 max-w-lg w-full flex flex-col items-center text-center gap-6">
          {/* Glowing Animated YouTube-Red & Gold Profile Ring */}
          <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full animate-ring-spin shadow-[0_0_50px_rgba(255,0,51,0.55)]"
              style={{
                background:
                  'conic-gradient(from 0deg, #FF0033, #F5B800, #06B6D4, #F5B800, #FF0033)',
                padding: '4px',
              }}
            >
              <div className="w-full h-full rounded-full bg-[#090B14]" />
            </div>
            <div className="relative w-[132px] h-[132px] sm:w-[162px] sm:h-[162px] rounded-full overflow-hidden border-2 border-white/20 bg-[#090B14]">
              <img
                src={hubConfig.avatarUrl}
                alt={`${hubConfig.channelName} profile`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/assets/kuya_rey_avatar.png';
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5B800] tracking-wide">
              <Youtube className="w-4 h-4 text-[#FF0033]" />
              <span>Official Livestream Game Hub</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              {hubConfig.channelName}
            </h1>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Roleta, Duck Race, Bunotan, Gartic &amp; Words on Stream ready for broadcast.
            </p>
          </div>

          <button
            type="button"
            onClick={handleEnter}
            className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-[#FF0033] via-[#F5B800] to-[#FF0033] bg-[length:200%_auto] hover:bg-right text-white font-display text-base sm:text-lg font-extrabold tracking-wide shadow-[0_0_40px_rgba(245,184,0,0.55)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">ENTER STREAM HUB</span>
            <Sparkles className="w-5 h-5 text-[#FDE047]" />
          </button>
        </div>
      ) : (
        /* Bold 3D Zooming Welcome Text */
        <div className="relative z-20 text-center px-4 animate-welcome-3d">
          <p className="font-display text-sm sm:text-lg font-bold tracking-[0.28em] text-[#06B6D4] uppercase mb-2 drop-shadow-[0_0_14px_rgba(6,182,212,0.85)]">
            Live Broadcast Ready
          </p>
          <h2
            className="font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-[#FEF08A] via-[#F5B800] to-[#FF0033]"
            style={{
              filter:
                'drop-shadow(0 8px 0 rgba(127, 29, 29, 0.9)) drop-shadow(0 0 38px rgba(245, 184, 0, 0.75))',
            }}
          >
            WELCOME {hubConfig.channelName.toUpperCase()}!
          </h2>
        </div>
      )}
    </div>
  );
};

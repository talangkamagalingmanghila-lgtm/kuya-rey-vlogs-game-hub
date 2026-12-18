import React, { useEffect, useState } from 'react';
import { Lock, Megaphone, Minimize2, Shield } from 'lucide-react';
import { HubProvider, useHub } from './context/HubContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AnimatedBackground } from './components/AnimatedBackground';
import { BroadcastHeader } from './components/BroadcastHeader';
import { ParticipantsSidebar } from './components/ParticipantsSidebar';
import { CommandBar } from './components/CommandBar';
import { AuthModal } from './components/AuthModal';
import { BrandingModal } from './components/BrandingModal';
import { FaceOverlayBackdrop } from './components/FaceOverlayBackdrop';
import { HostMascot } from './components/HostMascot';
import { IntroSplashScreen } from './components/IntroSplashScreen';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import { RoletaGame } from './games/RoletaGame';
import { DuckRaceGame } from './games/DuckRaceGame';
import { BunotanGame } from './games/BunotanGame';
import { GarticGame } from './games/GarticGame';
import { PicturePuzzleGame } from './games/PicturePuzzleGame';
import { BallDropGame } from './games/BallDropGame';
import { ZombieAttackGame } from './games/ZombieAttackGame';
import { WordsGame } from './games/WordsGame';
import { GAME_TABS } from './types';
import { audioEngine } from './utils/audioEngine';

const GameStageRouter: React.FC<{ onOpenAuth: () => void }> = ({ onOpenAuth }) => {
  const { activeGame, hubConfig, isSuperAdmin } = useHub();
  const isLocked = Boolean(hubConfig.lockedGames[activeGame]) && !isSuperAdmin;
  const activeMeta = GAME_TABS.find((t) => t.id === activeGame);

  if (isLocked) {
    return (
      <div className="flex-1 min-h-[440px] flex flex-col items-center justify-center text-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-[#F5B800]/15 border border-[#F5B800]/40 flex items-center justify-center mb-4">
          <Lock className="w-8 h-8 text-[#F5B800]" />
        </div>
        <h2 className="font-display text-2xl font-extrabold text-white mb-2">
          {activeMeta?.label} — Upgraded Tier
        </h2>
        <p className="text-sm text-slate-300 max-w-md mb-5">
          This mini-game is currently paused or gated by the Super Admin. Switch to any active
          game above to continue streaming.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
        >
          <Shield className="w-4 h-4" />
          <span>Super Admin Sign-In</span>
        </button>
      </div>
    );
  }

  switch (activeGame) {
    case 'roleta':
      return <RoletaGame />;
    case 'duck':
      return <DuckRaceGame />;
    case 'bunotan':
      return <BunotanGame />;
    case 'gartic':
      return <GarticGame />;
    case 'puzzle':
      return <PicturePuzzleGame />;
    case 'ball':
      return <BallDropGame />;
    case 'zombie':
      return <ZombieAttackGame />;
    case 'words':
      return <WordsGame />;
    default:
      return <RoletaGame />;
  }
};

const HubLayout: React.FC = () => {
  const {
    activeGame,
    bgTheme,
    hubConfig,
    authReady,
    isSuperAdmin,
    fullBoardMode,
    setFullBoardMode,
    brandingModalOpen,
    setBrandingModalOpen,
    setSuperAdminPanelOpen,
  } = useHub();
  const [authOpen, setAuthOpen] = useState(false);

  // Support secret URL trigger: /?admin=true
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true') {
      if (isSuperAdmin) {
        setSuperAdminPanelOpen(true);
      } else {
        setAuthOpen(true);
      }
    }
  }, [authReady, isSuperAdmin, setSuperAdminPanelOpen]);

  const is3DGame =
    activeGame === 'roleta' ||
    activeGame === 'duck' ||
    activeGame === 'bunotan' ||
    activeGame === 'zombie';

  return (
    <div className="relative min-h-screen flex flex-col text-slate-100">
      <AnimatedBackground theme={bgTheme} activeGame={activeGame} />
      <FaceOverlayBackdrop />

      <BroadcastHeader
        onOpenAuth={() => setAuthOpen(true)}
        onOpenBranding={() => setBrandingModalOpen(true)}
      />

      {/* Super Admin Live Announcement Strip (hidden in pure-stage Full Board mode) */}
      {hubConfig.announcement && !fullBoardMode && (
        <div className="relative z-20 bg-gradient-to-r from-[#FF0033]/25 via-[#8B5CF6]/25 to-[#06B6D4]/25 border-b border-[#F5B800]/40 px-4 py-2">
          <div className="max-w-[1680px] mx-auto flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#FDE047]">
            <Megaphone className="w-4 h-4 text-[#FF0033] shrink-0" />
            <span className="truncate">{hubConfig.announcement}</span>
          </div>
        </div>
      )}

      {/* Floating Exit Full Board Button (GPU-composited, zero backdrop-filter over WebGL) */}
      {fullBoardMode && (
        <button
          type="button"
          onClick={() => {
            audioEngine.playBrushPop(0.95);
            setFullBoardMode(false);
          }}
          style={{ transform: 'translate3d(0, 0, 0)' }}
          className="fixed top-3 right-3 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#090B14]/95 hover:bg-[#171E38] border border-[#F5B800]/65 text-[#FDE047] text-xs font-extrabold shadow-[0_8px_28px_rgba(0,0,0,0.6)] transition-transform duration-150 hover:scale-105 cursor-pointer"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Exit Full Board (ESC)</span>
        </button>
      )}

      {/* Main Broadcast Stage + Collapsible Sidebar */}
      <main
        className={`relative z-10 flex-1 w-full mx-auto flex flex-col lg:flex-row items-stretch gap-4 min-h-0 ${
          fullBoardMode ? 'max-w-none p-3 sm:p-4 min-h-screen' : 'max-w-[1680px] px-4 lg:px-6 py-4'
        }`}
      >
        <section
          aria-label="Active Game Stage"
          className={`flex-1 min-w-0 border border-white/10 rounded-2xl p-4 sm:p-6 shadow-[0_14px_50px_rgba(0,0,0,0.45)] flex flex-col ${
            is3DGame ? 'bg-[#0C1022]/88' : 'bg-[#101426]/78 backdrop-blur-xl'
          }`}
        >
          <GameStageRouter onOpenAuth={() => setAuthOpen(true)} />
        </section>

        <ParticipantsSidebar />
      </main>

      {!fullBoardMode && <CommandBar onOpenAdminAuth={() => setAuthOpen(true)} />}

      <HostMascot />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <BrandingModal open={brandingModalOpen} onClose={() => setBrandingModalOpen(false)} />
      <SuperAdminPanel />
      <IntroSplashScreen />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <HubProvider>
        <HubLayout />
      </HubProvider>
    </ErrorBoundary>
  );
}

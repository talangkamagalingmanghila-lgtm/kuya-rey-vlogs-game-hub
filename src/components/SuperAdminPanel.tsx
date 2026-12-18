import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Megaphone,
  Paintbrush,
  RotateCcw,
  Shield,
  Unlock,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { GAME_TABS } from '../types';

export const SuperAdminPanel: React.FC = () => {
  const {
    isSuperAdmin,
    hubConfig,
    superAdminPanelOpen,
    setSuperAdminPanelOpen,
    setBrandingModalOpen,
    toggleGameLock,
    pushAnnouncement,
    resetOwnership,
  } = useHub();

  const [announcementDraft, setAnnouncementDraft] = useState(hubConfig.announcement || '');
  const [confirmResetOwner, setConfirmResetOwner] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!isSuperAdmin) return null;

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await pushAnnouncement(announcementDraft);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-20 left-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#141129]/95 backdrop-blur-xl border border-[#8B5CF6]/60 shadow-[0_14px_50px_rgba(139,92,246,0.35)] overflow-hidden">
      <button
        type="button"
        onClick={() => setSuperAdminPanelOpen(!superAdminPanelOpen)}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-gradient-to-r from-[#8B5CF6]/25 to-[#FF0033]/20 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#F5B800]" />
          <span className="font-display text-xs sm:text-sm font-bold text-white">
            Super Admin Control Panel
          </span>
        </div>
        {superAdminPanelOpen ? (
          <ChevronDown className="w-4 h-4 text-slate-300" />
        ) : (
          <ChevronUp className="w-4 h-4 text-slate-300" />
        )}
      </button>

      {superAdminPanelOpen && (
        <div className="p-4 space-y-4 max-h-[65vh] overflow-y-auto text-xs">
          {/* Global Branding, Voiceover & Host Mascot Trigger */}
          <div className="p-3 rounded-xl bg-[#090B14]/85 border border-[#F5B800]/35 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src={hubConfig.avatarUrl}
                alt={hubConfig.channelName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#F5B800]"
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white truncate">{hubConfig.channelName}</p>
                <p className="text-[11px] text-slate-400">Synced globally to Firestore</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBrandingModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#F5B800] hover:bg-[#eab308] text-slate-950 font-extrabold transition-colors cursor-pointer"
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Edit Avatar, Voice &amp; Host Mascot</span>
            </button>
          </div>

          {/* Game Tier Locks */}
          <div className="space-y-2">
            <p className="font-semibold text-slate-300">Game Access Tier (Free vs. Upgraded)</p>
            <div className="space-y-1.5">
              {GAME_TABS.filter((g) => g.id !== 'puzzle' && g.id !== 'ball' && g.id !== 'zombie').map((game) => {
                const locked = Boolean(hubConfig.lockedGames[game.id]);
                return (
                  <div
                    key={game.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#090B14]/80 border border-white/10"
                  >
                    <span className="text-slate-100 font-medium">{game.label}</span>
                    <button
                      type="button"
                      onClick={() => void toggleGameLock(game.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold text-[11px] transition-colors cursor-pointer ${
                        locked
                          ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300'
                          : 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                      }`}
                    >
                      {locked ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Upgraded (Locked)</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3 h-3" />
                          <span>Free (Open)</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Announcement */}
          <form onSubmit={handlePublishAnnouncement} className="space-y-2">
            <label className="flex items-center gap-1.5 font-semibold text-slate-300">
              <Megaphone className="w-3.5 h-3.5 text-[#06B6D4]" />
              <span>Push Broadcast Announcement</span>
            </label>
            <input
              type="text"
              value={announcementDraft}
              onChange={(e) => setAnnouncementDraft(e.target.value)}
              maxLength={280}
              placeholder="Live notice for all hosts..."
              className="w-full rounded-lg bg-[#090B14] border border-white/15 px-2.5 py-1.5 text-xs text-white focus:border-[#06B6D4] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 font-bold cursor-pointer"
              >
                Push Banner
              </button>
              {hubConfig.announcement && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setAnnouncementDraft('');
                    try {
                      await pushAnnouncement('');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          {/* Ownership Reset */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between text-slate-300">
              <span>Current Owner:</span>
              <span className="font-mono-tabular text-[#F5B800] truncate max-w-[170px]">
                {hubConfig.ownerUid ? hubConfig.ownerName || hubConfig.ownerUid : 'Unclaimed'}
              </span>
            </div>

            {confirmResetOwner ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await resetOwnership();
                      setConfirmResetOwner(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                >
                  Confirm Reset Owner
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOwner(false)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!hubConfig.ownerUid}
                onClick={() => setConfirmResetOwner(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 border border-red-500/40 text-red-200 font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Site Ownership</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

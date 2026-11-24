import React, { useState } from 'react';
import { LogOut, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useHub } from '../context/HubContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<Props> = ({ open, onClose }) => {
  const { user, hubConfig, isSuperAdmin, loginWithGoogle, logout, setSuperAdminPanelOpen } =
    useHub();
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const { claimedOwnership } = await loginWithGoogle();
      if (claimedOwnership) {
        setSuperAdminPanelOpen(true);
        setStatusMessage('Developer Super Admin verified. Control Panel unlocked!');
      } else {
        setErrorMessage(
          'Access restricted: Only the authorized Developer Super Admin Google account can modify global hub settings.'
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await logout();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Developer Super Admin Access"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
    >
      <div className="relative max-w-md w-full rounded-2xl bg-[#12162A] border border-[#8B5CF6]/45 p-6 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close admin login modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <img
            src={hubConfig.avatarUrl}
            alt={hubConfig.channelName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border-2 border-[#8B5CF6]"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Developer Super Admin
            </h2>
            <p className="text-xs text-slate-400">
              Restricted Admin Console · Global Branding &amp; Game Control
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#090B14] border border-white/10 p-3.5 text-xs text-slate-300 leading-relaxed">
          Kuya Rey Vlogs and viewers enter the Game Hub directly in one click with no login.
          This portal is strictly for the Developer Super Admin to update global branding, voiceover,
          host mascot photo, announcements, and game access tiers.
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-3 text-xs text-red-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#8B5CF6]/30 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-[#A78BFA]" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white truncate">
                  {user.displayName || 'Google Account'}
                </p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
                <p
                  className={`text-[11px] font-semibold mt-0.5 ${
                    isSuperAdmin ? 'text-[#F5B800]' : 'text-red-300'
                  }`}
                >
                  {isSuperAdmin
                    ? 'Developer Super Admin Active'
                    : 'Not Authorized for Admin Controls'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-bold transition-colors shadow-lg disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>{loading ? 'Verifying Admin...' : 'Super Admin Google Sign-In'}</span>
          </button>
        )}
      </div>
    </div>
  );
};

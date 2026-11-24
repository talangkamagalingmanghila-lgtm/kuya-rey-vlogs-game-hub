import React, { useEffect, useState } from 'react';
import {
  ImagePlus,
  Mic,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Smile,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  DEFAULT_AVATAR_URL,
  DEFAULT_BANNER_URL,
  DEFAULT_CHANNEL_NAME,
  DEFAULT_FACE_OVERLAY_OPACITY,
  DEFAULT_FACE_OVERLAY_URL,
  DEFAULT_MASCOT_CROP,
  DEFAULT_MASCOT_FACE_URL,
  MascotFaceCrop,
  MascotSize,
} from '../types';
import { audioEngine } from '../utils/audioEngine';
import { MascotHeadCutout } from './HostMascot';

interface Props {
  open: boolean;
  onClose: () => void;
}

function compressImageFile(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/webp', 0.85));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export const BrandingModal: React.FC<Props> = ({ open, onClose }) => {
  const {
    hubConfig,
    localVoiceoverUrl,
    updateBranding,
    canCustomizeBranding,
    mascotSize,
    setMascotSize,
    mascotCorner,
    setMascotCorner,
  } = useHub();

  const [channelName, setChannelName] = useState(hubConfig.channelName);
  const [avatarUrl, setAvatarUrl] = useState(hubConfig.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(hubConfig.bannerUrl);
  const [faceOverlayUrl, setFaceOverlayUrl] = useState(hubConfig.faceOverlayUrl);
  const [faceOverlayOpacity, setFaceOverlayOpacity] = useState(hubConfig.faceOverlayOpacity);
  const [mascotFaceUrl, setMascotFaceUrl] = useState(
    hubConfig.mascotFaceUrl || DEFAULT_MASCOT_FACE_URL
  );
  const [mascotCrop, setMascotCrop] = useState<MascotFaceCrop>(
    hubConfig.mascotCrop || DEFAULT_MASCOT_CROP
  );
  const [welcomeVoiceUrl, setWelcomeVoiceUrl] = useState(
    hubConfig.welcomeVoiceUrl || localVoiceoverUrl || ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setChannelName(hubConfig.channelName);
      setAvatarUrl(hubConfig.avatarUrl);
      setBannerUrl(hubConfig.bannerUrl);
      setFaceOverlayUrl(hubConfig.faceOverlayUrl || DEFAULT_FACE_OVERLAY_URL);
      setFaceOverlayOpacity(hubConfig.faceOverlayOpacity ?? DEFAULT_FACE_OVERLAY_OPACITY);
      setMascotFaceUrl(hubConfig.mascotFaceUrl || DEFAULT_MASCOT_FACE_URL);
      setMascotCrop(hubConfig.mascotCrop || DEFAULT_MASCOT_CROP);
      setWelcomeVoiceUrl(hubConfig.welcomeVoiceUrl || localVoiceoverUrl || '');
      setError(null);
    }
  }, [open, hubConfig, localVoiceoverUrl]);

  if (!open || !canCustomizeBranding) return null;

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'avatar' | 'banner' | 'face' | 'mascot'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed =
        target === 'avatar'
          ? await compressImageFile(file, 320, 320)
          : target === 'banner'
          ? await compressImageFile(file, 1024, 260)
          : target === 'mascot'
          ? await compressImageFile(file, 480, 480)
          : await compressImageFile(file, 640, 820);
      if (target === 'avatar') setAvatarUrl(compressed);
      else if (target === 'banner') setBannerUrl(compressed);
      else if (target === 'mascot') {
        setMascotFaceUrl(compressed);
        setMascotCrop({ zoom: 1.25, x: 50, y: 28 });
      } else setFaceOverlayUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleVoiceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 3.5 * 1024 * 1024) {
      setError('Audio file must be under 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setWelcomeVoiceUrl(String(reader.result || ''));
    };
    reader.onerror = () => {
      setError('Failed to read audio file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateBranding({
        channelName,
        avatarUrl,
        bannerUrl,
        faceOverlayUrl,
        faceOverlayOpacity,
        mascotFaceUrl,
        mascotCrop,
        welcomeVoiceUrl,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Channel Branding"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
    >
      <div className="relative max-w-xl w-full rounded-2xl bg-[#12162A] border border-[#F5B800]/40 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close branding modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="font-display text-xl font-bold text-white mb-1">
          Customize Channel Branding &amp; Mascot
        </h2>
        <p className="text-xs text-slate-400 mb-5">
          Updates sync globally to Firestore for the header, Roleta hub, 3D Duck Race arch,
          background overlay, and animated corner Host Mascot.
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Live Preview Strip */}
          <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#090B14]">
            <img
              src={bannerUrl || DEFAULT_BANNER_URL}
              alt="Channel banner preview"
              referrerPolicy="no-referrer"
              className="w-full h-24 object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = DEFAULT_BANNER_URL;
              }}
            />
            <div className="px-4 py-2.5 flex items-center gap-3 bg-[#090B14]/90">
              <img
                src={avatarUrl || DEFAULT_AVATAR_URL}
                alt="Channel avatar preview"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#FF0033] -mt-7 bg-[#090B14]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_URL;
                }}
              />
              <span className="font-display font-bold text-white text-sm truncate">
                {channelName || DEFAULT_CHANNEL_NAME}
              </span>
            </div>
          </div>

          {/* Channel Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-200">Channel Name</label>
            <input
              type="text"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              maxLength={60}
              required
              className="w-full rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-sm text-white"
            />
          </div>

          {/* Avatar URL + File Upload */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200">
                YouTube Profile Avatar (URL or PNG/JPG)
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 text-[#67E8F9] text-[11px] font-semibold cursor-pointer hover:bg-[#06B6D4]/25">
                <Upload className="w-3 h-3" />
                <span>Upload PNG/JPG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileUpload(e, 'avatar')}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://... or upload image"
              className="w-full rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs text-slate-200 font-mono-tabular"
            />
          </div>

          {/* Banner URL + File Upload */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200">
                Channel Banner (URL or PNG/JPG)
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 text-[#C4B5FD] text-[11px] font-semibold cursor-pointer hover:bg-[#8B5CF6]/25">
                <ImagePlus className="w-3 h-3" />
                <span>Upload PNG/JPG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileUpload(e, 'banner')}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="https://... or upload banner"
              className="w-full rounded-xl bg-[#090B14] border border-white/15 focus:border-[#F5B800] focus:outline-none px-3 py-2 text-xs text-slate-200 font-mono-tabular"
            />
          </div>

          {/* Animated Host Mascot Face Cutout + Circular Head Crop Adjuster */}
          <div className="rounded-xl bg-[#090B14]/85 border border-[#FF0033]/35 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Smile className="w-4 h-4 text-[#FF0033]" />
                <span className="text-xs font-semibold text-slate-100">
                  Animated Host Mascot Face Cutout
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FF0033]/20 border border-[#FF0033]/50 text-red-200 text-[11px] font-semibold cursor-pointer hover:bg-[#FF0033]/30">
                <Upload className="w-3 h-3" />
                <span>Upload Host Face Photo (PNG/JPG)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileUpload(e, 'mascot')}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Live Circular Head + Collar Preview */}
              <div className="relative w-24 h-24 rounded-xl bg-[#12162A] border border-white/10 flex flex-col items-center justify-center shrink-0 overflow-hidden pt-1">
                <MascotHeadCutout
                  faceUrl={mascotFaceUrl}
                  crop={mascotCrop}
                  channelName={channelName || DEFAULT_CHANNEL_NAME}
                  sizePx={68}
                />
                <div className="w-16 h-4 rounded-t-xl bg-gradient-to-r from-[#1E293B] via-[#FF0033]/70 to-[#1E293B] border-t-2 border-[#F5B800] -mt-1.5" />
              </div>

              {/* Circular / Head Crop Sliders */}
              <div className="flex-1 w-full space-y-2 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 w-16">Zoom</span>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={mascotCrop.zoom}
                    onChange={(e) =>
                      setMascotCrop((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#FF0033] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] font-bold text-[#F5B800] w-10 text-right">
                    {mascotCrop.zoom.toFixed(2)}x
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 w-16">Left / Right</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={mascotCrop.x}
                    onChange={(e) =>
                      setMascotCrop((prev) => ({ ...prev, x: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#06B6D4] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] font-bold text-slate-200 w-10 text-right">
                    {mascotCrop.x}%
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-300 w-16">Up / Down</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={mascotCrop.y}
                    onChange={(e) =>
                      setMascotCrop((prev) => ({ ...prev, y: Number(e.target.value) }))
                    }
                    className="flex-1 accent-[#06B6D4] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] font-bold text-slate-200 w-10 text-right">
                    {mascotCrop.y}%
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  <button
                    type="button"
                    onClick={() => setMascotCrop(DEFAULT_MASCOT_CROP)}
                    className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Reset Crop
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMascotFaceUrl(faceOverlayUrl || DEFAULT_MASCOT_FACE_URL);
                      setMascotCrop(DEFAULT_MASCOT_CROP);
                    }}
                    className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Match Overlay Photo
                  </button>
                </div>
              </div>
            </div>

            {/* Corner & Size Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Corner:</span>
                {(['bottom-left', 'bottom-right'] as const).map((corner) => (
                  <button
                    key={corner}
                    type="button"
                    onClick={() => setMascotCorner(corner)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      mascotCorner === corner
                        ? 'bg-[#06B6D4] text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {corner === 'bottom-left' ? 'Bottom Left' : 'Bottom Right'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Size:</span>
                {(['small', 'medium', 'hidden'] as MascotSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setMascotSize(s)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold capitalize cursor-pointer ${
                      mascotSize === s
                        ? 'bg-[#F5B800] text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Face / Channel Photo Background Overlay + Opacity Slider */}
          <div className="rounded-xl bg-[#090B14]/85 border border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#F5B800]" />
                <span className="text-xs font-semibold text-slate-100">
                  Background Face Overlay (Transparent PNG / Photo)
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5B800]/15 border border-[#F5B800]/40 text-[#FDE047] text-[11px] font-semibold cursor-pointer hover:bg-[#F5B800]/25">
                <Upload className="w-3 h-3" />
                <span>Upload PNG/JPG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileUpload(e, 'face')}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-14 rounded-lg bg-[#12162A] border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={faceOverlayUrl || DEFAULT_FACE_OVERLAY_URL}
                  alt="Face overlay preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                  style={{ opacity: Math.max(0.25, faceOverlayOpacity / 40) }}
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <input
                  type="text"
                  value={faceOverlayUrl}
                  onChange={(e) => setFaceOverlayUrl(e.target.value)}
                  placeholder="https://... or upload transparent PNG"
                  className="w-full rounded-lg bg-[#12162A] border border-white/15 focus:border-[#F5B800] focus:outline-none px-2.5 py-1.5 text-xs text-slate-200 font-mono-tabular"
                />
                <div className="flex items-center gap-3">
                  <Sliders className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                  <label
                    htmlFor="face-opacity-slider"
                    className="text-[11px] text-slate-300 whitespace-nowrap"
                  >
                    Face Overlay Opacity:
                  </label>
                  <input
                    id="face-opacity-slider"
                    type="range"
                    min={0}
                    max={40}
                    step={1}
                    value={faceOverlayOpacity}
                    onChange={(e) => setFaceOverlayOpacity(Number(e.target.value))}
                    className="flex-1 accent-[#F5B800] cursor-pointer"
                  />
                  <span className="font-mono-tabular text-xs font-bold text-[#F5B800] w-9 text-right">
                    {faceOverlayOpacity}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Custom Welcome Voiceover (MP3 / WAV) */}
          <div className="rounded-xl bg-[#090B14]/85 border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#06B6D4]" />
                <span className="text-xs font-semibold text-slate-100">
                  Intro Welcome Voiceover (MP3 / WAV or Browser Voice)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.announceWelcome(channelName || DEFAULT_CHANNEL_NAME, welcomeVoiceUrl)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>Test</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/40 text-[#67E8F9] text-[11px] font-semibold cursor-pointer hover:bg-[#06B6D4]/25">
                  <Upload className="w-3 h-3" />
                  <span>Upload MP3/WAV</span>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/mp3,audio/*"
                    onChange={handleVoiceUpload}
                    className="hidden"
                  />
                </label>
                {welcomeVoiceUrl && (
                  <button
                    type="button"
                    onClick={() => setWelcomeVoiceUrl('')}
                    title="Clear custom voiceover and use browser voice"
                    className="p-1 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <input
              type="text"
              value={
                welcomeVoiceUrl.startsWith('data:')
                  ? 'Custom uploaded audio clip ready'
                  : welcomeVoiceUrl
              }
              onChange={(e) => setWelcomeVoiceUrl(e.target.value)}
              readOnly={welcomeVoiceUrl.startsWith('data:')}
              placeholder="Leave empty for browser voice, or paste MP3/WAV URL..."
              className="w-full rounded-lg bg-[#12162A] border border-white/15 focus:border-[#06B6D4] focus:outline-none px-2.5 py-1.5 text-xs text-slate-200 font-mono-tabular"
            />
          </div>

          {error && (
            <p className="text-xs text-red-300 bg-red-500/15 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setChannelName(DEFAULT_CHANNEL_NAME);
                setAvatarUrl(DEFAULT_AVATAR_URL);
                setBannerUrl(DEFAULT_BANNER_URL);
                setFaceOverlayUrl(DEFAULT_FACE_OVERLAY_URL);
                setFaceOverlayOpacity(DEFAULT_FACE_OVERLAY_OPACITY);
                setMascotFaceUrl(DEFAULT_MASCOT_FACE_URL);
                setMascotCrop(DEFAULT_MASCOT_CROP);
                setWelcomeVoiceUrl('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Kuya Rey Defaults</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5B800] hover:bg-[#eab308] text-slate-950 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Branding'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

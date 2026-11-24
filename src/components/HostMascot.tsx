import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  DEFAULT_AVATAR_URL,
  DEFAULT_MASCOT_CROP,
  DEFAULT_MASCOT_FACE_URL,
  MascotFaceCrop,
} from '../types';

export const MascotHeadCutout: React.FC<{
  faceUrl: string;
  crop: MascotFaceCrop;
  channelName: string;
  sizePx?: number;
  cheering?: boolean;
}> = ({ faceUrl, crop, channelName, sizePx = 76, cheering = false }) => {
  const safeCrop = crop || DEFAULT_MASCOT_CROP;
  return (
    <div
      style={{ width: sizePx, height: sizePx }}
      className={`relative rounded-full p-[3px] shadow-[0_6px_22px_rgba(255,0,51,0.5)] ${
        cheering
          ? 'bg-gradient-to-tr from-[#F5B800] via-[#FF0033] to-[#06B6D4]'
          : 'bg-gradient-to-tr from-[#FF0033] via-[#F5B800] to-[#FF0033]'
      }`}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-[#12162A] border-2 border-[#090B14]">
        <img
          src={faceUrl || DEFAULT_MASCOT_FACE_URL}
          alt={`${channelName} host face`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          style={{
            objectPosition: `${safeCrop.x}% ${safeCrop.y}%`,
            transform: `scale(${safeCrop.zoom})`,
            transformOrigin: `${safeCrop.x}% ${safeCrop.y}%`,
          }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_URL;
          }}
        />
      </div>
    </div>
  );
};

export const HostMascot: React.FC = () => {
  const {
    hubConfig,
    mascotSize,
    mascotCorner,
    mascotCheerEvent,
  } = useHub();

  const [cheering, setCheering] = useState(false);
  const [cheerWinner, setCheerWinner] = useState('');

  useEffect(() => {
    if (!mascotCheerEvent) return;
    setCheering(true);
    setCheerWinner(mascotCheerEvent.winnerName);

    const timer = window.setTimeout(() => {
      setCheering(false);
    }, 4200);

    return () => window.clearTimeout(timer);
  }, [mascotCheerEvent]);

  if (mascotSize === 'hidden') return null;

  const isSmall = mascotSize === 'small';
  const isRight = mascotCorner === 'bottom-right';
  const faceUrl = hubConfig.mascotFaceUrl || hubConfig.faceOverlayUrl || DEFAULT_MASCOT_FACE_URL;
  const crop = hubConfig.mascotCrop || DEFAULT_MASCOT_CROP;

  return (
    <div
      aria-hidden="true"
      className={`fixed bottom-[70px] z-20 pointer-events-none select-none transition-all duration-300 ${
        isRight ? 'right-2 sm:right-4' : 'left-2 sm:left-4'
      }`}
    >
      <div
        className={`relative transition-transform duration-300 ${
          isSmall
            ? `scale-[0.68] sm:scale-[0.74] ${isRight ? 'origin-bottom-right' : 'origin-bottom-left'}`
            : `scale-[0.86] sm:scale-100 ${isRight ? 'origin-bottom-right' : 'origin-bottom-left'}`
        }`}
      >
        {/* Excited Victory Cheer Speech Bubble */}
        {cheering && (
          <div
            className={`animate-mascot-bubble-pop absolute -top-11 ${
              isRight ? 'right-2' : 'left-2'
            } whitespace-nowrap px-3 py-1.5 rounded-2xl bg-gradient-to-r from-[#F5B800] via-[#FDE047] to-[#F5B800] text-slate-950 font-display text-xs font-extrabold shadow-[0_8px_24px_rgba(245,184,0,0.55)] border-2 border-white flex items-center gap-1.5`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF0033] shrink-0" />
            <span>
              {cheerWinner ? `CONGRATS ${cheerWinner.slice(0, 14).toUpperCase()}!` : 'WINNER CHEER!'}
            </span>
          </div>
        )}

        {/* Character Container (Breathing Idle OR Victory Jump) */}
        <div
          className={`relative w-[156px] h-[192px] ${
            cheering ? 'animate-mascot-cheer-jump' : 'animate-mascot-breathe'
          }`}
        >
          {/* Ground Studio Spotlight Shadow */}
          <div
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-28 h-5 rounded-full"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(245,184,0,0.42) 0%, rgba(255,0,51,0.22) 45%, rgba(0,0,0,0) 75%)',
            }}
          />

          {/* SVG Stylized Host Torso, Blazer, Pointing & Waving Arms */}
          <svg
            viewBox="0 0 180 210"
            className={`w-full h-full overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)] ${
              isRight ? '-scale-x-100' : ''
            }`}
          >
            <defs>
              <linearGradient id="krvBlazerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="55%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#31102F" />
              </linearGradient>
              <linearGradient id="krvLapelGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FF0033" />
                <stop offset="100%" stopColor="#991B1B" />
              </linearGradient>
              <linearGradient id="krvSkinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F5C49E" />
                <stop offset="100%" stopColor="#DDA074" />
              </linearGradient>
            </defs>

            {/* Left Arm (Waving Arm — Outer side) */}
            <g
              style={{ transformOrigin: '54px 124px' }}
              className={cheering ? 'animate-mascot-cheer-wave' : 'animate-mascot-wave'}
            >
              {/* Blazer Sleeve */}
              <path
                d="M56 116 C38 112, 24 98, 20 76 L35 72 C39 90, 48 98, 60 104 Z"
                fill="url(#krvBlazerGrad)"
                stroke="#F5B800"
                strokeWidth="2"
              />
              {/* Cuff */}
              <rect
                x="18"
                y="70"
                width="18"
                height="7"
                rx="3"
                transform="rotate(-12 27 73)"
                fill="#F8FAFC"
              />
              {/* Friendly Waving Hand */}
              <g transform="translate(15, 50)">
                <ellipse cx="11" cy="14" rx="9" ry="10" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="1.2" />
                <rect x="2" y="2" width="4" height="11" rx="2" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="0.9" />
                <rect x="7" y="0" width="4" height="12" rx="2" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="0.9" />
                <rect x="12" y="1" width="4" height="11" rx="2" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="0.9" />
                <rect x="17" y="5" width="3.8" height="9" rx="1.9" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="0.9" />
              </g>
            </g>

            {/* Right Arm (Pointing / Cheering toward Game Stage — Inner side) */}
            <g
              style={{ transformOrigin: '126px 124px' }}
              className={cheering ? 'animate-mascot-cheer-arm-alt' : 'animate-mascot-point'}
            >
              <path
                d="M124 114 C142 114, 156 106, 166 94 L158 82 C148 92, 138 98, 122 100 Z"
                fill="url(#krvBlazerGrad)"
                stroke="#F5B800"
                strokeWidth="2"
              />
              {/* Cuff */}
              <rect
                x="156"
                y="80"
                width="8"
                height="16"
                rx="3"
                transform="rotate(42 160 88)"
                fill="#F8FAFC"
              />
              {/* Pointing / Welcoming Hand */}
              <g transform="translate(157, 72)">
                <ellipse cx="8" cy="12" rx="8" ry="7.5" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="1.2" />
                <rect x="10" y="6" width="13" height="4.5" rx="2.2" transform="rotate(-14 10 8)" fill="url(#krvSkinGrad)" stroke="#9A5B37" strokeWidth="0.9" />
              </g>
            </g>

            {/* Neck */}
            <rect x="79" y="92" width="22" height="22" rx="8" fill="url(#krvSkinGrad)" />

            {/* Host Torso / Tailored Stream Blazer */}
            <path
              d="M52 114 C52 104, 68 100, 90 100 C112 100, 128 104, 128 114 L135 196 C135 201, 130 204, 124 204 L56 204 C50 204, 45 201, 45 196 Z"
              fill="url(#krvBlazerGrad)"
              stroke="#F5B800"
              strokeWidth="2.4"
            />

            {/* White Collared Shirt V-Neck */}
            <polygon points="73,102 107,102 90,158" fill="#F8FAFC" />

            {/* YouTube Red Tie / Ascot Accent */}
            <polygon points="86,112 94,112 96,154 90,162 84,154" fill="url(#krvLapelGrad)" />
            <circle cx="90" cy="112" r="5" fill="#F5B800" stroke="#090B14" strokeWidth="1.2" />

            {/* Blazer Lapels */}
            <polygon points="73,102 58,116 74,152 88,158" fill="url(#krvLapelGrad)" opacity="0.9" />
            <polygon points="107,102 122,116 106,152 92,158" fill="url(#krvLapelGrad)" opacity="0.9" />

            {/* Broadcast Lapel Mic */}
            <circle cx="108" cy="134" r="3.6" fill="#06B6D4" stroke="#090B14" strokeWidth="1" />

            {/* Gold Studio Belt / Trim */}
            <rect x="49" y="188" width="82" height="7" rx="3.5" fill="#F5B800" opacity="0.88" />
          </svg>

          {/* Animated Circular Head Cutout seated right atop neck/collar */}
          <div className="animate-mascot-nod absolute top-[10px] left-1/2 -translate-x-1/2 flex flex-col items-center">
            <MascotHeadCutout
              faceUrl={faceUrl}
              crop={crop}
              channelName={hubConfig.channelName}
              sizePx={76}
              cheering={cheering}
            />
          </div>

          {/* Small Host Nameplate Pill at Feet */}
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#090B14]/92 border border-[#F5B800]/60 shadow-md whitespace-nowrap">
            <span className="font-display text-[10px] font-extrabold tracking-wide text-[#FDE047]">
              {hubConfig.channelName.slice(0, 16)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

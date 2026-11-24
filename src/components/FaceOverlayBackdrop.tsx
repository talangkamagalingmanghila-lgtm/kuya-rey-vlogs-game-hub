import React from 'react';
import { useHub } from '../context/HubContext';
import { DEFAULT_FACE_OVERLAY_URL } from '../types';

export const FaceOverlayBackdrop: React.FC = () => {
  const { hubConfig } = useHub();
  const opacityPct = Math.max(0, Math.min(40, hubConfig.faceOverlayOpacity ?? 14));

  if (opacityPct <= 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none select-none flex items-end sm:items-center justify-center overflow-hidden"
    >
      <div
        className="relative w-[340px] sm:w-[480px] lg:w-[560px] max-w-[85vw] animate-float-slow flex items-center justify-center"
        style={{
          opacity: opacityPct / 100,
          maskImage:
            'radial-gradient(ellipse 85% 88% at 50% 44%, black 55%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 88% at 50% 44%, black 55%, transparent 100%)',
        }}
      >
        <img
          src={hubConfig.faceOverlayUrl || DEFAULT_FACE_OVERLAY_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-auto max-h-[80vh] object-contain drop-shadow-[0_0_45px_rgba(245,184,0,0.35)]"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = DEFAULT_FACE_OVERLAY_URL;
          }}
        />
      </div>
    </div>
  );
};

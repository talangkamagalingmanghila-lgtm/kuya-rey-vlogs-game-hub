import React from 'react';
import { Youtube } from 'lucide-react';
import { useHub } from '../context/HubContext';

export const CornerWatermark: React.FC = () => {
  const { hubConfig } = useHub();

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090B14]/85 border border-[#F5B800]/40 backdrop-blur-md shadow-lg pointer-events-none select-none">
      <img
        src={hubConfig.avatarUrl}
        alt={hubConfig.channelName}
        referrerPolicy="no-referrer"
        className="w-6 h-6 rounded-full object-cover border border-[#FF0033]"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = '/assets/kuya_rey_avatar.png';
        }}
      />
      <div className="flex items-center gap-1.5 text-xs">
        <Youtube className="w-3.5 h-3.5 text-[#FF0033]" />
        <span className="font-display font-bold text-white tracking-tight">
          {hubConfig.channelName}
        </span>
      </div>
    </div>
  );
};

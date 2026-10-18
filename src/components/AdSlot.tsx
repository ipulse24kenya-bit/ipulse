import React from 'react';
import { ExternalLink, Sparkles, TrendingUp, HelpCircle } from 'lucide-react';
import { AdUnit } from '../types';

interface AdSlotProps {
  ad: AdUnit;
  isMonetizationMode: boolean;
  onOpenAdvertiseModal: () => void;
  className?: string;
}

export const AdSlot: React.FC<AdSlotProps> = ({
  ad,
  isMonetizationMode,
  onOpenAdvertiseModal,
  className = ''
}) => {
  if (ad.slotType === 'leaderboard') {
    return (
      <div className={`relative transition-all duration-300 ${className} ${
        isMonetizationMode 
          ? 'ring-2 ring-emerald-500 rounded-lg p-1 bg-emerald-50/40 shadow-md shadow-emerald-500/10' 
          : ''
      }`}>
        {/* Monetization Inspector Overlay Badge */}
        {isMonetizationMode && (
          <div className="absolute -top-3 left-4 z-20 flex items-center gap-2 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            <TrendingUp className="w-3 h-3" />
            <span>Premium Top Leaderboard ({ad.cpm} • {ad.estimatedImpressions})</span>
            <button 
              onClick={onOpenAdvertiseModal}
              className="underline ml-1 hover:text-emerald-100"
            >
              Configure
            </button>
          </div>
        )}

        {/* Desktop Leaderboard (728x90 proportion) & Mobile Slim Banner (h-[60px] capped) */}
        <div className="w-full bg-gradient-to-r from-gray-900 via-slate-850 to-gray-900 text-white rounded-lg overflow-hidden shadow-xs border border-gray-800">
          <div className="flex items-center justify-between px-3 sm:px-6 h-[58px] sm:h-[84px] gap-3">
            {/* Sponsor info */}
            <div className="flex items-center gap-2.5 sm:gap-4 overflow-hidden">
              <div className="flex-shrink-0 bg-red-600 text-white font-extrabold text-[10px] sm:text-xs px-2 py-0.5 rounded uppercase tracking-wider">
                AD
              </div>
              <div className="truncate">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm text-white truncate">{ad.sponsorName}</span>
                  <span className="hidden md:inline-block w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span className="text-[11px] sm:text-xs text-gray-300 font-medium truncate hidden md:inline">
                    {ad.headline}
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs text-gray-400 truncate hidden sm:block">
                  {ad.tagline}
                </p>
                <p className="text-[10px] text-gray-300 truncate sm:hidden">
                  {ad.headline}
                </p>
              </div>
            </div>

            {/* Action CTA */}
            <div className="flex-shrink-0 flex items-center gap-2">
              <button
                onClick={onOpenAdvertiseModal}
                className="bg-red-600 hover:bg-red-700 text-white text-[11px] sm:text-xs font-bold px-3 sm:px-4 py-1.5 rounded-full transition-transform active:scale-95 shadow-sm whitespace-nowrap flex items-center gap-1"
              >
                <span>{ad.ctaText}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // IN-FEED NATIVE SPONSORED CARD
  return (
    <div className={`relative bg-white rounded-lg border border-gray-200 overflow-hidden group hover:shadow-md transition-all duration-300 ${className} ${
      isMonetizationMode ? 'ring-2 ring-emerald-500 bg-emerald-50/20' : ''
    }`}>
      {isMonetizationMode && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
          <TrendingUp className="w-3 h-3" />
          <span>In-Feed Native ({ad.cpm})</span>
        </div>
      )}

      {ad.imageUrl && (
        <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
          <img 
            src={ad.imageUrl} 
            alt={ad.headline}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
            Sponsored
          </div>
        </div>
      )}

      <div className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between text-[11px] text-gray-500 font-semibold mb-1.5">
          <span className="text-red-600 font-bold uppercase">{ad.sponsorName}</span>
          <span>Promoted Partner</span>
        </div>

        <h4 className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug group-hover:text-red-600 transition-colors">
          {ad.headline}
        </h4>

        <p className="text-xs text-gray-600 mt-1.5 line-clamp-2 leading-relaxed">
          {ad.tagline}
        </p>

        <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
          <span className="text-[11px] font-medium text-gray-400">Verified Sponsor</span>
          <button
            onClick={onOpenAdvertiseModal}
            className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
          >
            <span>{ad.ctaText}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, TrendingUp, Volume2, VolumeX } from 'lucide-react';
import { AdUnit, AdSlotConfig, AdSlotState } from '../types';
import { ADSENSE_CLIENT_ID, ensureAdSenseScript, hasLiveCreative, pushAdSenseUnit } from '../lib/adsense';
import { SHOW_TRAFFIC_ESTIMATES, isVideoUrl } from '../lib/advertising';
import { trackAdClick, trackAdImpressionOnce } from '../lib/analytics';

interface AdSlotProps {
  /** Styled placeholder copy, shown while awaiting AdSense approval / a direct booking. */
  ad: AdUnit;
  /** Live `ad_slots` row state for this position (see AdSlotState). */
  slot?: AdSlotState;
  isMonetizationMode: boolean;
  onOpenAdvertiseModal: () => void;
  className?: string;
  /** Layout proportion for `sidebar-banner` slots. */
  variant?: 'half-page' | 'box';
}

/** Google AdSense unit. Pushed once per mount (ref guard survives StrictMode's double effect). */
const AdSenseUnit: React.FC<{ slotId: string; format: 'horizontal' | 'auto' }> = ({ slotId, format }) => {
  const pushed = useRef(false);

  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    ensureAdSenseScript();
    pushAdSenseUnit();
  }, []);

  return (
    <ins
      className="adsbygoogle"
      style={{ display: 'block', width: '100%', height: '100%' }}
      data-ad-client={ADSENSE_CLIENT_ID}
      data-ad-slot={slotId}
      data-ad-format={format}
      data-full-width-responsive="true"
    />
  );
};

/** Direct-sold video creative: pauses off-screen, muted autoplay with sound toggle. */
const DirectVideoCreative: React.FC<{
  slot: AdSlotConfig;
  videoSrc: string;
  posterSrc?: string;
  mediaClassName: string;
}> = ({ slot, videoSrc, posterSrc, mediaClassName }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [videoSrc]);

  const videoEl = (
    <video
      ref={videoRef}
      src={videoSrc}
      poster={posterSrc}
      autoPlay
      muted={muted}
      loop
      playsInline
      preload="metadata"
      className={mediaClassName}
    />
  );

  return (
    <div className="relative">
      {slot.targetUrl ? (
        <a
          href={slot.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => trackAdClick(slot.slotKey, slot.sponsorName || slot.label, slot.sponsorName)}
          className="block"
        >
          {videoEl}
        </a>
      ) : (
        videoEl
      )}
      <button
        type="button"
        aria-label={muted ? 'Unmute ad video' : 'Mute ad video'}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMuted((m) => !m);
        }}
        className="absolute bottom-2 right-2 z-20 inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/75 text-white hover:bg-black transition-colors"
      >
        {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
};

/** Direct-sold creative: responsive desktop/mobile image or video linking out to the sponsor. */
const DirectCreative: React.FC<{ slot: AdSlotConfig; imageClassName: string }> = ({ slot, imageClassName }) => {
  const desktop = slot.desktopImageUrl || slot.mobileImageUrl || '';
  const mobile = slot.mobileImageUrl || slot.desktopImageUrl || '';

  if (isVideoUrl(desktop) || isVideoUrl(mobile)) {
    const videoSrc = isVideoUrl(desktop) ? desktop : mobile;
    const posterSrc = !isVideoUrl(mobile) ? mobile : !isVideoUrl(desktop) ? desktop : undefined;
    return <DirectVideoCreative slot={slot} videoSrc={videoSrc} posterSrc={posterSrc} mediaClassName={imageClassName} />;
  }

  const alt = slot.sponsorName ? `Sponsored by ${slot.sponsorName}` : 'Sponsored';

  const picture = (
    <picture>
      <source media="(max-width: 639px)" srcSet={mobile} />
      <img src={desktop} alt={alt} className={imageClassName} loading="lazy" />
    </picture>
  );

  if (!slot.targetUrl) return picture;
  return (
    <a
      href={slot.targetUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={() => trackAdClick(slot.slotKey, slot.sponsorName || slot.label, slot.sponsorName)}
      className="block"
    >
      {picture}
    </a>
  );
};

export const AdSlot: React.FC<AdSlotProps> = ({
  ad,
  slot,
  isMonetizationMode,
  onOpenAdvertiseModal,
  className = '',
  variant = 'box',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isLive = hasLiveCreative(slot);
  const isHidden = !isMonetizationMode && (slot === null || slot?.mode === 'hidden');

  useEffect(() => {
    const el = containerRef.current;
    if (isHidden || !isLive || !slot || !el) return;
    const label = slot.sponsorName || slot.label;

    if (typeof IntersectionObserver === 'undefined') {
      trackAdImpressionOnce(slot.slotKey, label, slot.sponsorName);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackAdImpressionOnce(slot.slotKey, label, slot.sponsorName);
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isHidden, isLive, slot]);

  // Query succeeded but slot is inactive (hidden / outside its schedule) → render nothing.
  if (isHidden) return null;

  const hasDirectCreative = isLive && slot?.mode === 'direct';
  const hasAdSense = isLive && slot?.mode === 'adsense';

  if (ad.slotType === 'leaderboard') {
    const rateText = SHOW_TRAFFIC_ESTIMATES
      ? `${ad.cpm} • ${ad.estimatedImpressions}`
      : ad.cpm.startsWith('KSh')
        ? ad.cpm
        : 'KSh 50,000/mo';
    return (
      <div
        ref={containerRef}
        className={`relative transition-all duration-300 ${className} ${
        isMonetizationMode
          ? 'ring-2 ring-emerald-500 rounded-lg p-1 bg-emerald-50/40 shadow-md shadow-emerald-500/10'
          : ''
      }`}>
        {/* Monetization Inspector Overlay Badge */}
        {isMonetizationMode && (
          <div className="absolute -top-3 left-4 z-20 flex items-center gap-2 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            <TrendingUp className="w-3 h-3" />
            <span>Leaderboard ({rateText})</span>
            <button
              onClick={onOpenAdvertiseModal}
              className="underline ml-1 hover:text-emerald-100"
            >
              Configure
            </button>
          </div>
        )}

        {hasDirectCreative && slot ? (
          <div className="relative max-w-[970px] mx-auto bg-gray-900 rounded-lg overflow-hidden shadow-xs border border-gray-800">
            <DirectCreative slot={slot} imageClassName="w-full aspect-[32/5] sm:aspect-[728/90] object-cover" />
            <span className="absolute top-1 left-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider pointer-events-none">
              AD
            </span>
          </div>
        ) : hasAdSense && slot?.adsenseSlotId ? (
          <div className="w-full min-h-[58px] sm:min-h-[84px] rounded-lg overflow-hidden">
            <AdSenseUnit slotId={slot.adsenseSlotId} format="horizontal" />
          </div>
        ) : (
        /* Desktop Leaderboard (728x90 proportion) & Mobile Slim Banner (h-[60px] capped) */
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
        )}
      </div>
    );
  }

  if (ad.slotType === 'sidebar-banner') {
    const aspectClass = variant === 'half-page' ? 'aspect-[6/5] lg:aspect-[1/2]' : 'aspect-[6/5]';
    const rateText = SHOW_TRAFFIC_ESTIMATES ? ad.cpm : 'KSh 40,000/mo';
    return (
      <div
        ref={containerRef}
        className={`relative bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs transition-all duration-300 ${className} ${
          isMonetizationMode ? 'ring-2 ring-emerald-500 bg-emerald-50/20' : ''
        }`}
      >
        {isMonetizationMode && (
          <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            <TrendingUp className="w-3 h-3" />
            <span>Side Rail ({rateText})</span>
          </div>
        )}

        {hasDirectCreative && slot ? (
          <div className="relative bg-gray-950">
            <DirectCreative slot={slot} imageClassName={`w-full ${aspectClass} object-cover`} />
            <span className="absolute top-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider pointer-events-none">
              AD
            </span>
          </div>
        ) : hasAdSense && slot?.adsenseSlotId ? (
          <div className="w-full min-h-[250px]">
            <AdSenseUnit slotId={slot.adsenseSlotId} format="auto" />
          </div>
        ) : (
          <div className={`p-5 bg-gradient-to-br from-gray-900 via-slate-900 to-gray-950 text-white flex flex-col justify-between gap-4 ${variant === 'half-page' ? 'min-h-[240px] lg:min-h-[380px]' : 'min-h-[220px]'}`}>
            <div className="space-y-2">
              <span className="inline-block bg-red-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">
                AD SPACE
              </span>
              <h4 className="font-serif font-bold text-base leading-snug text-white">{ad.headline}</h4>
              <p className="text-xs text-gray-300 leading-relaxed">{ad.tagline}</p>
            </div>
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-emerald-400">KSh 40,000 / mo</span>
              <button
                onClick={onOpenAdvertiseModal}
                className="bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 transition-transform active:scale-95"
              >
                <span>{ad.ctaText}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // IN-FEED NATIVE SPONSORED CARD
  return (
    <div
      ref={containerRef}
      className={`relative bg-white rounded-lg border border-gray-200 overflow-hidden group hover:shadow-md transition-all duration-300 ${className} ${
      isMonetizationMode ? 'ring-2 ring-emerald-500 bg-emerald-50/20' : ''
    }`}>
      {isMonetizationMode && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
          <TrendingUp className="w-3 h-3" />
          <span>In-Feed Native ({SHOW_TRAFFIC_ESTIMATES ? ad.cpm : 'KSh 30,000/mo'})</span>
        </div>
      )}

      {hasDirectCreative && slot ? (
        <div className="relative">
          <DirectCreative slot={slot} imageClassName="w-full aspect-[16/10] object-cover" />
          <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider pointer-events-none">
            Sponsored
          </div>
        </div>
      ) : hasAdSense && slot?.adsenseSlotId ? (
        <div className="w-full min-h-[250px]">
          <AdSenseUnit slotId={slot.adsenseSlotId} format="auto" />
        </div>
      ) : (
      <>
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
          <span className="text-[11px] font-medium text-gray-400">iPulse24 Ad Desk</span>
          <button
            onClick={onOpenAdvertiseModal}
            className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
          >
            <span>{ad.ctaText}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

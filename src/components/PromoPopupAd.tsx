import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AdSlotState } from '../types';
import { ADSENSE_CLIENT_ID, ensureAdSenseScript, hasLiveCreative, pushAdSenseUnit } from '../lib/adsense';
import { trackAdClick, trackAdImpressionOnce } from '../lib/analytics';

const DISMISS_KEY = 'ipulse24_promo_popup_dismissed';

interface PromoPopupAdProps {
  slot?: AdSlotState;
  /** Shifts up when the persistent bottom audio bar is open so controls never overlap. */
  offsetForAudioPlayer?: boolean;
}

/**
 * Unobtrusive, session-dismissible floating promo card controlled by `promo_popup`
 * in /admin -> Ads & Bookings. Stays hidden unless a live creative is active.
 */
export const PromoPopupAd: React.FC<PromoPopupAdProps> = ({ slot, offsetForAudioPlayer = false }) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [visible, setVisible] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);

  const isLive = hasLiveCreative(slot);

  useEffect(() => {
    if (!isLive || dismissed) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 2500);
    return () => window.clearTimeout(timer);
  }, [isLive, dismissed]);

  const dismiss = () => {
    setDismissed(true);
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore storage errors */
    }
  };

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  useEffect(() => {
    if (!visible || slot?.mode !== 'adsense' || !slot.adsenseSlotId) return;
    ensureAdSenseScript();
    pushAdSenseUnit();
  }, [visible, slot]);

  useEffect(() => {
    if (!visible || !isLive || !slot) return;
    const label = slot.sponsorName || slot.label;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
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
  }, [visible, isLive, slot]);

  if (!visible || !slot || !isLive) return null;

  const imageSrc = slot.desktopImageUrl || slot.mobileImageUrl || '';
  const alt = slot.sponsorName ? `Promotion by ${slot.sponsorName}` : 'Sponsored promotion';

  return (
    <aside
      ref={cardRef}
      aria-label="Sponsored promotion"
      className={`fixed right-3 sm:right-5 z-[65] w-[calc(100vw-1.5rem)] max-w-[310px] rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden transition-all ${
        offsetForAudioPlayer ? 'bottom-20' : 'bottom-4'
      }`}
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-950 text-white text-[10px] font-bold uppercase tracking-wider">
        <span>{slot.sponsorName || 'Sponsored'}</span>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close promotion"
          className="inline-flex items-center justify-center w-6 h-6 -mr-1 rounded-full text-gray-300 hover:text-white hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {slot.mode === 'direct' && imageSrc ? (
        slot.targetUrl ? (
          <a
            href={slot.targetUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAdClick(slot.slotKey, slot.sponsorName || slot.label, slot.sponsorName)}
            className="block bg-gray-100"
          >
            <img src={imageSrc} alt={alt} className="w-full aspect-[6/5] object-cover" loading="lazy" />
          </a>
        ) : (
          <div className="bg-gray-100">
            <img src={imageSrc} alt={alt} className="w-full aspect-[6/5] object-cover" loading="lazy" />
          </div>
        )
      ) : slot.mode === 'adsense' && slot.adsenseSlotId ? (
        <div className="p-2 min-h-[250px]">
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%', height: '250px' }}
            data-ad-client={ADSENSE_CLIENT_ID}
            data-ad-slot={slot.adsenseSlotId}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      ) : null}
    </aside>
  );
};

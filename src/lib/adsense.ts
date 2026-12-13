import type { AdSlotConfig, AdSlotState } from '../types';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const RAW_CLIENT_ID = (import.meta.env.VITE_ADSENSE_CLIENT_ID ?? '').trim();
/** The AdSense publisher id ("ca-pub-" + 16 digits), or '' while unset / still a placeholder. */
export const ADSENSE_CLIENT_ID = /^ca-pub-\d{16}$/.test(RAW_CLIENT_ID) ? RAW_CLIENT_ID : '';

/** True when a slot will render a real creative (direct image, or a configured AdSense unit) rather than the placeholder. */
export function hasLiveCreative(slot: AdSlotState): slot is AdSlotConfig {
  if (!slot) return false;
  if (slot.mode === 'direct') return Boolean(slot.desktopImageUrl || slot.mobileImageUrl);
  if (slot.mode === 'adsense') return Boolean(ADSENSE_CLIENT_ID && slot.adsenseSlotId);
  return false;
}

let scriptRequested = false;

/** Injects the AdSense loader script once (only when a client id is configured). */
export function ensureAdSenseScript(): void {
  if (!ADSENSE_CLIENT_ID || scriptRequested || typeof document === 'undefined') return;
  scriptRequested = true;
  // index.html already carries the loader when the id was set at build time (see vite.config.ts).
  if (document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    ADSENSE_CLIENT_ID
  )}`;
  script.crossOrigin = 'anonymous';
  document.head.appendChild(script);
}

/** Ask AdSense to fill the next unfilled <ins class="adsbygoogle"> on the page. */
export function pushAdSenseUnit(): void {
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch (err) {
    console.warn('[iPulse24] AdSense push failed', err);
  }
}

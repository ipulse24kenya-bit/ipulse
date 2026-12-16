import type { AdSlotKey } from '../types';

/* ------------------------------------------------------------------ */
/* Feature flags                                                       */
/* ------------------------------------------------------------------ */

/**
 * Impression / click estimates in the media kit and monetization inspector.
 * Hidden until we have ~6 months of real traffic data — flip to `true` to bring them back.
 */
export const SHOW_TRAFFIC_ESTIMATES = false;

/* ------------------------------------------------------------------ */
/* Fixed KES rate card                                                 */
/* ------------------------------------------------------------------ */

export type AdPackageId = 'leaderboard' | 'sidebar' | 'native' | 'multimedia';

export interface AdPackage {
  id: AdPackageId;
  name: string;
  description: string;
  /** Fixed monthly rate in KES (30-day month). */
  monthlyKes: number;
  /** Slots this package can be served in; the first free one is requested. */
  slotKeys: AdSlotKey[];
}

export const AD_PACKAGES: AdPackage[] = [
  {
    id: 'leaderboard',
    name: 'Top Leaderboard',
    description: 'Top banner on every page (desktop + mobile)',
    monthlyKes: 50_000,
    slotKeys: ['top_banner'],
  },
  {
    id: 'multimedia',
    name: 'Watch & Listen',
    description: 'Banner inside the video & podcast hub',
    monthlyKes: 50_000,
    slotKeys: ['watch_listen_banner'],
  },
  {
    id: 'sidebar',
    name: 'Side Rail Banner',
    description: 'Sticky rail beside the news feed (stacks on mobile)',
    monthlyKes: 40_000,
    slotKeys: ['sidebar_rail_1', 'sidebar_rail_2'],
  },
  {
    id: 'native',
    name: 'In-Feed Post',
    description: 'Sponsored card / banner between feed sections',
    monthlyKes: 30_000,
    slotKeys: ['in_feed_1', 'in_feed_3', 'in_feed_4'],
  },
];

export type DurationUnit = 'days' | 'months';
export interface AdDuration {
  unit: DurationUnit;
  /** 1–29 for days, 1–6 for months. */
  amount: number;
}

export const MAX_DAYS = 29;
export const MAX_MONTHS = 6;

export const DURATION_PRESETS: { label: string; duration: AdDuration }[] = [
  { label: '1d', duration: { unit: 'days', amount: 1 } },
  { label: '3d', duration: { unit: 'days', amount: 3 } },
  { label: '7d', duration: { unit: 'days', amount: 7 } },
  { label: '14d', duration: { unit: 'days', amount: 14 } },
  { label: '1m', duration: { unit: 'months', amount: 1 } },
  { label: '3m', duration: { unit: 'months', amount: 3 } },
  { label: '6m', duration: { unit: 'months', amount: 6 } },
];

export function clampDuration(d: AdDuration): AdDuration {
  const max = d.unit === 'days' ? MAX_DAYS : MAX_MONTHS;
  const amount = Math.min(max, Math.max(1, Math.round(Number.isFinite(d.amount) ? d.amount : 1)));
  return { unit: d.unit, amount };
}

/** Daily bookings are prorated from the 30-day rate and rounded to the nearest KSh 100. */
export function priceKes(monthlyKes: number, duration: AdDuration): number {
  const d = clampDuration(duration);
  if (d.unit === 'months') return monthlyKes * d.amount;
  return Math.round(((monthlyKes / 30) * d.amount) / 100) * 100;
}

export function durationLabel(duration: AdDuration): string {
  const d = clampDuration(duration);
  if (d.unit === 'days') return `${d.amount} day${d.amount === 1 ? '' : 's'}`;
  return `${d.amount} month${d.amount === 1 ? '' : 's'}`;
}

export const formatKes = (n: number) => `KSh ${Math.round(n).toLocaleString('en-KE')}`;

/* ------------------------------------------------------------------ */
/* Dates (local calendar days, YYYY-MM-DD)                             */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0');
export const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseDateInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Inclusive last day of a campaign starting on `start`. */
export function campaignEnd(start: Date, duration: AdDuration): Date {
  const d = clampDuration(duration);
  const end = new Date(start);
  if (d.unit === 'days') end.setDate(end.getDate() + d.amount - 1);
  else {
    end.setMonth(end.getMonth() + d.amount);
    end.setDate(end.getDate() - 1);
  }
  return end;
}

export function daysBetweenInclusive(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export const formatDay = (d: Date) => d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

export interface BookedWindow {
  slotKey: string;
  /** ISO; null = already running. */
  startsAt: string | null;
  /** ISO, exclusive; null = open-ended. */
  endsAt: string | null;
}

export interface AvailabilityResult {
  status: 'available' | 'booked';
  /** First free slot for the window (when available). */
  slotKey: AdSlotKey | null;
  /** Earliest date the busiest conflicting window ends (when booked), if known. */
  freeFrom: Date | null;
}

/** Window [start, endInclusive] is free in a slot when no booked window overlaps it. */
export function checkAvailability(
  slotKeys: AdSlotKey[],
  windows: BookedWindow[],
  start: Date,
  endInclusive: Date
): AvailabilityResult {
  const reqStart = start.getTime();
  const reqEnd = new Date(endInclusive.getFullYear(), endInclusive.getMonth(), endInclusive.getDate() + 1).getTime();
  let freeFrom: Date | null = null;

  for (const key of slotKeys) {
    const conflicts = windows.filter((w) => {
      if (w.slotKey !== key) return false;
      const ws = w.startsAt ? new Date(w.startsAt).getTime() : -Infinity;
      const we = w.endsAt ? new Date(w.endsAt).getTime() : Infinity;
      return ws < reqEnd && we > reqStart;
    });
    if (conflicts.length === 0) return { status: 'available', slotKey: key, freeFrom: null };

    const latestEnd = conflicts.reduce<number>(
      (max, w) => Math.max(max, w.endsAt ? new Date(w.endsAt).getTime() : Infinity),
      -Infinity
    );
    if (latestEnd !== Infinity && (!freeFrom || latestEnd < freeFrom.getTime())) freeFrom = new Date(latestEnd);
  }

  return { status: 'booked', slotKey: null, freeFrom };
}

/* ------------------------------------------------------------------ */
/* Creative specs (shown in /admin next to every upload)               */
/* ------------------------------------------------------------------ */

export interface ImageSpec {
  /** Recommended pixel size. */
  width: number;
  height: number;
  /** Shown to staff, e.g. "1456 × 180 (728 × 90 @2x)". */
  label: string;
  /** Tailwind aspect class used for the preview + live render. */
  aspectClass: string;
}

export interface SlotSpec {
  position: string;
  desktop: ImageSpec;
  mobile?: ImageSpec;
}

const LEADERBOARD: ImageSpec = { width: 1456, height: 180, label: '1456 × 180 px (728 × 90 @2x)', aspectClass: 'aspect-[728/90]' };
const MOBILE_BANNER: ImageSpec = { width: 640, height: 100, label: '640 × 100 px (320 × 50 @2x)', aspectClass: 'aspect-[32/5]' };
const NATIVE_CARD: ImageSpec = { width: 1600, height: 1000, label: '1600 × 1000 px (16:10)', aspectClass: 'aspect-[16/10]' };
const HALF_PAGE: ImageSpec = { width: 600, height: 1200, label: '600 × 1200 px (300 × 600 @2x)', aspectClass: 'aspect-[1/2]' };
const BOX: ImageSpec = { width: 600, height: 500, label: '600 × 500 px (300 × 250 @2x)', aspectClass: 'aspect-[6/5]' };
const POPUP: ImageSpec = { width: 1200, height: 1000, label: '1200 × 1000 px (6:5)', aspectClass: 'aspect-[6/5]' };

export const ARTICLE_COVER_SPEC: ImageSpec = {
  width: 1600,
  height: 1000,
  label: '1600 × 1000 px or larger (16:10)',
  aspectClass: 'aspect-[16/10]',
};

export const SLOT_SPECS: Record<string, SlotSpec> = {
  top_banner: { position: 'Top leaderboard (all pages)', desktop: LEADERBOARD, mobile: MOBILE_BANNER },
  in_feed_1: { position: 'Native card — Kenya vs World section', desktop: NATIVE_CARD },
  in_feed_2: { position: 'Mobile banner under the hero', desktop: LEADERBOARD, mobile: MOBILE_BANNER },
  in_feed_3: { position: 'In-feed banner between the hero and Watch & Listen', desktop: LEADERBOARD, mobile: MOBILE_BANNER },
  in_feed_4: { position: 'In-feed banner below Kenya vs World', desktop: LEADERBOARD, mobile: MOBILE_BANNER },
  sidebar_rail_1: { position: 'Sidebar rail, half page (desktop rail · stacks on mobile)', desktop: HALF_PAGE, mobile: BOX },
  sidebar_rail_2: { position: 'Sidebar rail, box (desktop rail · stacks on mobile)', desktop: BOX },
  promo_popup: { position: 'Floating promo pop-up (dismissible, once per session)', desktop: POPUP },
  watch_listen_banner: { position: 'Banner inside Watch & Listen (shown only when live)', desktop: LEADERBOARD, mobile: MOBILE_BANNER },
};

export const SLOT_ORDER: string[] = [
  'top_banner',
  'sidebar_rail_1',
  'sidebar_rail_2',
  'in_feed_1',
  'in_feed_2',
  'in_feed_3',
  'in_feed_4',
  'watch_listen_banner',
  'promo_popup',
];

/* ------------------------------------------------------------------ */
/* Video creative helpers                                              */
/* ------------------------------------------------------------------ */

export const VIDEO_AD_SLOTS = ['sidebar_rail_1', 'sidebar_rail_2', 'watch_listen_banner'] as const;

export function supportsVideoCreative(slotKey: string): boolean {
  return (VIDEO_AD_SLOTS as readonly string[]).includes(slotKey);
}

/** True when a creative URL points to an MP4 or WebM video (ignoring query/hash). */
export function isVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = url.trim().split(/[?#]/)[0].toLowerCase();
  return clean.endsWith('.mp4') || clean.endsWith('.webm');
}

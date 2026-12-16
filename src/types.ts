export type Edition = 'kenya' | 'international' | 'all';

export type Category = 
  | 'All'
  | 'Kenya'
  | 'Africa'
  | 'Counties'
  | 'National'
  | 'US'
  | 'World'
  | 'Politics'
  | 'Business'
  | 'Health'
  | 'Entertainment'
  | 'Sports'
  | 'Tech'
  | 'Travel';

export interface Article {
  id: string;
  title: string;
  excerpt: string;
  content?: string[];
  imageUrl: string;
  category: Category;
  edition: 'kenya' | 'international' | 'both';
  timeAgo: string;
  publishedAt?: string;
  updatedAt?: string;
  publishedLabel?: string;
  updatedLabel?: string;
  author?: string;
  readTime?: string;
  isHero?: boolean;
  isBreaking?: boolean;
  shares?: number;
  slug?: string;
  placement?: ArticlePlacement;
  isTrending?: boolean;
}

export type ArticlePlacement = 'hero_main' | 'hero_left' | 'hero_sub' | 'hero_right' | 'feed';

export interface VideoItem {
  id: string;
  title: string;
  category: string;
  duration: string;
  thumbnailUrl: string;
  videoUrl: string;
  views: string;
  isLive?: boolean;
  isReel?: boolean; // 9:16 vertical short
  author: string;
  youtubeId?: string; // YouTube embed id (live data). Absent only in the offline mock fallback.
}

export interface AudioItem {
  id: string;
  title: string;
  host: string;
  duration: string;
  published: string;
  audioUrl: string;
  category: string;
  coverUrl: string;
  description: string;
}

export interface AdUnit {
  id: string;
  slotType: 'leaderboard' | 'native-card' | 'sidebar-banner' | 'video-preroll';
  sponsorName: string;
  headline: string;
  tagline: string;
  ctaText: string;
  ctaLink: string;
  imageUrl?: string;
  cpm: string;
  estimatedImpressions: string;
}

export type AdSlotKey =
  | 'top_banner'
  | 'in_feed_1'
  | 'in_feed_2'
  | 'in_feed_3'
  | 'in_feed_4'
  | 'sidebar_rail_1'
  | 'sidebar_rail_2'
  | 'promo_popup'
  | 'watch_listen_banner';

export interface AdSlotConfig {
  slotKey: AdSlotKey;
  label: string;
  mode: 'adsense' | 'direct' | 'hidden';
  adsenseSlotId: string | null;
  sponsorName: string | null;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
  targetUrl: string | null;
}

/**
 * Live ad slot state passed to <AdSlot>:
 * - undefined → config unavailable (still loading, or the query errored): show the styled placeholder.
 * - null      → query succeeded but the slot is not active (hidden / outside schedule): render nothing.
 */
export type AdSlotState = AdSlotConfig | null | undefined;

export interface AdBookingPayload {
  businessName: string;
  contactName: string;
  contactEmail: string;
  phone?: string;
  requestedSlotKey: AdSlotKey;
  durationDays?: number;
  notes?: string;
  /** YYYY-MM-DD (inclusive). Stored only once migration 007 has run. */
  startDate?: string;
  /** YYYY-MM-DD (inclusive). */
  endDate?: string;
  quotedPriceKes?: number;
  durationLabel?: string;
}

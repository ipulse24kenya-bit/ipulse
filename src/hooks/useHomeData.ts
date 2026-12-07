import { useEffect, useState } from 'react';
import type { AdSlotConfig, AdSlotKey, AdSlotState, Article, ArticlePlacement, AudioItem, Edition, VideoItem } from '../types';
import {
  fetchAdSlots,
  fetchBriefings,
  fetchFeedArticles,
  fetchHomeArticles,
  fetchTrendingHeadlines,
  fetchVideos,
} from '../lib/supabase/queries';
import {
  AUDIO_TRACKS,
  HERO_ARTICLES,
  INTERNATIONAL_STORIES,
  KENYA_LOCAL_STORIES,
  TICKER_HEADLINES,
  VIDEO_ITEMS,
} from '../data/newsData';

/**
 * Mock fallbacks are used ONLY when a query throws (network / config / RLS error).
 * A successful query that returns 0 rows yields an empty array, never mock data.
 */

const MOCK_PLACEMENT_BY_PREFIX: Record<string, ArticlePlacement> = {
  hero: 'hero_main',
  left: 'hero_left',
  sub: 'hero_sub',
  right: 'hero_right',
};

function mockHeroArticles(edition: Edition): Article[] {
  return HERO_ARTICLES.map((a) => ({
    ...a,
    placement: MOCK_PLACEMENT_BY_PREFIX[a.id.split('-')[0]] ?? 'feed',
  })).filter(
    (a) => edition === 'all' || a.edition === edition || a.edition === 'both'
  );
}

const MOCK_FEED: Article[] = [...KENYA_LOCAL_STORIES, ...INTERNATIONAL_STORIES].map((a) => ({
  ...a,
  placement: 'feed' as const,
}));

function logFallback(section: string, err: unknown) {
  console.error(`[iPulse24] Failed to load ${section} from Supabase; using bundled fallback content.`, err);
}

export interface HomeData {
  /** Edition-filtered articles for the hero bento grid (all placements). */
  heroArticles: Article[];
  /** Published `feed` stories across editions for the Kenya vs World section. */
  feedArticles: Article[];
  /** Trending articles (live) — empty when falling back. */
  trendingArticles: Article[];
  tickerHeadlines: string[];
  videos: VideoItem[];
  briefings: AudioItem[];
  /** Resolve an ad slot's live state (see AdSlotState docs). */
  getAdSlot: (key: AdSlotKey) => AdSlotState;
  isHeroLoading: boolean;
  isFeedLoading: boolean;
  isMediaLoading: boolean;
}

export function useHomeData(edition: Edition): HomeData {
  const [heroArticles, setHeroArticles] = useState<Article[]>([]);
  const [isHeroLoading, setIsHeroLoading] = useState(true);

  const [feedArticles, setFeedArticles] = useState<Article[]>([]);
  const [isFeedLoading, setIsFeedLoading] = useState(true);

  const [trendingArticles, setTrendingArticles] = useState<Article[]>([]);
  const [tickerHeadlines, setTickerHeadlines] = useState<string[]>([]);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [briefings, setBriefings] = useState<AudioItem[]>([]);
  const [isMediaLoading, setIsMediaLoading] = useState(true);

  // null = unavailable (loading or error) → placeholders; object = loaded.
  const [adSlots, setAdSlots] = useState<Record<string, AdSlotConfig> | null>(null);

  // Hero grid: refetch when the edition changes, keeping the previous rows on screen
  // until the new ones arrive so the grid never collapses.
  useEffect(() => {
    let cancelled = false;
    setIsHeroLoading(true);
    fetchHomeArticles(edition)
      .then((rows) => {
        if (!cancelled) setHeroArticles(rows);
      })
      .catch((err) => {
        logFallback('hero articles', err);
        if (!cancelled) setHeroArticles(mockHeroArticles(edition));
      })
      .finally(() => {
        if (!cancelled) setIsHeroLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [edition]);

  // Edition-independent sections: load once.
  useEffect(() => {
    let cancelled = false;

    fetchFeedArticles()
      .then((rows) => !cancelled && setFeedArticles(rows))
      .catch((err) => {
        logFallback('feed articles', err);
        if (!cancelled) setFeedArticles(MOCK_FEED);
      })
      .finally(() => !cancelled && setIsFeedLoading(false));

    fetchTrendingHeadlines()
      .then((rows) => {
        if (cancelled) return;
        setTrendingArticles(rows);
        setTickerHeadlines(rows.map((a) => a.title));
      })
      .catch((err) => {
        logFallback('trending headlines', err);
        if (!cancelled) setTickerHeadlines(TICKER_HEADLINES);
      });

    Promise.allSettled([fetchVideos(), fetchBriefings()]).then(([v, b]) => {
      if (cancelled) return;
      if (v.status === 'fulfilled') setVideos(v.value);
      else {
        logFallback('videos', v.reason);
        setVideos(VIDEO_ITEMS);
      }
      if (b.status === 'fulfilled') setBriefings(b.value);
      else {
        logFallback('briefings', b.reason);
        setBriefings(AUDIO_TRACKS);
      }
      setIsMediaLoading(false);
    });

    fetchAdSlots()
      .then((slots) => !cancelled && setAdSlots(slots))
      .catch((err) => {
        // Leave adSlots null → every slot keeps its styled placeholder.
        logFallback('ad slots', err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const getAdSlot = (key: AdSlotKey): AdSlotState => {
    if (!adSlots) return undefined;
    return adSlots[key] ?? null;
  };

  return {
    heroArticles,
    feedArticles,
    trendingArticles,
    tickerHeadlines,
    videos,
    briefings,
    getAdSlot,
    isHeroLoading,
    isFeedLoading,
    isMediaLoading,
  };
}

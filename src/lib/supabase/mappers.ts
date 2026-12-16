import type { Tables } from './database.types';
import type {
  AdSlotConfig,
  AdSlotKey,
  Article,
  ArticlePlacement,
  AudioItem,
  Category,
  VideoItem,
} from '../../types';

type ArticleRow = Tables<'articles'>;
type VideoRow = Tables<'videos'>;
type BriefingRow = Tables<'briefings'>;
type AdSlotRow = Tables<'ad_slots'>;

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80';

/** Format an ISO timestamp in East Africa Time, e.g. "16 Dec 2026, 12:30 EAT". */
export function formatEatDateTime(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const formatted = d.toLocaleString('en-GB', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${formatted} EAT`;
}

/** "just now", "12m ago", "3h ago", "2d ago", then a short date ("7 Dec"). */
export function formatTimeAgo(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const then = new Date(iso);
  const diffMs = now.getTime() - then.getTime();
  if (Number.isNaN(diffMs)) return '';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return then.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

function formatPublishedLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  const time = d.toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today • ${time}`;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return formatTimeAgo(iso);
}

function splitParagraphs(content: string | null): string[] | undefined {
  if (!content) return undefined;
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return paragraphs.length ? paragraphs : undefined;
}

export function mapArticle(row: ArticleRow): Article {
  const edition = (['kenya', 'international', 'both'] as const).includes(
    row.edition as 'kenya' | 'international' | 'both'
  )
    ? (row.edition as Article['edition'])
    : 'kenya';

  const pubIso = row.published_at ?? row.created_at;
  const publishedLabel = formatEatDateTime(pubIso);
  const pubMs = pubIso ? new Date(pubIso).getTime() : NaN;
  const updMs = row.updated_at ? new Date(row.updated_at).getTime() : NaN;
  const updatedLabel =
    Number.isFinite(pubMs) && Number.isFinite(updMs) && updMs - pubMs > 120_000
      ? formatEatDateTime(row.updated_at)
      : undefined;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? '',
    content: splitParagraphs(row.content),
    imageUrl: row.cover_image_url || FALLBACK_IMAGE,
    category: row.category as Category,
    edition,
    placement: row.placement as ArticlePlacement,
    timeAgo: formatTimeAgo(pubIso),
    publishedAt: pubIso ?? undefined,
    updatedAt: row.updated_at ?? undefined,
    publishedLabel,
    updatedLabel,
    author: row.author_name ?? undefined,
    readTime: row.read_time_label ?? undefined,
    isHero: row.placement === 'hero_main',
    isBreaking: row.is_breaking,
    isTrending: row.is_trending,
    shares: row.shares_count || undefined,
  };
}

export function youtubeThumbnail(youtubeId: string): string {
  return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function mapVideo(row: VideoRow): VideoItem {
  return {
    id: row.id,
    title: row.title,
    category: row.category ?? '',
    duration: row.duration_label ?? '',
    thumbnailUrl: row.thumbnail_url || youtubeThumbnail(row.youtube_id),
    videoUrl: row.youtube_url,
    youtubeId: row.youtube_id,
    views: row.views_label ?? '',
    isLive: row.is_featured_live,
    isReel: row.format === 'short_9_16',
    author: row.author_label ?? 'iPulse24',
  };
}

export function mapBriefing(row: BriefingRow): AudioItem {
  return {
    id: row.id,
    title: row.title,
    host: row.host_name ?? 'iPulse24',
    duration: row.duration_label ?? '',
    published: formatPublishedLabel(row.published_at),
    audioUrl: row.audio_url,
    category: row.briefing_type === 'daily_briefing' ? 'Daily Briefing' : 'Podcast',
    coverUrl: row.cover_image_url || FALLBACK_IMAGE,
    description: row.summary ?? '',
  };
}

export function mapAdSlot(row: AdSlotRow): AdSlotConfig {
  const mode = (['adsense', 'direct', 'hidden'] as const).includes(
    row.mode as AdSlotConfig['mode']
  )
    ? (row.mode as AdSlotConfig['mode'])
    : 'hidden';

  return {
    slotKey: row.slot_key as AdSlotKey,
    label: row.label,
    mode,
    adsenseSlotId: row.adsense_slot_id?.trim() || null,
    sponsorName: row.sponsor_name,
    desktopImageUrl: row.desktop_image_url,
    mobileImageUrl: row.mobile_image_url,
    targetUrl: row.target_url,
  };
}

import { getSupabase } from './client';
import { mapAdSlot, mapArticle, mapBriefing, mapVideo } from './mappers';
import type { BookedWindow } from '../advertising';
import type {
  AdBookingPayload,
  AdSlotConfig,
  AdSlotKey,
  Article,
  AudioItem,
  Edition,
  VideoItem,
} from '../../types';

/** Editions a reader of `edition` should see ('both' rows appear in every edition). */
function editionsFor(edition: Edition): string[] | null {
  if (edition === 'kenya') return ['kenya', 'both'];
  if (edition === 'international') return ['international', 'both'];
  return null; // 'all'
}

/** Published articles for an edition, most recently updated/placed first. */
export async function fetchHomeArticles(edition: Edition): Promise<Article[]> {
  let query = getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .order('published_at', { ascending: false });

  const editions = editionsFor(edition);
  if (editions) query = query.in('edition', editions);

  const { data, error } = await query;
  if (error) throw error;
  return data.map(mapArticle);
}

/** Published `feed` stories across all editions, for the Kenya vs World dual track. */
export async function fetchFeedArticles(): Promise<Article[]> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('placement', 'feed')
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data.map(mapArticle);
}

export async function fetchTrendingHeadlines(limit = 8): Promise<Article[]> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('is_trending', true)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(mapArticle);
}

export async function fetchVideos(): Promise<VideoItem[]> {
  const { data, error } = await getSupabase()
    .from('videos')
    .select('*')
    .eq('status', 'published')
    .order('is_featured_live', { ascending: false })
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data.map(mapVideo);
}

export async function fetchBriefings(): Promise<AudioItem[]> {
  const { data, error } = await getSupabase()
    .from('briefings')
    .select('*')
    .eq('status', 'published')
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data.map(mapBriefing);
}

/**
 * Active ad slots keyed by slot_key. RLS only returns slots that are not hidden
 * and inside their starts_at/ends_at window; the mode filter is repeated here for safety.
 */
export async function fetchAdSlots(): Promise<Record<string, AdSlotConfig>> {
  const { data, error } = await getSupabase().from('ad_slots').select('*').neq('mode', 'hidden');
  if (error) throw error;
  const slots: Record<string, AdSlotConfig> = {};
  for (const row of data) slots[row.slot_key] = mapAdSlot(row);
  return slots;
}

/** Escape characters that are special inside a PostgREST `or` filter / ILIKE pattern. */
function sanitizeSearchTerm(term: string): string {
  return term
    .replace(/[\\%_]/g, (c) => `\\${c}`)
    .replace(/[,()*"]/g, ' ')
    .trim();
}

/** Case-insensitive search across title, excerpt and category of published articles. */
export async function searchArticles(query: string, limit = 20): Promise<Article[]> {
  const term = sanitizeSearchTerm(query);
  if (!term) return [];
  const pattern = `%${term}%`;
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .or(`title.ilike.${pattern},excerpt.ilike.${pattern},category.ilike.${pattern}`)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(mapArticle);
}

/**
 * Booked date windows across all ad slots (for availability checks in the media kit).
 * Calls the `ad_slot_calendar` RPC when migration 007 is installed, and falls back
 * gracefully to active direct `ad_slots` otherwise.
 */
export async function fetchAdSlotCalendar(): Promise<BookedWindow[]> {
  const sb = getSupabase();
  try {
    const { data, error } = await sb.rpc('ad_slot_calendar');
    if (!error && Array.isArray(data)) {
      return data.map((r) => ({ slotKey: r.slot_key, startsAt: r.starts_at, endsAt: r.ends_at }));
    }
  } catch {
    /* fall back to direct ad_slots */
  }

  try {
    const { data, error } = await sb
      .from('ad_slots')
      .select('slot_key, starts_at, ends_at, desktop_image_url, mobile_image_url')
      .eq('mode', 'direct');
    if (error || !data) return [];
    return data
      .filter((r) => Boolean(r.desktop_image_url || r.mobile_image_url))
      .map((r) => ({ slotKey: r.slot_key, startsAt: r.starts_at, endsAt: r.ends_at }));
  } catch {
    return [];
  }
}

const LEGACY_SLOT_FALLBACK: Record<AdSlotKey, AdSlotKey> = {
  top_banner: 'top_banner',
  in_feed_1: 'in_feed_1',
  in_feed_2: 'in_feed_2',
  in_feed_3: 'in_feed_1',
  in_feed_4: 'in_feed_1',
  sidebar_rail_1: 'top_banner',
  sidebar_rail_2: 'top_banner',
  promo_popup: 'in_feed_1',
  watch_listen_banner: 'watch_listen_banner',
};

/**
 * Public ad booking request; RLS only accepts status = 'pending'.
 * Retries with legacy columns/slot keys if migration 007 hasn't run yet.
 */
export async function insertAdBooking(payload: AdBookingPayload): Promise<void> {
  const sb = getSupabase();
  const baseRow = {
    business_name: payload.businessName.trim(),
    contact_name: payload.contactName.trim(),
    contact_email: payload.contactEmail.trim(),
    phone: payload.phone?.trim() || null,
    requested_slot_key: payload.requestedSlotKey,
    duration_days: payload.durationDays ?? null,
    notes: payload.notes?.trim() || null,
    status: 'pending',
  };

  const extendedRow = {
    ...baseRow,
    requested_start_date: payload.startDate ?? null,
    requested_end_date: payload.endDate ?? null,
    quoted_price_kes: payload.quotedPriceKes ?? null,
    duration_label: payload.durationLabel ?? null,
  };

  const { error } = await sb.from('ad_bookings').insert(extendedRow);
  if (!error) return;

  const msg = `${error.code ?? ''} ${error.message ?? ''}`;
  const isSchemaMismatch =
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.code === '23503' ||
    error.code === '23514' ||
    /requested_start_date|requested_end_date|quoted_price_kes|duration_label|schema cache|requested_slot_key/i.test(msg);

  if (!isSchemaMismatch) throw error;

  const fallbackKey =
    error.code === '23503' || error.code === '23514'
      ? LEGACY_SLOT_FALLBACK[payload.requestedSlotKey]
      : payload.requestedSlotKey;

  const { error: retryErr } = await sb.from('ad_bookings').insert({
    ...baseRow,
    requested_slot_key: fallbackKey,
  });
  if (retryErr) throw retryErr;
}

/** One published article by its URL slug, or null when it doesn't exist / isn't published. */
export async function fetchArticleBySlug(slug: string): Promise<Article | null> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  return data ? mapArticle(data) : null;
}

/** Strict same-category related stories, newest first (no cross-category backfilling). */
export async function fetchRelatedArticles({
  articleId,
  category,
  limit = 4,
}: {
  articleId: string;
  category: string;
  edition?: Edition;
  limit?: number;
}): Promise<Article[]> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('category', category)
    .neq('id', articleId)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(mapArticle);
}

/** Published articles in one category (all editions), newest first — powers the navbar category tabs. */
export async function fetchCategoryArticles(category: string, limit = 60): Promise<Article[]> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('category', category)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map(mapArticle);
}

import { getSupabase } from './client';
import { mapAdSlot, mapArticle, mapBriefing, mapVideo } from './mappers';
import type {
  AdBookingPayload,
  AdSlotConfig,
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

/** Public ad booking request; RLS only accepts status = 'pending'. */
export async function insertAdBooking(payload: AdBookingPayload): Promise<void> {
  const { error } = await getSupabase().from('ad_bookings').insert({
    business_name: payload.businessName.trim(),
    contact_name: payload.contactName.trim(),
    contact_email: payload.contactEmail.trim(),
    phone: payload.phone?.trim() || null,
    requested_slot_key: payload.requestedSlotKey,
    duration_days: payload.durationDays ?? null,
    notes: payload.notes?.trim() || null,
    status: 'pending',
  });
  if (error) throw error;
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

/**
 * Related stories: newest in the same category, backfilled with the newest stories
 * in the same edition when the category has fewer than `limit`.
 */
export async function fetchRelatedArticles({
  articleId,
  category,
  edition,
  limit = 4,
}: {
  articleId: string;
  category: string;
  edition: Edition;
  limit?: number;
}): Promise<Article[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('category', category)
    .neq('id', articleId)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  const related = data.map(mapArticle);
  if (related.length >= limit) return related;

  let backfill = sb
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .neq('id', articleId)
    .order('published_at', { ascending: false })
    .limit(limit * 2);
  const editions = editionsFor(edition);
  if (editions) backfill = backfill.in('edition', editions);
  const { data: extra, error: extraError } = await backfill;
  if (extraError) return related;

  const seen = new Set(related.map((a) => a.id));
  for (const row of extra) {
    if (related.length >= limit) break;
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    related.push(mapArticle(row));
  }
  return related;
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

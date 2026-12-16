import { getSupabase } from './client';
import type { Tables, TablesInsert } from './database.types';

export type ArticleRow = Tables<'articles'>;
export type FrontPageEdition = 'kenya' | 'international';

export const EXCLUSIVE_HERO_SLOTS = ['hero_main', 'hero_left', 'hero_right'] as const;
export type ExclusiveHeroSlot = (typeof EXCLUSIVE_HERO_SLOTS)[number];

export const EXCLUSIVE_SLOT_META: Record<ExclusiveHeroSlot, { label: string; subtitle: string }> = {
  hero_main: { label: 'Hero Main', subtitle: 'Center Lead' },
  hero_left: { label: 'Hero Left', subtitle: 'Latest Stories' },
  hero_right: { label: 'Hero Right', subtitle: 'World Beat' },
};

const HERO_SLOT_CAPACITY: Record<'hero_main' | 'hero_left' | 'hero_sub' | 'hero_right', number> = {
  hero_main: 1,
  hero_left: 2,
  hero_sub: 3,
  hero_right: 3,
};
const HERO_SLOT_ORDER = ['hero_main', 'hero_left', 'hero_sub', 'hero_right'] as const;

export function isExclusiveHeroSlot(placement: string): placement is ExclusiveHeroSlot {
  return (EXCLUSIVE_HERO_SLOTS as readonly string[]).includes(placement);
}

/** Editions that share front-page hero slots with `edition`. */
export function overlappingEditions(edition: string): string[] {
  if (edition === 'kenya') return ['kenya', 'both'];
  if (edition === 'international') return ['international', 'both'];
  return ['kenya', 'international', 'both'];
}

/**
 * Returns published articles currently holding the same exclusive hero slot in an overlapping
 * edition (excluding `excludeId`). Returns empty for non-exclusive placements.
 */
export function findSlotConflicts(
  publishedRows: ArticleRow[],
  opts: { placement: string; edition: string; excludeId?: string | null }
): ArticleRow[] {
  if (!isExclusiveHeroSlot(opts.placement)) return [];
  const editions = overlappingEditions(opts.edition);
  return publishedRows.filter(
    (r) =>
      r.status === 'published' &&
      r.placement === opts.placement &&
      editions.includes(r.edition) &&
      r.id !== opts.excludeId
  );
}

export interface ResolvedFrontPageSlot {
  slot: ExclusiveHeroSlot;
  label: string;
  subtitle: string;
  article: ArticleRow | null;
  isBreakingOverride: boolean;
  isAutoFilled: boolean;
  pinnedCount: number;
  duplicates: ArticleRow[];
}

/**
 * Resolves what currently renders on the Live Front Page for `viewEdition` using the same
 * placement + auto-fill rules as HeroEditorialGrid, and surfaces any duplicate pinned stories.
 */
export function resolveFrontPageSlots(
  publishedRows: ArticleRow[],
  viewEdition: FrontPageEdition
): ResolvedFrontPageSlot[] {
  const editionRows = publishedRows.filter(
    (r) => r.status === 'published' && (r.edition === viewEdition || r.edition === 'both')
  );

  const used = new Set<string>();
  const filled: Record<(typeof HERO_SLOT_ORDER)[number], ArticleRow[]> = {
    hero_main: [],
    hero_left: [],
    hero_sub: [],
    hero_right: [],
  };
  const take = (slot: (typeof HERO_SLOT_ORDER)[number], row: ArticleRow) => {
    filled[slot].push(row);
    used.add(row.id);
  };

  const breakingMain = editionRows.find((r) => r.is_breaking);
  const main = breakingMain ?? editionRows.find((r) => r.placement === 'hero_main') ?? editionRows[0];
  if (main) take('hero_main', main);

  for (const slot of HERO_SLOT_ORDER.slice(1)) {
    for (const row of editionRows) {
      if (filled[slot].length >= HERO_SLOT_CAPACITY[slot]) break;
      if (row.placement === slot && !used.has(row.id)) take(slot, row);
    }
  }

  const remaining = editionRows
    .filter((r) => !used.has(r.id))
    .sort((a, b) => Date.parse(b.published_at || b.created_at) - Date.parse(a.published_at || a.created_at));
  for (const slot of HERO_SLOT_ORDER) {
    while (filled[slot].length < HERO_SLOT_CAPACITY[slot] && remaining.length > 0) {
      take(slot, remaining.shift()!);
    }
  }

  return EXCLUSIVE_HERO_SLOTS.map((slot) => {
    const pinned = editionRows.filter((r) => r.placement === slot);
    const article = filled[slot][0] ?? null;
    const isBreakingOverride = slot === 'hero_main' && Boolean(breakingMain);
    return {
      slot,
      ...EXCLUSIVE_SLOT_META[slot],
      article,
      isBreakingOverride,
      isAutoFilled: !isBreakingOverride && pinned.length === 0 && article !== null,
      pinnedCount: pinned.length,
      duplicates: pinned.slice(1),
    };
  });
}

/** All published articles ordered by most recently updated/placed, then published_at. */
export async function fetchLiveFrontPageArticles(): Promise<ArticleRow[]> {
  const { data, error } = await getSupabase()
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data;
}

export type HeroMainDemotionTarget = 'hero_left' | 'hero_sub' | 'feed';

export interface SlotDemotionResult {
  demotedTo: HeroMainDemotionTarget;
  demoted: ArticleRow[];
  cascadedToFeed: ArticleRow[];
  extrasToSub: ArticleRow[];
}

/**
 * Demotes any other published stories holding `saved.placement` in overlapping editions.
 * - For `hero_main`, moves the previous lead to `heroMainTarget` (default `hero_left`, cascading any
 *   prior `hero_left` story into `feed`) and any extra legacy duplicates into `hero_sub`.
 * - For `hero_left` / `hero_right`, moves displaced stories into `hero_sub`.
 * - No-op for drafts/archived stories or non-exclusive placements.
 */
async function demoteConflictingPublishedSlots(
  saved: ArticleRow,
  heroMainTarget: HeroMainDemotionTarget = 'hero_left'
): Promise<SlotDemotionResult> {
  const empty: SlotDemotionResult = {
    demotedTo: heroMainTarget,
    demoted: [],
    cascadedToFeed: [],
    extrasToSub: [],
  };
  if (saved.status !== 'published' || !isExclusiveHeroSlot(saved.placement)) return empty;

  const sb = getSupabase();
  const { data: conflicts, error: findErr } = await sb
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('placement', saved.placement)
    .in('edition', overlappingEditions(saved.edition))
    .neq('id', saved.id)
    .order('updated_at', { ascending: false })
    .order('published_at', { ascending: false });
  if (findErr) throw findErr;
  if (!conflicts || conflicts.length === 0) return empty;

  if (saved.placement === 'hero_main') {
    if (heroMainTarget === 'hero_left') {
      const [primaryPrev, ...extraPrev] = conflicts;

      const { data: priorLefts, error: leftErr } = await sb
        .from('articles')
        .select('*')
        .eq('status', 'published')
        .eq('placement', 'hero_left')
        .in('edition', overlappingEditions(primaryPrev.edition))
        .neq('id', saved.id)
        .neq('id', primaryPrev.id)
        .order('updated_at', { ascending: false })
        .order('published_at', { ascending: false });
      if (leftErr) throw leftErr;

      if (priorLefts && priorLefts.length > 0) {
        const { error: feedErr } = await sb
          .from('articles')
          .update({ placement: 'feed' })
          .in(
            'id',
            priorLefts.map((r) => r.id)
          );
        if (feedErr) throw feedErr;
      }

      const { error: moveLeftErr } = await sb
        .from('articles')
        .update({ placement: 'hero_left', updated_at: new Date().toISOString() })
        .eq('id', primaryPrev.id);
      if (moveLeftErr) throw moveLeftErr;

      if (extraPrev.length > 0) {
        const { error: extraErr } = await sb
          .from('articles')
          .update({ placement: 'hero_sub' })
          .in(
            'id',
            extraPrev.map((r) => r.id)
          );
        if (extraErr) throw extraErr;
      }

      return {
        demotedTo: 'hero_left',
        demoted: [primaryPrev],
        cascadedToFeed: priorLefts ?? [],
        extrasToSub: extraPrev,
      };
    }

    const { error: moveErr } = await sb
      .from('articles')
      .update({ placement: heroMainTarget })
      .in(
        'id',
        conflicts.map((c) => c.id)
      );
    if (moveErr) throw moveErr;

    return {
      demotedTo: heroMainTarget,
      demoted: conflicts,
      cascadedToFeed: [],
      extrasToSub: [],
    };
  }

  const { error: demoteErr } = await sb
    .from('articles')
    .update({ placement: 'hero_sub' })
    .in(
      'id',
      conflicts.map((c) => c.id)
    );
  if (demoteErr) throw demoteErr;

  return {
    demotedTo: 'hero_sub',
    demoted: conflicts,
    cascadedToFeed: [],
    extrasToSub: [],
  };
}

/** Saves an article and, when published into an exclusive hero slot, runs slot demotion / cascade. */
export async function saveArticleWithExclusivity(params: {
  articleId: string | null;
  userId: string;
  payload: TablesInsert<'articles'>;
  heroMainDemotionTarget?: HeroMainDemotionTarget;
}): Promise<{ article: ArticleRow; demotion: SlotDemotionResult }> {
  const sb = getSupabase();
  const payloadWithTimestamp: TablesInsert<'articles'> = {
    ...params.payload,
    updated_at: new Date().toISOString(),
  };

  const { data: saved, error } = params.articleId
    ? await sb.from('articles').update(payloadWithTimestamp).eq('id', params.articleId).select('*').single()
    : await sb.from('articles').insert({ ...payloadWithTimestamp, author_id: params.userId }).select('*').single();
  if (error) throw error;

  const demotion = await demoteConflictingPublishedSlots(saved, params.heroMainDemotionTarget ?? 'hero_left');
  return { article: saved, demotion };
}

/** Updates an article's status and enforces exclusive hero slot demotion when publishing. */
export async function updateArticleStatusWithExclusivity(
  row: ArticleRow,
  status: ArticleRow['status'],
  heroMainDemotionTarget: HeroMainDemotionTarget = 'hero_left'
): Promise<{ article: ArticleRow; demotion: SlotDemotionResult }> {
  const patch: Partial<ArticleRow> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (status === 'published' && !row.published_at) patch.published_at = new Date().toISOString();

  const { data: saved, error } = await getSupabase()
    .from('articles')
    .update(patch)
    .eq('id', row.id)
    .select('*')
    .single();
  if (error) throw error;

  const demotion = await demoteConflictingPublishedSlots(saved, heroMainDemotionTarget);
  return { article: saved, demotion };
}

/** Keeps the newest published story in `slot` for `viewEdition` and demotes older duplicates to `hero_sub`. */
export async function demoteSlotDuplicates(
  slot: ExclusiveHeroSlot,
  viewEdition: FrontPageEdition
): Promise<{ kept: ArticleRow | null; demoted: ArticleRow[] }> {
  const sb = getSupabase();
  const { data, error: findErr } = await sb
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('placement', slot)
    .in('edition', overlappingEditions(viewEdition))
    .order('updated_at', { ascending: false })
    .order('published_at', { ascending: false });
  if (findErr) throw findErr;
  if (!data || data.length <= 1) return { kept: data?.[0] ?? null, demoted: [] };

  const [kept, ...duplicates] = data;
  const { error: demoteErr } = await sb
    .from('articles')
    .update({ placement: 'hero_sub' })
    .in(
      'id',
      duplicates.map((d) => d.id)
    );
  if (demoteErr) throw demoteErr;

  return { kept, demoted: duplicates };
}

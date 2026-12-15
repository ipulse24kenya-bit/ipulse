import { getSupabase } from './supabase/client';

const SESSION_KEY = 'ipulse24_session_hash';
const IMPRESSIONS_KEY = 'ipulse24_ad_impressions';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let memorySessionHash = '';
const memoryImpressions = new Set<string>();
let analyticsUnavailable = false;

function localDateKey(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function randomHex16(): string {
  try {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return Math.random().toString(16).slice(2, 18).padEnd(16, '0');
  }
}

/** Daily anonymous session token stored in sessionStorage (no cookies or PII). */
export function getSessionHash(): string {
  const today = localDateKey();
  if (memorySessionHash.startsWith(`${today}:`)) return memorySessionHash;

  try {
    const existing = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) : null;
    if (existing && existing.startsWith(`${today}:`)) {
      memorySessionHash = existing;
      return existing;
    }
    const fresh = `${today}:${randomHex16()}`;
    memorySessionHash = fresh;
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_KEY, fresh);
    return fresh;
  } catch {
    const fresh = `${today}:${randomHex16()}`;
    memorySessionHash = fresh;
    return fresh;
  }
}

function isAdminPath(path?: string): boolean {
  if (typeof window === 'undefined') return true;
  const p = path ?? window.location.pathname;
  return p.startsWith('/admin');
}

function currentPath(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.pathname || '/'}${window.location.search || ''}`;
}

export function isMissingAnalyticsTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const status = 'status' in err ? Number((err as { status?: unknown }).status ?? 0) : 0;
  const message = 'message' in err ? String((err as { message?: unknown }).message ?? '') : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    status === 404 ||
    /does not exist|schema cache|could not find the table/i.test(message)
  );
}

function readSeenImpressions(): Set<string> {
  if (memoryImpressions.size > 0) return memoryImpressions;
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(IMPRESSIONS_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') memoryImpressions.add(item);
        }
      }
    }
  } catch {
    /* ignore */
  }
  return memoryImpressions;
}

function markSeenImpression(key: string): void {
  memoryImpressions.add(key);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(IMPRESSIONS_KEY, JSON.stringify([...memoryImpressions]));
    }
  } catch {
    /* ignore */
  }
}

/**
 * Records a public page view or story open. Skips `/admin` routes and fails silently
 * if migration 008 hasn't been applied yet.
 */
export function trackPageView(params: {
  path?: string;
  articleId?: string | null;
  articleTitle?: string | null;
}): void {
  if (analyticsUnavailable || isAdminPath(params.path)) return;
  try {
    const path = (params.path || currentPath()).slice(0, 500);
    const articleId = params.articleId && UUID_RE.test(params.articleId) ? params.articleId : null;
    const articleTitle = params.articleTitle?.trim() ? params.articleTitle.trim().slice(0, 300) : null;
    const sessionHash = getSessionHash();

    void Promise.resolve(
      getSupabase()
        .from('page_views')
        .insert({
          path,
          article_id: articleId,
          article_title: articleTitle,
          session_hash: sessionHash,
        })
    )
      .then(({ error }) => {
        if (error && isMissingAnalyticsTableError(error)) analyticsUnavailable = true;
      })
      .catch(() => {
        /* non-blocking */
      });
  } catch {
    /* non-blocking */
  }
}

/** Records at most one impression per session per visible `(slotKey, adLabel)`. */
export function trackAdImpressionOnce(slotKey: string, adLabel?: string | null): void {
  if (analyticsUnavailable || isAdminPath() || !slotKey) return;
  const label = adLabel?.trim() || null;
  const dedupeKey = `${slotKey}::${label ?? ''}`;
  const seen = readSeenImpressions();
  if (seen.has(dedupeKey)) return;
  markSeenImpression(dedupeKey);

  try {
    void Promise.resolve(
      getSupabase()
        .from('ad_events')
        .insert({
          slot_key: slotKey,
          ad_label: label ? label.slice(0, 200) : null,
          event_type: 'impression',
          path: currentPath().slice(0, 500),
          session_hash: getSessionHash(),
        })
    )
      .then(({ error }) => {
        if (error && isMissingAnalyticsTableError(error)) analyticsUnavailable = true;
      })
      .catch(() => {
        /* non-blocking */
      });
  } catch {
    /* non-blocking */
  }
}

/** Records an ad click on any direct placement. */
export function trackAdClick(slotKey: string, adLabel?: string | null): void {
  if (analyticsUnavailable || isAdminPath() || !slotKey) return;
  const label = adLabel?.trim() || null;

  try {
    void Promise.resolve(
      getSupabase()
        .from('ad_events')
        .insert({
          slot_key: slotKey,
          ad_label: label ? label.slice(0, 200) : null,
          event_type: 'click',
          path: currentPath().slice(0, 500),
          session_hash: getSessionHash(),
        })
    )
      .then(({ error }) => {
        if (error && isMissingAnalyticsTableError(error)) analyticsUnavailable = true;
      })
      .catch(() => {
        /* non-blocking */
      });
  } catch {
    /* non-blocking */
  }
}

import { getSupabase } from './supabase/client';

const SESSION_KEY = 'ipulse24_session_hash';
const IMPRESSIONS_KEY = 'ipulse24_ad_impressions';
const GEO_KEY = 'ipulse24_geo';
const LANDING_REF_KEY = 'ipulse24_landing_ref';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DeviceType = 'phone' | 'tablet' | 'desktop';
export type ReactionType = 'like' | 'insightful' | 'important';

export interface GeoInfo {
  country: string;
  city: string | null;
}

export interface LandingReferral {
  platform: string;
  referrerHost: string | null;
  utmSource: string | null;
}

let memorySessionHash = '';
let memoryGeo: GeoInfo | null = null;
let geoPromise: Promise<GeoInfo> | null = null;
let memoryLandingRef: LandingReferral | null = null;
const memoryImpressions = new Set<string>();
let analyticsUnavailable = false;
let deepColumnsUnavailable = false;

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

function randomUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* fallback below */
  }
  const h = randomHex16() + randomHex16();
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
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

export function isMissingDeepColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message ?? '') : '';
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    /column|country_code|referrer_platform|device_type|advertiser_name|duration_seconds|record_page_duration/i.test(message)
  );
}

export function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const width = window.innerWidth || 1024;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua) || width < 640) return 'phone';
  if (width <= 1024 && (navigator.maxTouchPoints ?? 0) > 1) return 'tablet';
  return 'desktop';
}

function mapPlatformToken(token: string): string {
  const s = token.toLowerCase();
  if (s.includes('instagram') || s === 'ig') return 'Instagram';
  if (s.includes('facebook') || s === 'fb') return 'Facebook';
  if (s.includes('whatsapp') || s === 'wa') return 'WhatsApp';
  if (s.includes('tiktok')) return 'TikTok';
  if (s.includes('twitter') || s === 'x' || s === 't.co') return 'X (Twitter)';
  if (s.includes('youtube') || s.includes('youtu.be')) return 'YouTube';
  if (s.includes('linkedin')) return 'LinkedIn';
  if (s.includes('google')) return 'Google';
  return 'Other';
}

/** Captures landing platform/referrer once per browser session (?utm_source= first, then document.referrer). */
export function getLandingReferral(): LandingReferral {
  if (memoryLandingRef) return memoryLandingRef;

  try {
    const cached = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(LANDING_REF_KEY) : null;
    if (cached) {
      const parsed = JSON.parse(cached) as LandingReferral;
      if (parsed && typeof parsed.platform === 'string') {
        memoryLandingRef = parsed;
        return parsed;
      }
    }
  } catch {
    /* ignore */
  }

  let utmSource: string | null = null;
  let referrerHost: string | null = null;
  let platform = 'Direct';

  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawUtm = (params.get('utm_source') || '').trim();
      if (rawUtm) {
        utmSource = rawUtm.slice(0, 60);
        platform = mapPlatformToken(rawUtm);
      }
    } catch {
      /* ignore */
    }

    if (typeof document !== 'undefined' && document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        const host = refUrl.hostname.toLowerCase().replace(/^www\./, '');
        if (host && host !== window.location.hostname.toLowerCase().replace(/^www\./, '')) {
          referrerHost = host.slice(0, 120);
          if (!utmSource) platform = mapPlatformToken(host);
        }
      } catch {
        /* ignore */
      }
    }
  }

  const resolved: LandingReferral = { platform, referrerHost, utmSource };
  memoryLandingRef = resolved;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(LANDING_REF_KEY, JSON.stringify(resolved));
    }
  } catch {
    /* ignore */
  }
  return resolved;
}

/** Fetches /api/geo once per browser session and caches in sessionStorage. */
export function getGeoContext(): Promise<GeoInfo> {
  if (memoryGeo) return Promise.resolve(memoryGeo);
  try {
    const cached = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(GEO_KEY) : null;
    if (cached) {
      const parsed = JSON.parse(cached) as GeoInfo;
      if (parsed && typeof parsed.country === 'string') {
        memoryGeo = parsed;
        return Promise.resolve(parsed);
      }
    }
  } catch {
    /* ignore */
  }

  if (geoPromise) return geoPromise;
  if (typeof fetch === 'undefined') {
    memoryGeo = { country: 'Unknown', city: null };
    return Promise.resolve(memoryGeo);
  }

  geoPromise = fetch('/api/geo')
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      const info: GeoInfo = {
        country: typeof json?.country === 'string' && json.country ? json.country : 'Unknown',
        city: typeof json?.city === 'string' && json.city ? json.city : null,
      };
      memoryGeo = info;
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(GEO_KEY, JSON.stringify(info));
        }
      } catch {
        /* ignore */
      }
      return info;
    })
    .catch(() => {
      const fallback: GeoInfo = { country: 'Unknown', city: null };
      memoryGeo = fallback;
      return fallback;
    });

  return geoPromise;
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
 * Records a public page view or story open and returns the client-generated `viewId`
 * for subsequent duration tracking. Skips `/admin` routes and fails silently.
 */
export function trackPageView(params: {
  path?: string;
  articleId?: string | null;
  articleTitle?: string | null;
}): string | null {
  if (analyticsUnavailable || isAdminPath(params.path)) return null;
  const viewId = randomUuid();

  try {
    const path = (params.path || currentPath()).slice(0, 500);
    const articleId = params.articleId && UUID_RE.test(params.articleId) ? params.articleId : null;
    const articleTitle = params.articleTitle?.trim() ? params.articleTitle.trim().slice(0, 300) : null;
    const sessionHash = getSessionHash();
    const referral = getLandingReferral();
    const deviceType = detectDeviceType();

    void getGeoContext().then(async (geo) => {
      if (analyticsUnavailable) return;
      const baseRow = {
        id: viewId,
        path,
        article_id: articleId,
        article_title: articleTitle,
        session_hash: sessionHash,
      };

      const payload = deepColumnsUnavailable
        ? baseRow
        : {
            ...baseRow,
            country_code: geo.country,
            city: geo.city,
            referrer_platform: referral.platform,
            referrer_host: referral.referrerHost,
            utm_source: referral.utmSource,
            device_type: deviceType,
          };

      try {
        const { error } = await getSupabase().from('page_views').insert(payload);
        if (!error) return;
        if (isMissingAnalyticsTableError(error)) {
          analyticsUnavailable = true;
          return;
        }
        if (!deepColumnsUnavailable && isMissingDeepColumnError(error)) {
          deepColumnsUnavailable = true;
          await getSupabase().from('page_views').insert(baseRow);
        }
      } catch {
        /* non-blocking */
      }
    });

    return viewId;
  } catch {
    return null;
  }
}

/** Updates reading duration (in seconds, capped at 3600s) for a previously tracked `viewId`. */
export function recordPageDuration(
  viewId: string | null | undefined,
  seconds: number,
  useKeepalive = false
): void {
  if (!viewId || analyticsUnavailable || deepColumnsUnavailable || isAdminPath()) return;
  const capped = Math.min(3600, Math.max(0, Math.round(seconds)));
  if (capped <= 0) return;

  const sessionHash = getSessionHash();

  if (useKeepalive) {
    try {
      const base = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
      const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
      if (base && key && typeof fetch !== 'undefined') {
        void fetch(`${base}/rest/v1/rpc/record_page_duration`, {
          method: 'POST',
          keepalive: true,
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ p_view_id: viewId, p_session_hash: sessionHash, p_seconds: capped }),
        }).catch(() => {});
        return;
      }
    } catch {
      /* fall through to RPC */
    }
  }

  try {
    void Promise.resolve(
      getSupabase().rpc('record_page_duration', {
        p_view_id: viewId,
        p_session_hash: sessionHash,
        p_seconds: capped,
      })
    )
      .then(({ error }) => {
        if (error && isMissingDeepColumnError(error)) deepColumnsUnavailable = true;
      })
      .catch(() => {});
  } catch {
    /* non-blocking */
  }
}

async function insertAdEvent(
  eventType: 'impression' | 'click',
  slotKey: string,
  adLabel?: string | null,
  advertiserName?: string | null
): Promise<void> {
  const label = adLabel?.trim() || null;
  const advertiser = advertiserName?.trim() || label;
  const path = currentPath().slice(0, 500);
  const sessionHash = getSessionHash();
  const referral = getLandingReferral();
  const deviceType = detectDeviceType();
  const geo = await getGeoContext();
  if (analyticsUnavailable) return;

  const baseRow = {
    slot_key: slotKey,
    ad_label: label ? label.slice(0, 200) : null,
    event_type: eventType,
    path,
    session_hash: sessionHash,
  };

  const payload = deepColumnsUnavailable
    ? baseRow
    : {
        ...baseRow,
        advertiser_name: advertiser ? advertiser.slice(0, 200) : null,
        country_code: geo.country,
        city: geo.city,
        referrer_platform: referral.platform,
        device_type: deviceType,
      };

  try {
    const { error } = await getSupabase().from('ad_events').insert(payload);
    if (!error) return;
    if (isMissingAnalyticsTableError(error)) {
      analyticsUnavailable = true;
      return;
    }
    if (!deepColumnsUnavailable && isMissingDeepColumnError(error)) {
      deepColumnsUnavailable = true;
      await getSupabase().from('ad_events').insert(baseRow);
    }
  } catch {
    /* non-blocking */
  }
}

/** Records at most one impression per session per visible `(slotKey, adLabel)`. */
export function trackAdImpressionOnce(
  slotKey: string,
  adLabel?: string | null,
  advertiserName?: string | null
): void {
  if (analyticsUnavailable || isAdminPath() || !slotKey) return;
  const label = adLabel?.trim() || null;
  const dedupeKey = `${slotKey}::${label ?? ''}`;
  const seen = readSeenImpressions();
  if (seen.has(dedupeKey)) return;
  markSeenImpression(dedupeKey);

  try {
    void insertAdEvent('impression', slotKey, label, advertiserName);
  } catch {
    /* non-blocking */
  }
}

/** Records an ad click on any direct placement. */
export function trackAdClick(
  slotKey: string,
  adLabel?: string | null,
  advertiserName?: string | null
): void {
  if (analyticsUnavailable || isAdminPath() || !slotKey) return;
  try {
    void insertAdEvent('click', slotKey, adLabel, advertiserName);
  } catch {
    /* non-blocking */
  }
}

/* ------------------------------------------------------------------ */
/* Article reactions (Like, Insightful, Important)                     */
/* ------------------------------------------------------------------ */

export async function fetchArticleReactions(articleId: string): Promise<{
  counts: Record<ReactionType, number>;
  mine: Record<ReactionType, boolean>;
  available: boolean;
}> {
  const counts: Record<ReactionType, number> = { like: 0, insightful: 0, important: 0 };
  const mine: Record<ReactionType, boolean> = { like: false, insightful: false, important: false };
  if (!UUID_RE.test(articleId)) return { counts, mine, available: false };

  try {
    const sessionHash = getSessionHash();
    const { data, error } = await getSupabase()
      .from('article_reactions')
      .select('reaction_type, session_hash')
      .eq('article_id', articleId);
    if (error) return { counts, mine, available: false };

    for (const row of data ?? []) {
      const t = row.reaction_type as ReactionType;
      if (t in counts) {
        counts[t]++;
        if (row.session_hash === sessionHash) mine[t] = true;
      }
    }
    return { counts, mine, available: true };
  } catch {
    return { counts, mine, available: false };
  }
}

export async function toggleArticleReaction(
  articleId: string,
  reactionType: ReactionType,
  currentlyActive: boolean
): Promise<boolean> {
  if (!UUID_RE.test(articleId)) return !currentlyActive;
  const sessionHash = getSessionHash();

  try {
    const sb = getSupabase();
    if (currentlyActive) {
      await sb
        .from('article_reactions')
        .delete()
        .eq('article_id', articleId)
        .eq('session_hash', sessionHash)
        .eq('reaction_type', reactionType);
      return false;
    }
    await sb.from('article_reactions').insert({
      article_id: articleId,
      session_hash: sessionHash,
      reaction_type: reactionType,
    });
    return true;
  } catch {
    return !currentlyActive;
  }
}

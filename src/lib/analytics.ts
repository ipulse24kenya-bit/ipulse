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
  isBot: boolean;
}

export interface LandingReferral {
  platform: string;
  referrerHost: string | null;
  utmSource: string | null;
}

const BOT_UA_RE =
  /(bot|crawler|spider|headless|lighthouse|pagespeed|puppeteer|playwright|selenium|phantom|curl|wget|python-requests|go-http-client|axios|node-fetch|facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|applebot|bingpreview|googlebot|bingbot|yandex|baiduspider|duckduckbot|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|oai-searchbot|chatgpt-user|claudebot|anthropic-ai|perplexitybot|amazonbot|ccbot|uptime|pingdom|statuscake|datadog|vercel)/i;

const PROBE_PATH_RE =
  /(\.php|\.env|\.git|\.xml|\.txt|\.json|\.asp|\.aspx|\.jsp|\/wp-admin|\/wp-login|\/wp-content|\/wp-includes|\/xmlrpc|\/cgi-bin|\/feed(\/|$)|\/api\/|\/\.well-known)/i;

const KNOWN_STATIC_PATHS = new Set([
  '/',
  '/about',
  '/contact',
  '/privacy-policy',
  '/watch',
  '/listen',
  '/advertise',
]);

let memorySessionHash = '';
let memoryGeo: GeoInfo | null = null;
let geoPromise: Promise<GeoInfo> | null = null;
let memoryLandingRef: LandingReferral | null = null;
const memoryImpressions = new Set<string>();
const pendingAdImpressions = new Set<string>();
const recentPageViews = new Map<string, { viewId: string; ts: number }>();
const recentAdClicks = new Map<string, number>();
const confirmedViewIds = new Set<string>();
let humanEngaged = false;
let engagementPromise: Promise<boolean> | null = null;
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
  const raw = path ?? window.location.pathname;
  const pathname = raw.split(/[?#]/)[0].toLowerCase();
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function currentPath(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.pathname || '/'}${window.location.search || ''}`;
}

export function isValidPublicPath(rawPath?: string): boolean {
  if (typeof window === 'undefined') return false;
  const input = (rawPath ?? window.location.pathname ?? '/').trim();
  if (!input) return false;
  const pathOnly = input.split(/[?#]/)[0];
  if (!pathOnly.startsWith('/')) return false;
  if (isAdminPath(pathOnly)) return false;
  if (PROBE_PATH_RE.test(pathOnly)) return false;

  const clean = pathOnly.length > 1 ? pathOnly.replace(/\/+$/, '') : pathOnly;
  const lower = clean.toLowerCase();
  if (KNOWN_STATIC_PATHS.has(lower)) return true;
  if (/^\/story\/[^/]+$/i.test(clean)) return true;
  if (/^\/(category|edition)\/[^/]+$/i.test(clean)) return true;
  return false;
}

function hasAutomatedEnvironment(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || typeof document === 'undefined') {
    return true;
  }
  const nav = navigator as Navigator & { webdriver?: boolean };
  const win = window as Window & {
    callPhantom?: unknown;
    _phantom?: unknown;
    __nightmare?: unknown;
  };
  if (nav.webdriver === true || Boolean(win.callPhantom) || Boolean(win._phantom) || Boolean(win.__nightmare)) {
    return true;
  }
  const ua = (navigator.userAgent || '').trim();
  if (!ua || BOT_UA_RE.test(ua)) return true;
  if (memoryGeo?.isBot) return true;
  return false;
}

function evaluateBotGuard(path?: string, opts?: { allowHidden?: boolean }): boolean {
  if (hasAutomatedEnvironment()) return true;
  if (!opts?.allowHidden && document.visibilityState !== 'visible') return true;
  const targetPath = path ?? currentPath();
  if (isAdminPath(targetPath)) return true;
  if (!isValidPublicPath(targetPath)) return true;
  return false;
}

/**
 * Returns true if the current browser/request looks automated, hidden/prerendered,
 * inside `/admin`, or targeting an invalid/probe route.
 */
export function isLikelyBotOrNonHuman(path?: string): boolean {
  return evaluateBotGuard(path, { allowHidden: false });
}

/**
 * Requires either a real interaction signal OR >= 1,500ms of continuous visible presence
 * before logging initial analytics events so instant scrapers and hidden prefetches drop.
 */
export function waitForHumanEngagement(): Promise<boolean> {
  if (humanEngaged) return Promise.resolve(!hasAutomatedEnvironment());
  if (hasAutomatedEnvironment()) return Promise.resolve(false);
  if (engagementPromise) return engagementPromise;

  engagementPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    let visibleTimer: number | null = null;
    const interactionEvents = ['pointerdown', 'scroll', 'keydown', 'touchstart'] as const;

    const cleanup = () => {
      if (visibleTimer !== null) {
        window.clearTimeout(visibleTimer);
        visibleTimer = null;
      }
      for (const evt of interactionEvents) {
        window.removeEventListener(evt, onInteraction);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ok && !hasAutomatedEnvironment()) {
        humanEngaged = true;
        resolve(true);
      } else {
        engagementPromise = null;
        resolve(false);
      }
    };

    const armTimerIfVisible = () => {
      if (settled) return;
      if (hasAutomatedEnvironment()) {
        finish(false);
        return;
      }
      if (document.visibilityState === 'visible') {
        if (visibleTimer === null) {
          visibleTimer = window.setTimeout(() => {
            finish(document.visibilityState === 'visible');
          }, 1500);
        }
      } else if (visibleTimer !== null) {
        window.clearTimeout(visibleTimer);
        visibleTimer = null;
      }
    };

    const onInteraction = () => {
      if (document.visibilityState === 'visible') finish(true);
    };

    const onVisibilityChange = () => {
      armTimerIfVisible();
    };

    for (const evt of interactionEvents) {
      window.addEventListener(evt, onInteraction, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    armTimerIfVisible();
  });

  return engagementPromise;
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
      if (parsed && typeof parsed.country === 'string' && typeof parsed.isBot === 'boolean') {
        memoryGeo = parsed;
        return Promise.resolve(parsed);
      }
    }
  } catch {
    /* ignore */
  }

  if (geoPromise) return geoPromise;
  if (typeof fetch === 'undefined') {
    memoryGeo = { country: 'Unknown', city: null, isBot: true };
    return Promise.resolve(memoryGeo);
  }

  geoPromise = fetch('/api/geo')
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      const info: GeoInfo = {
        country: typeof json?.country === 'string' && json.country ? json.country : 'Unknown',
        city: typeof json?.city === 'string' && json.city ? json.city : null,
        isBot: Boolean(json?.isBot),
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
      const fallback: GeoInfo = { country: 'Unknown', city: null, isBot: false };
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
 * Records a public page view or story open after human engagement & bot verification,
 * and returns the client-generated `viewId` for subsequent duration tracking.
 * Skips `/admin`, probe/404 paths, hidden prerenders, and bots, and deduplicates
 * rapid double-mounts within the same page load.
 */
export function trackPageView(params: {
  path?: string;
  articleId?: string | null;
  articleTitle?: string | null;
}): string | null {
  const path = (params.path || currentPath()).slice(0, 500);
  if (analyticsUnavailable || isLikelyBotOrNonHuman(path)) return null;

  const articleId = params.articleId && UUID_RE.test(params.articleId) ? params.articleId : null;
  const dedupeKey = `${path}::${articleId ?? ''}`;
  const now = Date.now();
  const recent = recentPageViews.get(dedupeKey);
  if (recent && now - recent.ts < 5000) {
    return recent.viewId;
  }

  const viewId = randomUuid();
  recentPageViews.set(dedupeKey, { viewId, ts: now });

  try {
    const articleTitle = params.articleTitle?.trim() ? params.articleTitle.trim().slice(0, 300) : null;
    const sessionHash = getSessionHash();
    const referral = getLandingReferral();
    const deviceType = detectDeviceType();

    void Promise.all([waitForHumanEngagement(), getGeoContext()]).then(async ([engaged, geo]) => {
      if (!engaged || geo.isBot || analyticsUnavailable || evaluateBotGuard(path, { allowHidden: false })) {
        return;
      }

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
        if (!error) {
          confirmedViewIds.add(viewId);
          return;
        }
        if (isMissingAnalyticsTableError(error)) {
          analyticsUnavailable = true;
          return;
        }
        if (!deepColumnsUnavailable && isMissingDeepColumnError(error)) {
          deepColumnsUnavailable = true;
          const { error: baseErr } = await getSupabase().from('page_views').insert(baseRow);
          if (!baseErr) confirmedViewIds.add(viewId);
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

/** Updates reading duration (in seconds, capped at 3600s) for a previously confirmed human `viewId`. */
export function recordPageDuration(
  viewId: string | null | undefined,
  seconds: number,
  useKeepalive = false
): void {
  if (
    !viewId ||
    !confirmedViewIds.has(viewId) ||
    analyticsUnavailable ||
    deepColumnsUnavailable ||
    evaluateBotGuard(undefined, { allowHidden: true })
  ) {
    return;
  }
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
  const geo = await getGeoContext();
  if (geo.isBot || analyticsUnavailable || evaluateBotGuard(undefined, { allowHidden: eventType === 'click' })) {
    return;
  }

  const label = adLabel?.trim() || null;
  const advertiser = advertiserName?.trim() || label;
  const path = currentPath().slice(0, 500);
  const sessionHash = getSessionHash();
  const referral = getLandingReferral();
  const deviceType = detectDeviceType();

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

/**
 * Standard MRC ad viewability helper: invokes `onViewable` once the element has been
 * >= 50% in the viewport while the page is actively visible for at least `durationMs` (1,000ms)
 * and passes the human guard.
 */
export function observeAdViewability(
  el: Element | null,
  onViewable: () => void,
  opts?: { threshold?: number; durationMs?: number }
): () => void {
  if (!el || typeof window === 'undefined' || typeof document === 'undefined' || isLikelyBotOrNonHuman()) {
    return () => {};
  }

  const threshold = opts?.threshold ?? 0.5;
  const durationMs = opts?.durationMs ?? 1000;
  let fired = false;
  let inView = typeof IntersectionObserver === 'undefined';
  let timer: number | null = null;
  let observer: IntersectionObserver | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const sync = () => {
    if (fired) return;
    if (inView && document.visibilityState === 'visible' && !isLikelyBotOrNonHuman()) {
      if (timer === null) {
        timer = window.setTimeout(() => {
          timer = null;
          if (fired || !inView || isLikelyBotOrNonHuman()) return;
          fired = true;
          observer?.disconnect();
          document.removeEventListener('visibilitychange', sync);
          onViewable();
        }, durationMs);
      }
    } else {
      clearTimer();
    }
  };

  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting && e.intersectionRatio >= threshold);
        sync();
      },
      { threshold }
    );
    observer.observe(el);
  } else {
    sync();
  }

  document.addEventListener('visibilitychange', sync);

  return () => {
    fired = true;
    clearTimer();
    observer?.disconnect();
    document.removeEventListener('visibilitychange', sync);
  };
}

/** Records at most one impression per session per visible, human-verified `(slotKey, adLabel)`. */
export function trackAdImpressionOnce(
  slotKey: string,
  adLabel?: string | null,
  advertiserName?: string | null
): void {
  if (analyticsUnavailable || isLikelyBotOrNonHuman() || !slotKey) return;
  const label = adLabel?.trim() || null;
  const dedupeKey = `${slotKey}::${label ?? ''}`;
  const seen = readSeenImpressions();
  if (seen.has(dedupeKey) || pendingAdImpressions.has(dedupeKey)) return;
  pendingAdImpressions.add(dedupeKey);

  void Promise.all([waitForHumanEngagement(), getGeoContext()])
    .then(([engaged, geo]) => {
      if (!engaged || geo.isBot || analyticsUnavailable || isLikelyBotOrNonHuman()) {
        pendingAdImpressions.delete(dedupeKey);
        return;
      }
      if (readSeenImpressions().has(dedupeKey)) {
        pendingAdImpressions.delete(dedupeKey);
        return;
      }
      markSeenImpression(dedupeKey);
      pendingAdImpressions.delete(dedupeKey);
      return insertAdEvent('impression', slotKey, label, advertiserName);
    })
    .catch(() => {
      pendingAdImpressions.delete(dedupeKey);
    });
}

/** Records a human ad click on any direct placement (deduplicates rapid double clicks). */
export function trackAdClick(
  slotKey: string,
  adLabel?: string | null,
  advertiserName?: string | null
): void {
  if (analyticsUnavailable || isLikelyBotOrNonHuman() || !slotKey) return;
  const key = `${slotKey}::${adLabel?.trim() ?? ''}`;
  const now = Date.now();
  const last = recentAdClicks.get(key) ?? 0;
  if (now - last < 1000) return;
  recentAdClicks.set(key, now);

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

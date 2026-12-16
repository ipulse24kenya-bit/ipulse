import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Eye,
  FileDown,
  Globe2,
  Heart,
  Link2,
  MessageCircle,
  MousePointerClick,
  RefreshCw,
  Share2,
  Smartphone,
  Users,
} from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import { SLOT_ORDER } from '../../lib/advertising';
import { isMissingAnalyticsTableError, isMissingDeepColumnError } from '../../lib/analytics';
import { PUBLISHER } from '../../lib/trustPages';
import { Alert, Badge, Button, Card, SectionHeader, errorMessage, inputClass } from '../ui';

type Timeframe = 'today' | '7d' | '30d' | '6m';

interface PageViewRow {
  path: string;
  article_id: string | null;
  article_title: string | null;
  session_hash: string;
  created_at: string;
  country_code?: string | null;
  city?: string | null;
  referrer_platform?: string | null;
  device_type?: string | null;
  duration_seconds?: number | null;
}

interface AdEventRow {
  slot_key: string;
  ad_label: string | null;
  advertiser_name?: string | null;
  event_type: string;
  session_hash: string;
  created_at: string;
  country_code?: string | null;
  city?: string | null;
  referrer_platform?: string | null;
  device_type?: string | null;
}

interface ReactionRow {
  article_id: string;
  reaction_type: string;
  created_at: string;
}

interface BreakdownBar {
  label: string;
  count: number;
  pct: number;
}

const TIMEFRAMES: { key: Timeframe; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '6m', label: 'Monthly Breakdown' },
];

const UTM_PLATFORMS = [
  { label: 'Instagram', value: 'instagram' },
  { label: 'TikTok', value: 'tiktok' },
  { label: 'Facebook', value: 'facebook' },
  { label: 'X (Twitter)', value: 'x' },
  { label: 'YouTube', value: 'youtube' },
  { label: 'WhatsApp', value: 'whatsapp' },
] as const;

const DEVICE_LABELS: Record<string, string> = {
  phone: 'Phone',
  tablet: 'Tablet',
  desktop: 'Laptop / Desktop',
};

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

const regionNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

function countryName(code: string | null | undefined): string {
  const clean = (code || '').trim().toUpperCase();
  if (!clean || clean === 'UNKNOWN') return 'Unknown';
  if (regionNames && /^[A-Z]{2}$/.test(clean)) {
    return regionNames.of(clean) || clean;
  }
  return clean;
}

function startOfWindow(tf: Timeframe): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (tf === '7d') d.setDate(d.getDate() - 6);
  else if (tf === '30d') d.setDate(d.getDate() - 29);
  else if (tf === '6m') {
    d.setDate(1);
    d.setMonth(d.getMonth() - 5);
  }
  return d;
}

function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-KE', { month: 'short', year: 'numeric' });
}

function formatCtr(clicks: number, impressions: number): string {
  if (impressions <= 0) return '0.00%';
  return `${((clicks / impressions) * 100).toFixed(2)}%`;
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem ? `${m}m ${rem}s` : `${m}m`;
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildBars(counts: Map<string, number>, limit = 6): BreakdownBar[] {
  const total = [...counts.values()].reduce((acc, n) => acc + n, 0);
  if (total <= 0) return [];
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / total) * 1000) / 10,
    }));
}

function topListSummary(counts: Map<string, number>, limit = 2): string {
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  if (entries.length === 0) return '—';
  return entries.map(([k, v]) => `${k} (${v})`).join(', ');
}

async function fetchAllPageViews(sinceIso: string): Promise<{ rows: PageViewRow[]; deepMissing: boolean }> {
  const sb = getSupabase();
  const rows: PageViewRow[] = [];
  let deepMissing = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const cols = deepMissing
      ? 'path, article_id, article_title, session_hash, created_at'
      : 'path, article_id, article_title, session_hash, created_at, country_code, city, referrer_platform, device_type, duration_seconds';

    const { data, error } = await sb
      .from('page_views')
      .select(cols)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      if (!deepMissing && isMissingDeepColumnError(error)) {
        deepMissing = true;
        page--;
        continue;
      }
      throw error;
    }
    if (!data || data.length === 0) break;
    rows.push(...(data as unknown as PageViewRow[]));
    if (data.length < PAGE_SIZE) break;
  }
  return { rows, deepMissing };
}

async function fetchAllAdEvents(sinceIso: string): Promise<{ rows: AdEventRow[]; deepMissing: boolean }> {
  const sb = getSupabase();
  const rows: AdEventRow[] = [];
  let deepMissing = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const cols = deepMissing
      ? 'slot_key, ad_label, event_type, session_hash, created_at'
      : 'slot_key, ad_label, advertiser_name, event_type, session_hash, created_at, country_code, city, referrer_platform, device_type';

    const { data, error } = await sb
      .from('ad_events')
      .select(cols)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      if (!deepMissing && isMissingDeepColumnError(error)) {
        deepMissing = true;
        page--;
        continue;
      }
      throw error;
    }
    if (!data || data.length === 0) break;
    rows.push(...(data as unknown as AdEventRow[]));
    if (data.length < PAGE_SIZE) break;
  }
  return { rows, deepMissing };
}

async function fetchAllReactions(sinceIso: string): Promise<{ rows: ReactionRow[]; missing: boolean }> {
  try {
    const rows: ReactionRow[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error } = await getSupabase()
        .from('article_reactions')
        .select('article_id, reaction_type, created_at')
        .gte('created_at', sinceIso)
        .range(from, to);
      if (error) {
        if (isMissingAnalyticsTableError(error)) return { rows: [], missing: true };
        return { rows: [], missing: false };
      }
      if (!data || data.length === 0) break;
      rows.push(...data);
      if (data.length < PAGE_SIZE) break;
    }
    return { rows, missing: false };
  } catch {
    return { rows: [], missing: true };
  }
}

export const AnalyticsTab: React.FC = () => {
  const [timeframe, setTimeframe] = useState<Timeframe>('7d');
  const [slotFilter, setSlotFilter] = useState<string>('');
  const [campaignFilter, setCampaignFilter] = useState<string>('');
  const [pageViews, setPageViews] = useState<PageViewRow[]>([]);
  const [adEvents, setAdEvents] = useState<AdEventRow[]>([]);
  const [reactions, setReactions] = useState<ReactionRow[]>([]);
  const [slotLabels, setSlotLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [needsMigration008, setNeedsMigration008] = useState(false);
  const [needsMigration010, setNeedsMigration010] = useState(false);
  const [waCopied, setWaCopied] = useState(false);
  const [error, setError] = useState('');

  // Social Link Tagger state
  const [taggerOpen, setTaggerOpen] = useState(false);
  const [taggerUrl, setTaggerUrl] = useState('https://www.ipulse24.com/');
  const [taggerPlatform, setTaggerPlatform] = useState<string>('instagram');
  const [taggerCopied, setTaggerCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setNeedsMigration008(false);
    setNeedsMigration010(false);
    const sinceIso = startOfWindow(timeframe).toISOString();

    try {
      const [pvResult, aeResult, rxResult, slotsResult] = await Promise.allSettled([
        fetchAllPageViews(sinceIso),
        fetchAllAdEvents(sinceIso),
        fetchAllReactions(sinceIso),
        getSupabase().from('ad_slots').select('slot_key, label'),
      ]);

      if (slotsResult.status === 'fulfilled' && !slotsResult.value.error && slotsResult.value.data) {
        const map: Record<string, string> = {};
        for (const s of slotsResult.value.data) map[s.slot_key] = s.label;
        setSlotLabels(map);
      }

      if (pvResult.status === 'rejected') {
        if (isMissingAnalyticsTableError(pvResult.reason)) {
          setNeedsMigration008(true);
          setPageViews([]);
          setAdEvents([]);
          setReactions([]);
          return;
        }
        throw pvResult.reason;
      }

      if (aeResult.status === 'rejected') {
        if (isMissingAnalyticsTableError(aeResult.reason)) {
          setNeedsMigration008(true);
          setPageViews([]);
          setAdEvents([]);
          setReactions([]);
          return;
        }
        throw aeResult.reason;
      }

      const rx = rxResult.status === 'fulfilled' ? rxResult.value : { rows: [], missing: true };
      setPageViews(pvResult.value.rows);
      setAdEvents(aeResult.value.rows);
      setReactions(rx.rows);
      setNeedsMigration010(pvResult.value.deepMissing || aeResult.value.deepMissing || rx.missing);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [timeframe]);

  useEffect(() => {
    load();
  }, [load]);

  const kpis = useMemo(() => {
    const sessionStats = new Map<string, { views: number; maxDuration: number }>();
    let storyReads = 0;
    let totalStoryDuration = 0;
    let timedStoryViews = 0;

    for (const v of pageViews) {
      const cur = sessionStats.get(v.session_hash) ?? { views: 0, maxDuration: 0 };
      cur.views++;
      const dur = Number(v.duration_seconds ?? 0);
      if (dur > cur.maxDuration) cur.maxDuration = dur;
      sessionStats.set(v.session_hash, cur);

      if (v.article_id || v.article_title) {
        storyReads++;
        if (dur > 0) {
          totalStoryDuration += dur;
          timedStoryViews++;
        }
      }
    }

    let bouncedSessions = 0;
    for (const st of sessionStats.values()) {
      if (st.views === 1 && st.maxDuration < 15) bouncedSessions++;
    }
    const bounceRate =
      sessionStats.size > 0 ? `${((bouncedSessions / sessionStats.size) * 100).toFixed(1)}%` : '0.0%';

    const avgStorySeconds = timedStoryViews > 0 ? Math.round(totalStoryDuration / timedStoryViews) : 0;

    const allSessions = new Set(sessionStats.keys());
    let impressions = 0;
    let clicks = 0;
    for (const e of adEvents) {
      allSessions.add(e.session_hash);
      if (e.event_type === 'impression') impressions++;
      else if (e.event_type === 'click') clicks++;
    }

    return {
      totalPageViews: pageViews.length,
      uniqueSessions: allSessions.size,
      storyReads,
      bounceRate,
      avgStoryDuration: formatDuration(avgStorySeconds),
      totalReactions: reactions.length,
      impressions,
      clicks,
      ctr: formatCtr(clicks, impressions),
    };
  }, [pageViews, adEvents, reactions]);

  const audienceBreakdowns = useMemo(() => {
    const countryCounts = new Map<string, number>();
    const cityCounts = new Map<string, number>();
    const platformCounts = new Map<string, number>();
    const deviceCounts = new Map<string, number>();

    for (const v of pageViews) {
      const cName = countryName(v.country_code);
      countryCounts.set(cName, (countryCounts.get(cName) ?? 0) + 1);
      if (v.city && v.city.trim()) {
        const cityLabel = v.city.trim();
        cityCounts.set(cityLabel, (cityCounts.get(cityLabel) ?? 0) + 1);
      }
      const plat = v.referrer_platform?.trim() || 'Direct';
      platformCounts.set(plat, (platformCounts.get(plat) ?? 0) + 1);
      const dev = DEVICE_LABELS[v.device_type || 'desktop'] || 'Laptop / Desktop';
      deviceCounts.set(dev, (deviceCounts.get(dev) ?? 0) + 1);
    }

    return {
      countries: buildBars(countryCounts, 6),
      cities: buildBars(cityCounts, 6),
      platforms: buildBars(platformCounts, 8),
      devices: buildBars(deviceCounts, 3),
    };
  }, [pageViews]);

  const availableSlotKeys = useMemo(() => {
    const keys = new Set<string>(SLOT_ORDER);
    for (const e of adEvents) keys.add(e.slot_key);
    return [...keys];
  }, [adEvents]);

  const availableCampaigns = useMemo(() => {
    const names = new Set<string>();
    for (const e of adEvents) {
      names.add((e.advertiser_name || e.ad_label)?.trim() || 'Unlabelled Campaign');
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [adEvents]);

  const filteredAdEvents = useMemo(
    () =>
      adEvents.filter((e) => {
        if (slotFilter && e.slot_key !== slotFilter) return false;
        const customer = (e.advertiser_name || e.ad_label)?.trim() || 'Unlabelled Campaign';
        if (campaignFilter && customer !== campaignFilter) return false;
        return true;
      }),
    [adEvents, slotFilter, campaignFilter]
  );

  const campaignRows = useMemo(() => {
    const grouped = new Map<
      string,
      {
        slotKey: string;
        adLabel: string;
        impressions: number;
        clicks: number;
        countries: Map<string, number>;
        platforms: Map<string, number>;
      }
    >();

    for (const e of filteredAdEvents) {
      const adLabel = (e.advertiser_name || e.ad_label)?.trim() || 'Unlabelled Campaign';
      const key = `${e.slot_key}::${adLabel}`;
      const existing = grouped.get(key) ?? {
        slotKey: e.slot_key,
        adLabel,
        impressions: 0,
        clicks: 0,
        countries: new Map<string, number>(),
        platforms: new Map<string, number>(),
      };
      if (e.event_type === 'impression') existing.impressions++;
      else if (e.event_type === 'click') existing.clicks++;

      const cName = countryName(e.country_code);
      if (cName !== 'Unknown') existing.countries.set(cName, (existing.countries.get(cName) ?? 0) + 1);
      const plat = e.referrer_platform?.trim() || 'Direct';
      existing.platforms.set(plat, (existing.platforms.get(plat) ?? 0) + 1);

      grouped.set(key, existing);
    }

    return [...grouped.values()].sort(
      (a, b) => b.impressions - a.impressions || b.clicks - a.clicks || a.slotKey.localeCompare(b.slotKey)
    );
  }, [filteredAdEvents]);

  const reportSummary = useMemo(() => {
    let impressions = 0;
    let clicks = 0;
    const countryCounts = new Map<string, number>();
    const platformCounts = new Map<string, number>();
    const deviceCounts = new Map<string, number>();
    const cityCounts = new Map<string, number>();

    for (const e of filteredAdEvents) {
      if (e.event_type === 'impression') impressions++;
      else if (e.event_type === 'click') clicks++;
      const cName = countryName(e.country_code);
      countryCounts.set(cName, (countryCounts.get(cName) ?? 0) + 1);
      if (e.city?.trim()) cityCounts.set(e.city.trim(), (cityCounts.get(e.city.trim()) ?? 0) + 1);
      const plat = e.referrer_platform?.trim() || 'Direct';
      platformCounts.set(plat, (platformCounts.get(plat) ?? 0) + 1);
      const dev = DEVICE_LABELS[e.device_type || 'desktop'] || 'Laptop / Desktop';
      deviceCounts.set(dev, (deviceCounts.get(dev) ?? 0) + 1);
    }

    const useFilteredAudience = Boolean(campaignFilter || slotFilter) && filteredAdEvents.length > 0;
    return {
      impressions,
      clicks,
      ctr: formatCtr(clicks, impressions),
      countries: useFilteredAudience ? buildBars(countryCounts, 6) : audienceBreakdowns.countries,
      cities: useFilteredAudience ? buildBars(cityCounts, 5) : audienceBreakdowns.cities,
      platforms: useFilteredAudience ? buildBars(platformCounts, 6) : audienceBreakdowns.platforms,
      devices: useFilteredAudience ? buildBars(deviceCounts, 3) : audienceBreakdowns.devices,
    };
  }, [filteredAdEvents, campaignFilter, slotFilter, audienceBreakdowns]);

  const topStories = useMemo(() => {
    const rxByArticle = new Map<string, { like: number; insightful: number; important: number; total: number }>();
    for (const r of reactions) {
      const cur = rxByArticle.get(r.article_id) ?? { like: 0, insightful: 0, important: 0, total: 0 };
      if (r.reaction_type === 'like') cur.like++;
      else if (r.reaction_type === 'insightful') cur.insightful++;
      else if (r.reaction_type === 'important') cur.important++;
      cur.total++;
      rxByArticle.set(r.article_id, cur);
    }

    const grouped = new Map<
      string,
      {
        key: string;
        articleId: string | null;
        title: string;
        path: string;
        views: number;
        bounces: number;
        totalDuration: number;
        timedViews: number;
        sessions: Set<string>;
      }
    >();

    for (const v of pageViews) {
      if (!v.article_id && !v.article_title) continue;
      const key = v.article_id || v.article_title || v.path;
      const existing = grouped.get(key) ?? {
        key,
        articleId: v.article_id,
        title: v.article_title || v.path,
        path: v.path,
        views: 0,
        bounces: 0,
        totalDuration: 0,
        timedViews: 0,
        sessions: new Set<string>(),
      };
      existing.views++;
      const dur = Number(v.duration_seconds ?? 0);
      if (dur > 0) {
        existing.totalDuration += dur;
        existing.timedViews++;
      }
      if (dur < 15) existing.bounces++;
      existing.sessions.add(v.session_hash);
      grouped.set(key, existing);
    }

    return [...grouped.values()]
      .map((s) => {
        const rx = s.articleId ? rxByArticle.get(s.articleId) : undefined;
        return {
          ...s,
          avgDuration: formatDuration(s.timedViews > 0 ? s.totalDuration / s.timedViews : 0),
          bounceRate: s.views > 0 ? `${((s.bounces / s.views) * 100).toFixed(0)}%` : '0%',
          reactions: rx ?? { like: 0, insightful: 0, important: 0, total: 0 },
        };
      })
      .sort((a, b) => b.views - a.views || b.reactions.total - a.reactions.total)
      .slice(0, 15);
  }, [pageViews, reactions]);

  const monthlyBreakdown = useMemo(() => {
    if (timeframe !== '6m') return [];
    const months: string[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    const buckets = new Map<
      string,
      { month: string; pageViews: number; storyReads: number; sessions: Set<string>; impressions: number; clicks: number }
    >();
    for (const m of months) {
      buckets.set(m, { month: m, pageViews: 0, storyReads: 0, sessions: new Set(), impressions: 0, clicks: 0 });
    }

    for (const v of pageViews) {
      const b = buckets.get(monthKey(v.created_at));
      if (!b) continue;
      b.pageViews++;
      if (v.article_id || v.article_title) b.storyReads++;
      b.sessions.add(v.session_hash);
    }

    for (const e of adEvents) {
      const b = buckets.get(monthKey(e.created_at));
      if (!b) continue;
      b.sessions.add(e.session_hash);
      if (e.event_type === 'impression') b.impressions++;
      else if (e.event_type === 'click') b.clicks++;
    }

    return months.map((m) => buckets.get(m)!);
  }, [timeframe, pageViews, adEvents]);

  const dateRangeLabel = useMemo(() => {
    const fmt = (d: Date) => d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${fmt(startOfWindow(timeframe))} – ${fmt(new Date())}`;
  }, [timeframe]);

  const taggedUrl = useMemo(() => {
    const raw = taggerUrl.trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw.startsWith('http') ? raw : `https://www.ipulse24.com/${raw.replace(/^\/+/, '')}`);
      parsed.searchParams.set('utm_source', taggerPlatform);
      return parsed.toString();
    } catch {
      const sep = raw.includes('?') ? '&' : '?';
      return `${raw}${sep}utm_source=${encodeURIComponent(taggerPlatform)}`;
    }
  }, [taggerUrl, taggerPlatform]);

  const exportCsv = () => {
    const header = [
      'Timeframe',
      'Slot Key',
      'Placement Name',
      'Customer / Advertiser',
      'Impressions',
      'Clicks',
      'CTR (%)',
      'Top Countries',
      'Top Platforms',
    ];
    const tfLabel = TIMEFRAMES.find((t) => t.key === timeframe)?.label ?? timeframe;
    let totalImp = 0;
    let totalClk = 0;

    const lines = [
      header.map(csvCell).join(','),
      ...campaignRows.map((row) => {
        totalImp += row.impressions;
        totalClk += row.clicks;
        return [
          tfLabel,
          row.slotKey,
          slotLabels[row.slotKey] || row.slotKey,
          row.adLabel,
          row.impressions,
          row.clicks,
          formatCtr(row.clicks, row.impressions),
          topListSummary(row.countries, 3),
          topListSummary(row.platforms, 3),
        ]
          .map(csvCell)
          .join(',');
      }),
      [
        tfLabel,
        slotFilter || 'all',
        'TOTAL',
        campaignFilter || 'All Matching Campaigns',
        totalImp,
        totalClk,
        formatCtr(totalClk, totalImp),
        '',
        '',
      ]
        .map(csvCell)
        .join(','),
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `ipulse24-ad-performance-${timeframe}-${slotFilter || 'all'}-${dateSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const copyWhatsAppSummary = async () => {
    const tfLabel = TIMEFRAMES.find((t) => t.key === timeframe)?.label ?? timeframe;
    const topCountries = reportSummary.countries
      .slice(0, 3)
      .map((c) => `${c.label} (${c.pct}%)`)
      .join(', ');
    const topPlatforms = reportSummary.platforms
      .slice(0, 3)
      .map((p) => `${p.label} (${p.pct}%)`)
      .join(', ');

    const text = [
      `*iPulse24 Campaign Insights*`,
      `Client: ${campaignFilter || 'All Active Campaigns'}`,
      `Placement: ${slotFilter ? slotLabels[slotFilter] || slotFilter : 'All Placements'}`,
      `Period: ${tfLabel} (${dateRangeLabel})`,
      ``,
      `• Impressions: ${reportSummary.impressions.toLocaleString('en-KE')}`,
      `• Clicks: ${reportSummary.clicks.toLocaleString('en-KE')}`,
      `• CTR: ${reportSummary.ctr}`,
      `• Site Page Views: ${kpis.totalPageViews.toLocaleString('en-KE')} (${kpis.uniqueSessions.toLocaleString('en-KE')} unique daily reach)`,
      topCountries ? `• Top Countries: ${topCountries}` : '',
      topPlatforms ? `• Top Platforms: ${topPlatforms}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setWaCopied(true);
    window.setTimeout(() => setWaCopied(false), 2200);
  };

  const copyTaggedUrl = async () => {
    if (!taggedUrl) return;
    try {
      await navigator.clipboard.writeText(taggedUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = taggedUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setTaggerCopied(true);
    window.setTimeout(() => setTaggerCopied(false), 2000);
  };

  return (
    <>
      <div className="space-y-6 print:hidden">
        <SectionHeader
          title="Analytics"
          subtitle="First-party audience geo, referrals, engaged story time, reactions, and client campaign insights."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 bg-white rounded-lg border border-gray-200">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.key}
                    type="button"
                    onClick={() => setTimeframe(tf.key)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      timeframe === tf.key ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="secondary" loading={loading} onClick={load}>
                {!loading && <RefreshCw className="w-3 h-3" />}
                Refresh
              </Button>
            </div>
          }
        />

        {needsMigration008 && (
          <Alert tone="info">
            Run <code className="font-mono font-semibold">supabase/migrations/008_analytics_events.sql</code> in Supabase
            SQL Editor to activate <code className="font-mono">page_views</code> and{' '}
            <code className="font-mono">ad_events</code>.
          </Alert>
        )}

        {!needsMigration008 && needsMigration010 && (
          <Alert tone="info">
            Run <code className="font-mono font-semibold">supabase/migrations/010_deep_analytics_and_reactions.sql</code>{' '}
            in Supabase SQL Editor to enable country/city geo, social referrals, device split, reading duration, and
            reader reactions.
          </Alert>
        )}

        {error && <Alert tone="error">{error}</Alert>}

        {/* 8 Headline KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Total Page Views</span>
              <Eye className="w-4 h-4 text-[#D90429]" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.totalPageViews.toLocaleString('en-KE')}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {loading ? '' : `${kpis.storyReads.toLocaleString('en-KE')} story reads`}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Unique Daily Sessions</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.uniqueSessions.toLocaleString('en-KE')}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Bounce Rate</span>
              <Activity className="w-4 h-4 text-amber-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">{loading ? '—' : kpis.bounceRate}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">1 view &amp; &lt; 15s engaged</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Avg. Time per Story</span>
              <Clock className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.avgStoryDuration}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Total Reactions</span>
              <Heart className="w-4 h-4 text-rose-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.totalReactions.toLocaleString('en-KE')}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Total Ad Impressions</span>
              <BarChart3 className="w-4 h-4 text-sky-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.impressions.toLocaleString('en-KE')}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Total Ad Clicks</span>
              <MousePointerClick className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">
              {loading ? '—' : kpis.clicks.toLocaleString('en-KE')}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
              <span>Overall Ad CTR</span>
              <BarChart3 className="w-4 h-4 text-purple-600" />
            </div>
            <p className="mt-2 font-serif text-2xl font-black text-gray-900">{loading ? '—' : kpis.ctr}</p>
          </Card>
        </div>

        {/* Audience Geo, Platform & Device Breakdowns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[#D90429]" />
              <h3 className="font-bold text-sm text-gray-900">Audience by Country &amp; Cities</h3>
            </div>
            {audienceBreakdowns.countries.length === 0 ? (
              <p className="text-xs text-gray-400">No country data recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {audienceBreakdowns.countries.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-500">
                        {item.count.toLocaleString('en-KE')} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#D90429]" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {audienceBreakdowns.cities.length > 0 && (
              <div className="pt-2 border-t border-gray-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Top Cities</p>
                <div className="flex flex-wrap gap-1.5">
                  {audienceBreakdowns.cities.map((c) => (
                    <Badge key={c.label}>
                      {c.label}: {c.count}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-sm text-gray-900">Traffic by Platform</h3>
            </div>
            {audienceBreakdowns.platforms.length === 0 ? (
              <p className="text-xs text-gray-400">No referral data recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {audienceBreakdowns.platforms.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-500">
                        {item.count.toLocaleString('en-KE')} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-sm text-gray-900">Device Breakdown</h3>
            </div>
            {audienceBreakdowns.devices.length === 0 ? (
              <p className="text-xs text-gray-400">No device data recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {audienceBreakdowns.devices.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-500">
                        {item.count.toLocaleString('en-KE')} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Monthly Breakdown (last 6 months) */}
        {timeframe === '6m' && (
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900">Monthly Breakdown (Last 6 Months)</h3>
              <Badge tone="blue">6-Month Rollup</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5">Month</th>
                    <th className="px-4 py-2.5 text-right">Page Views</th>
                    <th className="px-4 py-2.5 text-right">Daily Sessions</th>
                    <th className="px-4 py-2.5 text-right">Story Reads</th>
                    <th className="px-4 py-2.5 text-right">Ad Impressions</th>
                    <th className="px-4 py-2.5 text-right">Ad Clicks</th>
                    <th className="px-4 py-2.5 text-right">Ad CTR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {monthlyBreakdown.map((m) => (
                    <tr key={m.month} className="hover:bg-gray-50/70">
                      <td className="px-4 py-2.5 font-semibold text-gray-900">{formatMonthLabel(m.month)}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.pageViews.toLocaleString('en-KE')}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.sessions.size.toLocaleString('en-KE')}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.storyReads.toLocaleString('en-KE')}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.impressions.toLocaleString('en-KE')}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{m.clicks.toLocaleString('en-KE')}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">
                        {formatCtr(m.clicks, m.impressions)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Per-Customer Ad Performance */}
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-gray-900">Per-Customer Ad Performance</h3>
              <p className="text-[11px] text-gray-500">
                Filter by customer or slot, then export PDF Insights, WhatsApp Summary, or CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                aria-label="Filter by customer or advertiser"
                className={`${inputClass} !py-1.5 sm:!text-xs !w-auto`}
              >
                <option value="">All customers</option>
                {availableCampaigns.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={slotFilter}
                onChange={(e) => setSlotFilter(e.target.value)}
                aria-label="Filter by ad placement"
                className={`${inputClass} !py-1.5 sm:!text-xs !w-auto`}
              >
                <option value="">All placements</option>
                {availableSlotKeys.map((k) => (
                  <option key={k} value={k}>
                    {slotLabels[k] ? `${slotLabels[k]} (${k})` : k}
                  </option>
                ))}
              </select>
              <Button size="sm" variant="secondary" onClick={copyWhatsAppSummary} disabled={loading}>
                {waCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <MessageCircle className="w-3 h-3" />}
                {waCopied ? 'Copied!' : 'Copy WhatsApp Summary'}
              </Button>
              <Button size="sm" variant="secondary" onClick={exportCsv} disabled={loading || campaignRows.length === 0}>
                <Download className="w-3 h-3" /> Export CSV
              </Button>
              <Button size="sm" onClick={() => window.print()} disabled={loading}>
                <FileDown className="w-3 h-3" /> Download PDF Report
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Placement</th>
                  <th className="px-4 py-2.5">Customer / Advertiser</th>
                  <th className="px-4 py-2.5 text-right">Impressions</th>
                  <th className="px-4 py-2.5 text-right">Clicks</th>
                  <th className="px-4 py-2.5 text-right">CTR</th>
                  <th className="px-4 py-2.5">Top Countries</th>
                  <th className="px-4 py-2.5">Top Platforms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {!loading && campaignRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                      No ad impressions or clicks recorded in this timeframe yet.
                    </td>
                  </tr>
                )}
                {campaignRows.map((row) => (
                  <tr key={`${row.slotKey}::${row.adLabel}`} className="hover:bg-gray-50/70">
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-gray-900 block">{slotLabels[row.slotKey] || row.slotKey}</span>
                      <code className="text-[10px] text-gray-400">{row.slotKey}</code>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-gray-800">{row.adLabel}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.impressions.toLocaleString('en-KE')}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.clicks.toLocaleString('en-KE')}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">
                      {formatCtr(row.clicks, row.impressions)}
                    </td>
                    <td className="px-4 py-2.5 text-gray-600">{topListSummary(row.countries, 2)}</td>
                    <td className="px-4 py-2.5 text-gray-600">{topListSummary(row.platforms, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Per-Story Performance Table */}
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="font-bold text-sm text-gray-900">Top Stories</h3>
            <p className="text-[11px] text-gray-500">
              Views, average reading time, bounce rate, and reader reactions in the selected timeframe.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 w-12">#</th>
                  <th className="px-4 py-2.5">Story</th>
                  <th className="px-4 py-2.5 text-right">Views</th>
                  <th className="px-4 py-2.5 text-right">Avg. Time Spent</th>
                  <th className="px-4 py-2.5 text-right">Bounce Rate</th>
                  <th className="px-4 py-2.5 text-right">Reactions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {!loading && topStories.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                      No story reads recorded in this timeframe yet.
                    </td>
                  </tr>
                )}
                {topStories.map((story, idx) => (
                  <tr key={story.key} className="hover:bg-gray-50/70">
                    <td className="px-4 py-2.5 font-bold text-gray-400">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-serif font-bold text-gray-900 line-clamp-1">{story.title}</p>
                      <p className="text-[11px] text-gray-400 truncate">{story.path}</p>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-gray-900">
                      {story.views.toLocaleString('en-KE')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-gray-700">{story.avgDuration}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-gray-600">{story.bounceRate}</td>
                    <td
                      className="px-4 py-2.5 text-right font-mono font-semibold text-[#D90429]"
                      title={`Like: ${story.reactions.like} · Insightful: ${story.reactions.insightful} · Important: ${story.reactions.important}`}
                    >
                      {story.reactions.total.toLocaleString('en-KE')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Collapsible Social Link Tagger */}
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setTaggerOpen((o) => !o)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#D90429]" />
              <div>
                <h3 className="font-bold text-sm text-gray-900">Social Link Tagger</h3>
                <p className="text-[11px] text-gray-500">
                  Create tracked <code className="font-mono">?utm_source=</code> links for Instagram bio, TikTok,
                  WhatsApp channels, and X posts.
                </p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${taggerOpen ? 'rotate-180' : ''}`} />
          </button>

          {taggerOpen && (
            <div className="p-4 pt-3 border-t border-gray-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="url"
                  value={taggerUrl}
                  onChange={(e) => setTaggerUrl(e.target.value)}
                  placeholder="https://www.ipulse24.com/story/..."
                  aria-label="iPulse24 URL to tag"
                  className={`${inputClass} sm:col-span-8 sm:text-xs`}
                />
                <select
                  value={taggerPlatform}
                  onChange={(e) => setTaggerPlatform(e.target.value)}
                  aria-label="Social platform"
                  className={`${inputClass} sm:col-span-4 sm:text-xs`}
                >
                  {UTM_PLATFORMS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-2.5">
                <code className="text-xs text-gray-800 break-all flex-1">{taggedUrl}</code>
                <Button size="sm" variant="secondary" onClick={copyTaggedUrl} className="shrink-0">
                  {taggerCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {taggerCopied ? 'Copied!' : 'Copy Tracked Link'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Instagram-Insights-Style Client PDF Report (Print / Save as PDF) */}
      <section className="hidden print:block bg-white text-gray-900 space-y-5">
        <header className="flex items-start justify-between border-b-2 border-[#D90429] pb-4">
          <div className="space-y-1.5">
            <img src="/ipulse-logo-wide.png" alt="iPulse24" className="h-9 w-auto object-contain rounded-sm" />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#D90429]">
              Campaign Performance Insights
            </p>
            <h1 className="font-serif text-2xl font-black text-gray-900">
              {campaignFilter || 'All Active Campaigns'}
            </h1>
            <p className="text-xs text-gray-600">
              Placement:{' '}
              <strong className="text-gray-900">
                {slotFilter ? `${slotLabels[slotFilter] || slotFilter} (${slotFilter})` : 'All Placements'}
              </strong>
            </p>
          </div>
          <div className="text-right text-xs text-gray-500 space-y-1">
            <p className="font-bold text-gray-900">{TIMEFRAMES.find((t) => t.key === timeframe)?.label}</p>
            <p>{dateRangeLabel}</p>
            <p className="text-[11px] text-gray-400">
              Generated {new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          </div>
        </header>

        {/* Bold Visual Metric Tiles */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Impressions</p>
            <p className="mt-1 font-serif text-2xl font-black text-gray-900">
              {reportSummary.impressions.toLocaleString('en-KE')}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Clicks</p>
            <p className="mt-1 font-serif text-2xl font-black text-gray-900">
              {reportSummary.clicks.toLocaleString('en-KE')}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">CTR (%)</p>
            <p className="mt-1 font-serif text-2xl font-black text-emerald-800">{reportSummary.ctr}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Site Page Views / Reach</p>
            <p className="mt-1 font-serif text-xl font-black text-gray-900">
              {kpis.totalPageViews.toLocaleString('en-KE')}
            </p>
            <p className="text-[10px] text-gray-500">{kpis.uniqueSessions.toLocaleString('en-KE')} unique daily reach</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Avg. Time on Story</p>
            <p className="mt-1 font-serif text-xl font-black text-gray-900">{kpis.avgStoryDuration}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Bounce Rate</p>
            <p className="mt-1 font-serif text-xl font-black text-gray-900">{kpis.bounceRate}</p>
          </div>
        </div>

        {/* Country, Platform & Device Horizontal Progress-Bar Breakdowns */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-900">
              Audience by Country
            </h2>
            {reportSummary.countries.length === 0 ? (
              <p className="text-xs text-gray-400">No country data yet.</p>
            ) : (
              <div className="space-y-2">
                {reportSummary.countries.map((item) => (
                  <div key={item.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-600">{item.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#D90429]" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {reportSummary.cities.length > 0 && (
              <p className="text-[10px] text-gray-500 pt-1 border-t border-gray-100">
                Top cities: {reportSummary.cities.map((c) => `${c.label} (${c.count})`).join(', ')}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-900">
              Traffic by Platform
            </h2>
            {reportSummary.platforms.length === 0 ? (
              <p className="text-xs text-gray-400">No platform data yet.</p>
            ) : (
              <div className="space-y-2">
                {reportSummary.platforms.map((item) => (
                  <div key={item.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-600">{item.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-900">
              Device Split
            </h2>
            {reportSummary.devices.length === 0 ? (
              <p className="text-xs text-gray-400">No device data yet.</p>
            ) : (
              <div className="space-y-2">
                {reportSummary.devices.map((item) => (
                  <div key={item.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-gray-800 truncate">{item.label}</span>
                      <span className="font-mono text-gray-600">{item.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(4, item.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Placement Table */}
        <div className="rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">Placement Breakdown</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider border-b border-gray-200">
              <tr>
                <th className="px-3 py-2">Placement</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2 text-right">Impressions</th>
                <th className="px-3 py-2 text-right">Clicks</th>
                <th className="px-3 py-2 text-right">CTR</th>
                <th className="px-3 py-2">Top Countries</th>
                <th className="px-3 py-2">Top Platforms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {campaignRows.map((row) => (
                <tr key={`pdf-${row.slotKey}::${row.adLabel}`}>
                  <td className="px-3 py-2 font-semibold text-gray-900">{slotLabels[row.slotKey] || row.slotKey}</td>
                  <td className="px-3 py-2 text-gray-700">{row.adLabel}</td>
                  <td className="px-3 py-2 text-right font-mono">{row.impressions.toLocaleString('en-KE')}</td>
                  <td className="px-3 py-2 text-right font-mono">{row.clicks.toLocaleString('en-KE')}</td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                    {formatCtr(row.clicks, row.impressions)}
                  </td>
                  <td className="px-3 py-2 text-gray-600">{topListSummary(row.countries, 2)}</td>
                  <td className="px-3 py-2 text-gray-600">{topListSummary(row.platforms, 2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 border-t border-gray-200 font-bold">
              <tr>
                <td className="px-3 py-2 text-gray-900" colSpan={2}>
                  Total
                </td>
                <td className="px-3 py-2 text-right font-mono">{reportSummary.impressions.toLocaleString('en-KE')}</td>
                <td className="px-3 py-2 text-right font-mono">{reportSummary.clicks.toLocaleString('en-KE')}</td>
                <td className="px-3 py-2 text-right font-mono text-emerald-800">{reportSummary.ctr}</td>
                <td className="px-3 py-2" colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        <footer className="pt-3 border-t border-gray-200 flex items-center justify-between text-[10px] text-gray-500">
          <span>iPulse24 • Property of {PUBLISHER.name}</span>
          <span>
            {PUBLISHER.address} • {PUBLISHER.email} • {PUBLISHER.phone}
          </span>
        </footer>
      </section>
    </>
  );
};

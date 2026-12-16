import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Award,
  BookOpen,
  Download,
  Eye,
  Printer,
  RefreshCw,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import { isMissingAnalyticsTableError, isMissingDeepColumnError } from '../../lib/analytics';
import { Alert, Button, Card, SectionHeader, errorMessage } from '../ui';

type RangeKey = '24h' | '7d' | '30d' | 'all';
type SeriesKey = 'siteImpressions' | 'storyImpressions' | 'uniqueReaders' | 'adImpressions';

interface PageViewRow {
  path: string;
  article_id: string | null;
  article_title: string | null;
  session_hash: string;
  created_at: string;
  device_type?: string | null;
}

interface AdImpressionRow {
  slot_key: string;
  session_hash: string;
  created_at: string;
}

interface BucketPoint {
  key: string;
  label: string;
  tooltipLabel: string;
  siteImpressions: number;
  storyImpressions: number;
  uniqueReaders: number;
  adImpressions: number;
}

interface CategoryDatum {
  category: string;
  impressions: number;
}

interface SplitSlice {
  name: string;
  value: number;
  pct: number;
  color: string;
}

const RANGES: { key: RangeKey; label: string }[] = [
  { key: '24h', label: '24H' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'all', label: 'All Time' },
];

const SERIES_META: {
  key: SeriesKey;
  label: string;
  color: string;
  dashed?: boolean;
}[] = [
  { key: 'siteImpressions', label: 'Site Impressions', color: '#dc2626' },
  { key: 'storyImpressions', label: 'Story Impressions', color: '#0f172a' },
  { key: 'uniqueReaders', label: 'Unique Readers', color: '#10b981' },
  { key: 'adImpressions', label: 'Ad Impressions', color: '#f59e0b', dashed: true },
];

const SERIES_BY_KEY = Object.fromEntries(SERIES_META.map((s) => [s.key, s])) as Record<
  SeriesKey,
  (typeof SERIES_META)[number]
>;

// Kenya / East Africa Time has no DST (permanent UTC+3).
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const PAGE_SIZE = 1000;
const MAX_PAGES = 25;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toEatDate(ms: number): Date {
  return new Date(ms + EAT_OFFSET_MS);
}

function eatHourKey(ms: number): string {
  const d = toEatDate(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}`;
}

function eatDayKey(ms: number): string {
  const d = toEatDate(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function formatEatHourLabel(ms: number): string {
  const d = toEatDate(ms);
  return `${pad2(d.getUTCHours())}:00`;
}

function formatEatHourTooltip(ms: number): string {
  const d = toEatDate(ms);
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]}, ${pad2(d.getUTCHours())}:00 EAT`;
}

function formatEatDayLabel(ms: number): string {
  const d = toEatDate(ms);
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]}`;
}

function formatEatDayTooltip(ms: number): string {
  const d = toEatDate(ms);
  return `${SHORT_DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} (EAT)`;
}

function startOfEatHourMs(ms: number): number {
  const shifted = ms + EAT_OFFSET_MS;
  return Math.floor(shifted / HOUR_MS) * HOUR_MS - EAT_OFFSET_MS;
}

function startOfEatDayMs(ms: number): number {
  const shifted = ms + EAT_OFFSET_MS;
  return Math.floor(shifted / DAY_MS) * DAY_MS - EAT_OFFSET_MS;
}

function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function fetchPageViewsSince(sinceIso: string | null): Promise<{
  rows: PageViewRow[];
  deepMissing: boolean;
}> {
  const sb = getSupabase();
  const rows: PageViewRow[] = [];
  let deepMissing = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const cols = deepMissing
      ? 'path, article_id, article_title, session_hash, created_at'
      : 'path, article_id, article_title, session_hash, created_at, device_type';

    let query = sb
      .from('page_views')
      .select(cols)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (sinceIso) query = query.gte('created_at', sinceIso);

    const { data, error } = await query;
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

async function fetchAdImpressionsSince(sinceIso: string | null): Promise<AdImpressionRow[]> {
  const sb = getSupabase();
  const rows: AdImpressionRow[] = [];

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = sb
      .from('ad_events')
      .select('slot_key, session_hash, created_at')
      .eq('event_type', 'impression')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (sinceIso) query = query.gte('created_at', sinceIso);

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return rows;
}

async function fetchArticleCategoryMap(): Promise<Map<string, string>> {
  const { data, error } = await getSupabase().from('articles').select('id, category').limit(2000);
  if (error || !data) return new Map();
  return new Map(data.map((a) => [a.id, a.category || 'Uncategorized']));
}

interface TooltipPayloadEntry {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string;
  color?: string;
  payload?: BucketPoint;
}

const DarkSeriesTooltip: React.FC<{
  active?: boolean;
  payload?: ReadonlyArray<TooltipPayloadEntry>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-neutral-950 text-white rounded-xl shadow-xl border border-neutral-800 px-3.5 py-2.5 text-xs min-w-[205px]">
      <p className="font-bold text-gray-200 pb-1.5 mb-1.5 border-b border-neutral-800">{point.tooltipLabel}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const key = String(entry.dataKey ?? '') as SeriesKey;
          const meta = SERIES_BY_KEY[key];
          const val = Number(entry.value ?? 0);
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-gray-300">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta?.color ?? entry.color ?? '#fff' }}
                />
                {meta?.label ?? String(entry.name ?? key)}
              </span>
              <span className="font-bold tabular-nums text-white">{val.toLocaleString()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const DarkCategoryTooltip: React.FC<{
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: CategoryDatum }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="bg-neutral-950 text-white rounded-xl shadow-xl border border-neutral-800 px-3 py-2 text-xs">
      <p className="font-bold text-white">{item.category}</p>
      <p className="text-gray-300 mt-0.5 tabular-nums">
        {item.impressions.toLocaleString()} story {item.impressions === 1 ? 'impression' : 'impressions'}
      </p>
    </div>
  );
};

const DarkSplitTooltip: React.FC<{
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: SplitSlice }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="bg-neutral-950 text-white rounded-xl shadow-xl border border-neutral-800 px-3 py-2 text-xs">
      <p className="font-bold text-white">{item.name}</p>
      <p className="text-gray-300 mt-0.5 tabular-nums">
        {item.value.toLocaleString()} ({item.pct}%)
      </p>
    </div>
  );
};

const DeltaBadge: React.FC<{ delta: number | null; isAllTime: boolean }> = ({ delta, isAllTime }) => {
  if (isAllTime) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-bold">
        All time
      </span>
    );
  }
  if (delta === null) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 text-[10px] font-semibold">
        No prior data
      </span>
    );
  }
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
        <TrendingUp className="w-2.5 h-2.5" />+{delta}% vs prior period
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">
        <TrendingDown className="w-2.5 h-2.5" />
        {delta}% vs prior period
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-bold">
      0% vs prior period
    </span>
  );
};

export const ImpressionsTab: React.FC = () => {
  const [range, setRange] = useState<RangeKey>('7d');
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [deepMissing, setDeepMissing] = useState(false);
  const [error, setError] = useState('');

  const [pageViews, setPageViews] = useState<PageViewRow[]>([]);
  const [adImpressions, setAdImpressions] = useState<AdImpressionRow[]>([]);
  const [categoryMap, setCategoryMap] = useState<Map<string, string>>(new Map());
  const [anchorMs, setAnchorMs] = useState(() => Date.now());

  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    siteImpressions: true,
    storyImpressions: true,
    uniqueReaders: true,
    adImpressions: false,
  });

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setTableMissing(false);
    const nowMs = Date.now();
    setAnchorMs(nowMs);

    try {
      let sinceIso: string | null = null;
      if (range === '24h') {
        const curStart = startOfEatHourMs(nowMs) - 23 * HOUR_MS;
        sinceIso = new Date(curStart - 24 * HOUR_MS).toISOString();
      } else if (range === '7d') {
        const curStart = startOfEatDayMs(nowMs) - 6 * DAY_MS;
        sinceIso = new Date(curStart - 7 * DAY_MS).toISOString();
      } else if (range === '30d') {
        const curStart = startOfEatDayMs(nowMs) - 29 * DAY_MS;
        sinceIso = new Date(curStart - 30 * DAY_MS).toISOString();
      }

      const [pvRes, adRows, catMap] = await Promise.all([
        fetchPageViewsSince(sinceIso),
        fetchAdImpressionsSince(sinceIso),
        fetchArticleCategoryMap(),
      ]);

      setPageViews(pvRes.rows);
      setDeepMissing(pvRes.deepMissing);
      setAdImpressions(adRows);
      setCategoryMap(catMap);
    } catch (err) {
      if (isMissingAnalyticsTableError(err)) {
        setTableMissing(true);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const computed = useMemo(() => {
    const isHourly = range === '24h';
    const todayDayStart = startOfEatDayMs(anchorMs);
    const currentHourStart = startOfEatHourMs(anchorMs);

    let currentStartMs: number;
    let prevStartMs: number | null = null;

    if (range === '24h') {
      currentStartMs = currentHourStart - 23 * HOUR_MS;
      prevStartMs = currentStartMs - 24 * HOUR_MS;
    } else if (range === '7d') {
      currentStartMs = todayDayStart - 6 * DAY_MS;
      prevStartMs = currentStartMs - 7 * DAY_MS;
    } else if (range === '30d') {
      currentStartMs = todayDayStart - 29 * DAY_MS;
      prevStartMs = currentStartMs - 30 * DAY_MS;
    } else {
      let earliestMs = todayDayStart;
      for (const r of pageViews) {
        const t = Date.parse(r.created_at);
        if (!Number.isNaN(t) && t < earliestMs) earliestMs = t;
      }
      for (const r of adImpressions) {
        const t = Date.parse(r.created_at);
        if (!Number.isNaN(t) && t < earliestMs) earliestMs = t;
      }
      const earliestDayStart = startOfEatDayMs(earliestMs);
      const maxSpanStart = todayDayStart - 729 * DAY_MS;
      currentStartMs = Math.max(earliestDayStart, maxSpanStart);
    }

    const currentPageViews: PageViewRow[] = [];
    const prevPageViews: PageViewRow[] = [];
    for (const row of pageViews) {
      const t = Date.parse(row.created_at);
      if (Number.isNaN(t)) continue;
      if (t >= currentStartMs) currentPageViews.push(row);
      else if (prevStartMs !== null && t >= prevStartMs && t < currentStartMs) prevPageViews.push(row);
    }

    const currentAdImps: AdImpressionRow[] = [];
    const prevAdImps: AdImpressionRow[] = [];
    for (const row of adImpressions) {
      const t = Date.parse(row.created_at);
      if (Number.isNaN(t)) continue;
      if (t >= currentStartMs) currentAdImps.push(row);
      else if (prevStartMs !== null && t >= prevStartMs && t < currentStartMs) prevAdImps.push(row);
    }

    // Build contiguous zero-filled EAT buckets
    const buckets: BucketPoint[] = [];
    const bucketIndex = new Map<string, number>();
    const bucketSessions: Set<string>[] = [];

    if (isHourly) {
      for (let i = 0; i < 24; i++) {
        const ms = currentStartMs + i * HOUR_MS;
        const key = eatHourKey(ms);
        bucketIndex.set(key, buckets.length);
        bucketSessions.push(new Set());
        buckets.push({
          key,
          label: formatEatHourLabel(ms),
          tooltipLabel: formatEatHourTooltip(ms),
          siteImpressions: 0,
          storyImpressions: 0,
          uniqueReaders: 0,
          adImpressions: 0,
        });
      }
    } else {
      const daysCount = Math.max(1, Math.round((todayDayStart - currentStartMs) / DAY_MS) + 1);
      for (let i = 0; i < daysCount; i++) {
        const ms = currentStartMs + i * DAY_MS;
        const key = eatDayKey(ms);
        bucketIndex.set(key, buckets.length);
        bucketSessions.push(new Set());
        buckets.push({
          key,
          label: formatEatDayLabel(ms),
          tooltipLabel: formatEatDayTooltip(ms),
          siteImpressions: 0,
          storyImpressions: 0,
          uniqueReaders: 0,
          adImpressions: 0,
        });
      }
    }

    const curSessions = new Set<string>();
    const prevSessions = new Set<string>();
    let curStoryImps = 0;
    let prevStoryImps = 0;
    let feedViews = 0;
    let mobileViews = 0;
    let desktopViews = 0;
    const categoryCounts = new Map<string, number>();

    for (const r of currentPageViews) {
      if (r.session_hash) curSessions.add(r.session_hash);
      if (r.article_id) {
        curStoryImps++;
        const cat = categoryMap.get(r.article_id) ?? 'Uncategorized';
        categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
      } else {
        feedViews++;
      }

      if (r.device_type === 'phone' || r.device_type === 'tablet') mobileViews++;
      else if (r.device_type === 'desktop') desktopViews++;

      const ms = Date.parse(r.created_at);
      const key = isHourly ? eatHourKey(ms) : eatDayKey(ms);
      const idx = bucketIndex.get(key);
      if (idx !== undefined) {
        buckets[idx].siteImpressions++;
        if (r.article_id) buckets[idx].storyImpressions++;
        if (r.session_hash) bucketSessions[idx].add(r.session_hash);
      }
    }

    for (const r of currentAdImps) {
      const ms = Date.parse(r.created_at);
      const key = isHourly ? eatHourKey(ms) : eatDayKey(ms);
      const idx = bucketIndex.get(key);
      if (idx !== undefined) buckets[idx].adImpressions++;
    }

    for (let i = 0; i < buckets.length; i++) {
      buckets[i].uniqueReaders = bucketSessions[i].size;
    }

    const prevBucketCounts = new Map<string, number>();
    for (const r of prevPageViews) {
      if (r.session_hash) prevSessions.add(r.session_hash);
      if (r.article_id) prevStoryImps++;
      const ms = Date.parse(r.created_at);
      const k = isHourly ? eatHourKey(ms) : eatDayKey(ms);
      prevBucketCounts.set(k, (prevBucketCounts.get(k) ?? 0) + 1);
    }

    const totalSite = currentPageViews.length;
    const prevSite = prevPageViews.length;
    const uniqueReaders = curSessions.size;
    const prevUnique = prevSessions.size;

    const impsPerReader = uniqueReaders > 0 ? totalSite / uniqueReaders : 0;
    const prevImpsPerReader = prevUnique > 0 ? prevSite / prevUnique : 0;

    let peakBucket: BucketPoint | null = null;
    for (const b of buckets) {
      if (b.siteImpressions > 0 && (!peakBucket || b.siteImpressions > peakBucket.siteImpressions)) {
        peakBucket = b;
      }
    }
    const prevPeak = prevBucketCounts.size > 0 ? Math.max(...prevBucketCounts.values()) : 0;

    const categories: CategoryDatum[] = [...categoryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([category, impressions]) => ({ category, impressions }));

    const viewSplitTotal = feedViews + curStoryImps;
    const viewSplit: SplitSlice[] =
      viewSplitTotal > 0
        ? [
            {
              name: 'Story Views',
              value: curStoryImps,
              pct: Math.round((curStoryImps / viewSplitTotal) * 1000) / 10,
              color: '#dc2626',
            },
            {
              name: 'Homepage & Feeds',
              value: feedViews,
              pct: Math.round((feedViews / viewSplitTotal) * 1000) / 10,
              color: '#0f172a',
            },
          ]
        : [];

    const deviceTotal = mobileViews + desktopViews;

    return {
      buckets,
      totalSite,
      prevSite,
      curStoryImps,
      prevStoryImps,
      uniqueReaders,
      prevUnique,
      impsPerReader,
      prevImpsPerReader,
      peakBucket,
      prevPeak,
      totalAdImps: currentAdImps.length,
      categories,
      viewSplit,
      mobileViews,
      desktopViews,
      deviceTotal,
    };
  }, [range, anchorMs, pageViews, adImpressions, categoryMap]);

  const activeSeriesCount = SERIES_META.filter((s) => visibleSeries[s.key]).length;
  const isAllTime = range === 'all';
  const hasAnyImpressions = computed.totalSite > 0 || computed.totalAdImps > 0;

  const exportCsv = () => {
    const header = ['Bucket', 'Date/Time (EAT)', 'Site Impressions', 'Story Impressions', 'Unique Readers', 'Ad Impressions'];
    const lines = [header.map(csvCell).join(',')];
    for (const b of computed.buckets) {
      lines.push(
        [b.key, b.tooltipLabel, b.siteImpressions, b.storyImpressions, b.uniqueReaders, b.adImpressions]
          .map(csvCell)
          .join(',')
      );
    }
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ipulse24-impressions-${range}-${eatDayKey(Date.now())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <SectionHeader
          title="Impressions"
          subtitle="Site-wide views, story reads, unique readers, and ad delivery in East Africa Time (EAT)."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 bg-white rounded-lg border border-gray-200">
                {RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setRange(r.key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                      range === r.key ? 'bg-[#D90429] text-white' : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={load} loading={loading}>
                {!loading && <RefreshCw className="w-3.5 h-3.5" />}
                Refresh
              </Button>
              <Button variant="secondary" size="sm" onClick={exportCsv} disabled={computed.buckets.length === 0}>
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                Print Graph
              </Button>
            </div>
          }
        />
      </div>

      {/* Print-only title */}
      <div className="hidden print:flex items-center justify-between pb-3 mb-2 border-b-2 border-[#D90429]">
        <div>
          <h1 className="font-serif text-xl font-black text-gray-900">iPulse24 — Impressions Overview</h1>
          <p className="text-xs text-gray-500">
            Range: {RANGES.find((r) => r.key === range)?.label} • Timezone: Africa/Nairobi (EAT)
          </p>
        </div>
        <img src="/ipulse-logo-wide.png" alt="iPulse24" className="h-8 w-auto object-contain rounded-sm" />
      </div>

      {tableMissing && (
        <Alert tone="info">
          Impressions tracking uses <code className="font-mono font-semibold">public.page_views</code> and{' '}
          <code className="font-mono font-semibold">public.ad_events</code>. Run{' '}
          <code className="font-mono font-semibold">supabase/migrations/008_analytics_events.sql</code> in Supabase SQL
          Editor to start recording site impressions.
        </Alert>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold">
            <span>Total Site Impressions</span>
            <Eye className="w-4 h-4 text-[#dc2626]" />
          </div>
          <p className="font-serif text-2xl font-black text-gray-900 mt-1.5 tabular-nums">
            {loading ? '…' : computed.totalSite.toLocaleString()}
          </p>
          <div className="mt-2">
            <DeltaBadge delta={pctDelta(computed.totalSite, computed.prevSite)} isAllTime={isAllTime} />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold">
            <span>Story Impressions</span>
            <BookOpen className="w-4 h-4 text-slate-900" />
          </div>
          <p className="font-serif text-2xl font-black text-gray-900 mt-1.5 tabular-nums">
            {loading ? '…' : computed.curStoryImps.toLocaleString()}
          </p>
          <div className="mt-2">
            <DeltaBadge delta={pctDelta(computed.curStoryImps, computed.prevStoryImps)} isAllTime={isAllTime} />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold">
            <span>Unique Readers</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-serif text-2xl font-black text-gray-900 mt-1.5 tabular-nums">
            {loading ? '…' : computed.uniqueReaders.toLocaleString()}
          </p>
          <div className="mt-2">
            <DeltaBadge delta={pctDelta(computed.uniqueReaders, computed.prevUnique)} isAllTime={isAllTime} />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold">
            <span>Impressions / Reader</span>
            <Activity className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="font-serif text-2xl font-black text-gray-900 mt-1.5 tabular-nums">
            {loading ? '…' : computed.impsPerReader.toFixed(2)}
          </p>
          <div className="mt-2">
            <DeltaBadge
              delta={pctDelta(Math.round(computed.impsPerReader * 100), Math.round(computed.prevImpsPerReader * 100))}
              isAllTime={isAllTime}
            />
          </div>
        </Card>

        <Card className="p-4 col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold">
            <span>{range === '24h' ? 'Peak Hour' : 'Peak Day'}</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-serif text-2xl font-black text-gray-900 mt-1.5 tabular-nums">
            {loading ? '…' : computed.peakBucket ? computed.peakBucket.siteImpressions.toLocaleString() : '0'}
          </p>
          <p className="text-[11px] font-medium text-gray-500 truncate mt-0.5">
            {computed.peakBucket ? computed.peakBucket.tooltipLabel : 'No activity yet'}
          </p>
          <div className="mt-1.5">
            <DeltaBadge
              delta={
                computed.peakBucket ? pctDelta(computed.peakBucket.siteImpressions, computed.prevPeak) : null
              }
              isAllTime={isAllTime}
            />
          </div>
        </Card>
      </div>

      {/* Primary Chart: Site Impressions Over Time */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-base sm:text-lg font-black text-gray-900">Site Impressions Over Time</h3>
            <p className="text-[11px] text-gray-500">
              {range === '24h' ? 'Hourly EAT buckets (last 24 hours)' : 'Daily EAT buckets'} • Ad Impressions:{' '}
              <span className="font-semibold text-gray-700">{computed.totalAdImps.toLocaleString()}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 print:hidden">
            {SERIES_META.map((s) => {
              const active = visibleSeries[s.key];
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900 shadow-2xs'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color, opacity: active ? 1 : 0.4 }}
                  />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading && !hasAnyImpressions ? (
          <div className="h-[340px] flex items-center justify-center text-xs text-gray-400">
            Loading impressions timeline…
          </div>
        ) : !hasAnyImpressions ? (
          <div className="h-[340px] rounded-xl border border-dashed border-gray-200 bg-gray-50/70 flex flex-col items-center justify-center text-center px-4">
            <TrendingUp className="w-8 h-8 text-gray-300 mb-2" />
            <p className="text-sm font-bold text-gray-700">No impressions recorded in this time range</p>
            <p className="text-xs text-gray-500 mt-1 max-w-sm">
              Public homepage, category, and story views will appear here automatically as readers browse iPulse24.
            </p>
          </div>
        ) : activeSeriesCount === 0 ? (
          <div className="h-[340px] rounded-xl border border-dashed border-gray-200 bg-gray-50/70 flex items-center justify-center text-xs font-semibold text-gray-500">
            Enable at least one metric pill above to display the timeline.
          </div>
        ) : (
          <div className="w-full h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={computed.buckets} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="gradSite" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradStory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f172a" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradUnique" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  minTickGap={22}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  width={44}
                  allowDecimals={false}
                />
                <Tooltip content={<DarkSeriesTooltip />} />

                {visibleSeries.siteImpressions && (
                  <Area
                    type="monotone"
                    dataKey="siteImpressions"
                    name="Site Impressions"
                    stroke="#dc2626"
                    strokeWidth={2.5}
                    fill="url(#gradSite)"
                    activeDot={{ r: 4, strokeWidth: 0, fill: '#dc2626' }}
                  />
                )}
                {visibleSeries.storyImpressions && (
                  <Area
                    type="monotone"
                    dataKey="storyImpressions"
                    name="Story Impressions"
                    stroke="#0f172a"
                    strokeWidth={2}
                    fill="url(#gradStory)"
                    activeDot={{ r: 4, strokeWidth: 0, fill: '#0f172a' }}
                  />
                )}
                {visibleSeries.uniqueReaders && (
                  <Area
                    type="monotone"
                    dataKey="uniqueReaders"
                    name="Unique Readers"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#gradUnique)"
                    activeDot={{ r: 4, strokeWidth: 0, fill: '#10b981' }}
                  />
                )}
                {visibleSeries.adImpressions && (
                  <Area
                    type="monotone"
                    dataKey="adImpressions"
                    name="Ad Impressions"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill="none"
                    activeDot={{ r: 4, strokeWidth: 0, fill: '#f59e0b' }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Secondary Row: 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Impressions by News Category */}
        <Card className="p-4 sm:p-5">
          <div className="mb-3">
            <h3 className="font-serif text-base font-black text-gray-900">Impressions by News Category</h3>
            <p className="text-[11px] text-gray-500">Top categories ranked by published story impressions</p>
          </div>

          {computed.categories.length === 0 ? (
            <div className="h-[260px] rounded-xl border border-dashed border-gray-200 bg-gray-50/70 flex flex-col items-center justify-center text-center px-4">
              <BookOpen className="w-7 h-7 text-gray-300 mb-2" />
              <p className="text-xs font-bold text-gray-700">No story impressions in this range yet</p>
              <p className="text-[11px] text-gray-500 mt-1">
                Opens on <code className="font-mono">/story/…</code> will populate this category ranking.
              </p>
            </div>
          ) : (
            <div className="w-full h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={computed.categories}
                  layout="vertical"
                  margin={{ top: 4, right: 36, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6b7280', fontSize: 11 }}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    axisLine={false}
                    tickLine={false}
                    width={96}
                    tick={{ fill: '#111827', fontSize: 11, fontWeight: 700 }}
                  />
                  <Tooltip content={<DarkCategoryTooltip />} cursor={{ fill: 'rgba(220, 38, 38, 0.06)' }} />
                  <Bar dataKey="impressions" fill="#dc2626" radius={[0, 6, 6, 0]} barSize={20}>
                    <LabelList
                      dataKey="impressions"
                      position="right"
                      style={{ fill: '#374151', fontSize: 11, fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Right: Traffic & Impression Split */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-serif text-base font-black text-gray-900">Traffic &amp; Impression Split</h3>
            <p className="text-[11px] text-gray-500">Homepage &amp; feed reach vs. story reads, plus device split</p>
          </div>

          {computed.viewSplit.length === 0 ? (
            <div className="h-[220px] rounded-xl border border-dashed border-gray-200 bg-gray-50/70 flex flex-col items-center justify-center text-center px-4">
              <Eye className="w-7 h-7 text-gray-300 mb-2" />
              <p className="text-xs font-bold text-gray-700">No traffic split available yet</p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Donut: Homepage/Feed vs Story Views */}
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="w-[160px] h-[160px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={computed.viewSplit}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={46}
                        outerRadius={70}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {computed.viewSplit.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<DarkSplitTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex-1 w-full space-y-2.5">
                  {computed.viewSplit.map((slice) => (
                    <div
                      key={slice.name}
                      className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/70 px-3 py-2"
                    >
                      <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                        {slice.name}
                      </span>
                      <span className="text-xs font-extrabold text-gray-900 tabular-nums">
                        {slice.value.toLocaleString()}{' '}
                        <span className="text-[11px] font-semibold text-gray-500">({slice.pct}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile vs Desktop Impressions */}
              <div className="pt-3 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[#dc2626]" />
                    Mobile vs. Desktop Impressions
                  </span>
                  {deepMissing && (
                    <span className="text-[10px] text-amber-700 font-semibold">Run migration 010 for device split</span>
                  )}
                </div>

                {computed.deviceTotal > 0 ? (
                  <>
                    <div className="h-3 w-full rounded-full overflow-hidden bg-gray-100 flex">
                      <div
                        className="bg-[#dc2626] h-full transition-all"
                        style={{ width: `${(computed.mobileViews / computed.deviceTotal) * 100}%` }}
                      />
                      <div
                        className="bg-slate-900 h-full transition-all"
                        style={{ width: `${(computed.desktopViews / computed.deviceTotal) * 100}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-600 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#dc2626]" />
                        Mobile (Phone &amp; Tablet): {computed.mobileViews.toLocaleString()} (
                        {Math.round((computed.mobileViews / computed.deviceTotal) * 100)}%)
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-900" />
                        Desktop: {computed.desktopViews.toLocaleString()} (
                        {Math.round((computed.desktopViews / computed.deviceTotal) * 100)}%)
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-gray-500">
                    No device tags recorded in this window yet.
                  </p>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default ImpressionsTab;

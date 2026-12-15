import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Eye, MousePointerClick, Newspaper, RefreshCw, Users } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import { SLOT_ORDER } from '../../lib/advertising';
import { isMissingAnalyticsTableError } from '../../lib/analytics';
import { Alert, Badge, Button, Card, SectionHeader, errorMessage, inputClass } from '../ui';

type Timeframe = 'today' | '7d' | '30d' | '6m';

interface PageViewRow {
  path: string;
  article_id: string | null;
  article_title: string | null;
  session_hash: string;
  created_at: string;
}

interface AdEventRow {
  slot_key: string;
  ad_label: string | null;
  event_type: string;
  session_hash: string;
  created_at: string;
}

const TIMEFRAMES: { key: Timeframe; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '6m', label: 'Monthly Breakdown' },
];

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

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

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function fetchAllPageViews(sinceIso: string): Promise<PageViewRow[]> {
  const rows: PageViewRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await getSupabase()
      .from('page_views')
      .select('path, article_id, article_title, session_hash, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

async function fetchAllAdEvents(sinceIso: string): Promise<AdEventRow[]> {
  const rows: AdEventRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await getSupabase()
      .from('ad_events')
      .select('slot_key, ad_label, event_type, session_hash, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

export const AnalyticsTab: React.FC = () => {
  const [timeframe, setTimeframe] = useState<Timeframe>('7d');
  const [slotFilter, setSlotFilter] = useState<string>('');
  const [pageViews, setPageViews] = useState<PageViewRow[]>([]);
  const [adEvents, setAdEvents] = useState<AdEventRow[]>([]);
  const [slotLabels, setSlotLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setNeedsMigration(false);
    const sinceIso = startOfWindow(timeframe).toISOString();

    try {
      const [pvResult, aeResult, slotsResult] = await Promise.allSettled([
        fetchAllPageViews(sinceIso),
        fetchAllAdEvents(sinceIso),
        getSupabase().from('ad_slots').select('slot_key, label'),
      ]);

      if (slotsResult.status === 'fulfilled' && !slotsResult.value.error && slotsResult.value.data) {
        const map: Record<string, string> = {};
        for (const s of slotsResult.value.data) map[s.slot_key] = s.label;
        setSlotLabels(map);
      }

      if (pvResult.status === 'rejected') {
        if (isMissingAnalyticsTableError(pvResult.reason)) {
          setNeedsMigration(true);
          setPageViews([]);
          setAdEvents([]);
          return;
        }
        throw pvResult.reason;
      }

      if (aeResult.status === 'rejected') {
        if (isMissingAnalyticsTableError(aeResult.reason)) {
          setNeedsMigration(true);
          setPageViews([]);
          setAdEvents([]);
          return;
        }
        throw aeResult.reason;
      }

      setPageViews(pvResult.value);
      setAdEvents(aeResult.value);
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
    const sessions = new Set<string>();
    let storyReads = 0;
    for (const v of pageViews) {
      sessions.add(v.session_hash);
      if (v.article_id || v.article_title) storyReads++;
    }
    let impressions = 0;
    let clicks = 0;
    for (const e of adEvents) {
      sessions.add(e.session_hash);
      if (e.event_type === 'impression') impressions++;
      else if (e.event_type === 'click') clicks++;
    }
    return {
      totalPageViews: pageViews.length,
      uniqueSessions: sessions.size,
      storyReads,
      impressions,
      clicks,
      ctr: formatCtr(clicks, impressions),
    };
  }, [pageViews, adEvents]);

  const availableSlotKeys = useMemo(() => {
    const keys = new Set<string>(SLOT_ORDER);
    for (const e of adEvents) keys.add(e.slot_key);
    return [...keys];
  }, [adEvents]);

  const campaignRows = useMemo(() => {
    const filtered = slotFilter ? adEvents.filter((e) => e.slot_key === slotFilter) : adEvents;
    const grouped = new Map<
      string,
      { slotKey: string; adLabel: string; impressions: number; clicks: number }
    >();

    for (const e of filtered) {
      const adLabel = e.ad_label?.trim() || 'Unlabelled Campaign';
      const key = `${e.slot_key}::${adLabel}`;
      const existing = grouped.get(key) ?? {
        slotKey: e.slot_key,
        adLabel,
        impressions: 0,
        clicks: 0,
      };
      if (e.event_type === 'impression') existing.impressions++;
      else if (e.event_type === 'click') existing.clicks++;
      grouped.set(key, existing);
    }

    return [...grouped.values()].sort(
      (a, b) => b.impressions - a.impressions || b.clicks - a.clicks || a.slotKey.localeCompare(b.slotKey)
    );
  }, [adEvents, slotFilter]);

  const topStories = useMemo(() => {
    const grouped = new Map<
      string,
      { key: string; title: string; path: string; views: number; sessions: Set<string> }
    >();

    for (const v of pageViews) {
      if (!v.article_id && !v.article_title) continue;
      const key = v.article_id || v.article_title || v.path;
      const existing = grouped.get(key) ?? {
        key,
        title: v.article_title || v.path,
        path: v.path,
        views: 0,
        sessions: new Set<string>(),
      };
      existing.views++;
      existing.sessions.add(v.session_hash);
      grouped.set(key, existing);
    }

    return [...grouped.values()]
      .sort((a, b) => b.views - a.views || b.sessions.size - a.sessions.size)
      .slice(0, 15);
  }, [pageViews]);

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

  const exportCsv = () => {
    const header = ['Timeframe', 'Slot Key', 'Placement Name', 'Campaign / Advertiser', 'Impressions', 'Clicks', 'CTR (%)'];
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
        ]
          .map(csvCell)
          .join(',');
      }),
      [tfLabel, slotFilter || 'all', 'TOTAL', 'All Matching Campaigns', totalImp, totalClk, formatCtr(totalClk, totalImp)]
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

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Analytics"
        subtitle="First-party audience traffic, top stories, and sponsor campaign performance (Super Admin only)."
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

      {needsMigration && (
        <Alert tone="info">
          First-party analytics is ready to activate: run{' '}
          <code className="font-mono font-semibold">supabase/migrations/008_analytics_events.sql</code> in your
          Supabase SQL Editor to create <code className="font-mono">page_views</code> and{' '}
          <code className="font-mono">ad_events</code>.
        </Alert>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span>Total Page Views</span>
            <Eye className="w-4 h-4 text-[#D90429]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-black text-gray-900">
            {loading ? '—' : kpis.totalPageViews.toLocaleString('en-KE')}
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
            <span>Story Reads</span>
            <Newspaper className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 font-serif text-2xl font-black text-gray-900">
            {loading ? '—' : kpis.storyReads.toLocaleString('en-KE')}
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

        <Card className="p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span>Overall Ad CTR</span>
            <BarChart3 className="w-4 h-4 text-purple-600" />
          </div>
          <p className="mt-2 font-serif text-2xl font-black text-gray-900">{loading ? '—' : kpis.ctr}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            {loading ? '' : `${kpis.impressions.toLocaleString('en-KE')} impressions`}
          </p>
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

      {/* Per-Ad Campaign Performance */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-gray-900">Ad Campaign Performance</h3>
            <p className="text-[11px] text-gray-500">
              Impressions, clicks, and CTR by placement and advertiser — ready to export for client reporting.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button size="sm" variant="secondary" onClick={exportCsv} disabled={loading || campaignRows.length === 0}>
              <Download className="w-3 h-3" /> Export CSV
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5">Placement</th>
                <th className="px-4 py-2.5">Campaign / Advertiser</th>
                <th className="px-4 py-2.5 text-right">Impressions</th>
                <th className="px-4 py-2.5 text-right">Clicks</th>
                <th className="px-4 py-2.5 text-right">CTR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!loading && campaignRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Top Stories */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <h3 className="font-bold text-sm text-gray-900">Top Stories</h3>
          <p className="text-[11px] text-gray-500">Most-read articles in the selected timeframe.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5 w-12">#</th>
                <th className="px-4 py-2.5">Story</th>
                <th className="px-4 py-2.5 text-right">Views</th>
                <th className="px-4 py-2.5 text-right">Unique Daily Readers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {!loading && topStories.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-gray-400">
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
                  <td className="px-4 py-2.5 text-right font-mono text-gray-600">
                    {story.sessions.size.toLocaleString('en-KE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

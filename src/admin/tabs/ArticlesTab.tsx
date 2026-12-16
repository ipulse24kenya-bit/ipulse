import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Eye, EyeOff, Flame, Zap, AlertTriangle, Wrench } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { TablesInsert } from '../../lib/supabase/database.types';
import {
  demoteSlotDuplicates,
  EXCLUSIVE_SLOT_META,
  fetchLiveFrontPageArticles,
  findSlotConflicts,
  isExclusiveHeroSlot,
  resolveFrontPageSlots,
  saveArticleWithExclusivity,
  updateArticleStatusWithExclusivity,
  type ArticleRow,
  type ExclusiveHeroSlot,
  type FrontPageEdition,
  type HeroMainDemotionTarget,
  type SlotDemotionResult,
} from '../../lib/supabase/adminQueries';
import { NAV_CATEGORIES } from '../../lib/categories';
import { ARTICLE_COVER_SPEC } from '../../lib/advertising';
import { DEFAULT_SITE_SETTINGS, fetchSiteSettings, saveSiteSetting, type SiteSettings } from '../../lib/siteSettings';
import { slugify } from '../../lib/slug';
import {
  Alert, Badge, Button, Card, ConfirmDeleteButton, Drawer, Field, ImageField, SectionHeader, Toast, Toggle,
  errorMessage, formatDateTime, inputClass, statusTone,
} from '../ui';

const STATUSES = ['draft', 'published', 'archived'] as const;
const EDITIONS = ['kenya', 'international', 'both'] as const;
const PLACEMENTS = [
  { value: 'hero_main', label: 'Hero — Main (center)' },
  { value: 'hero_left', label: 'Hero — Left column' },
  { value: 'hero_sub', label: 'Hero — Sub cards (under main)' },
  { value: 'hero_right', label: 'Hero — Right column' },
  { value: 'feed', label: 'Feed (Kenya vs World)' },
] as const;
const PLACEMENT_LABEL: Record<string, string> = Object.fromEntries(PLACEMENTS.map((p) => [p.value, p.label]));

interface Filters {
  q: string;
  status: string;
  edition: string;
  category: string;
  placement: string;
}
const EMPTY_FILTERS: Filters = { q: '', status: '', edition: '', category: '', placement: '' };

const PLACEMENT_SHORT_LABEL: Record<string, string> = {
  hero_main: EXCLUSIVE_SLOT_META.hero_main.label,
  hero_left: EXCLUSIVE_SLOT_META.hero_left.label,
  hero_sub: 'Hero Sub',
  hero_right: EXCLUSIVE_SLOT_META.hero_right.label,
  feed: 'Standard Feed',
};

function formatSaveToast(article: ArticleRow, demotion: SlotDemotionResult): string {
  if (article.status === 'published') {
    const slotName = PLACEMENT_SHORT_LABEL[article.placement] ?? article.placement;
    const targetName = PLACEMENT_SHORT_LABEL[demotion.demotedTo] ?? demotion.demotedTo;
    const { demoted, cascadedToFeed } = demotion;

    if (demoted.length === 1) {
      const cascadeNote =
        cascadedToFeed.length > 0
          ? `, and "${cascadedToFeed[0].title}"${cascadedToFeed.length > 1 ? ` (+${cascadedToFeed.length - 1})` : ''} moved to Standard Feed`
          : '';
      return `"${article.title}" is now live in ${slotName}. "${demoted[0].title}" moved to ${targetName}${cascadeNote}.`;
    }
    if (demoted.length > 1) {
      return `"${article.title}" is now live in ${slotName}. Moved "${demoted[0].title}" and ${demoted.length - 1} other ${demoted.length - 1 === 1 ? 'story' : 'stories'} to ${targetName}.`;
    }
    return `"${article.title}" is now live in ${slotName}.`;
  }
  if (article.status === 'draft') {
    return `Saved draft "${article.title}". Live front page unchanged.`;
  }
  return `Archived "${article.title}".`;
}

export const ArticlesTab: React.FC<{ userId: string }> = ({ userId }) => {
  const [rows, setRows] = useState<ArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [frontPageRows, setFrontPageRows] = useState<ArticleRow[]>([]);
  const [frontPageLoading, setFrontPageLoading] = useState(true);
  const [frontPageEdition, setFrontPageEdition] = useState<FrontPageEdition>('kenya');
  const [fixingSlot, setFixingSlot] = useState<ExclusiveHeroSlot | null>(null);
  const [widgets, setWidgets] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [widgetsTableMissing, setWidgetsTableMissing] = useState(false);
  const [savingWidget, setSavingWidget] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [editing, setEditing] = useState<ArticleRow | 'new' | null>(null);

  const loadFrontPage = useCallback(async () => {
    setFrontPageLoading(true);
    try {
      setFrontPageRows(await fetchLiveFrontPageArticles());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setFrontPageLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let query = getSupabase().from('articles').select('*').order('updated_at', { ascending: false }).limit(200);
      if (filters.status) query = query.eq('status', filters.status);
      if (filters.edition) query = query.eq('edition', filters.edition);
      if (filters.category) query = query.eq('category', filters.category);
      if (filters.placement) query = query.eq('placement', filters.placement);
      const term = filters.q.trim().replace(/[,()*"\\%_]/g, ' ').trim();
      if (term) query = query.or(`title.ilike.%${term}%,slug.ilike.%${term}%,excerpt.ilike.%${term}%`);
      const { data, error: err } = await query;
      if (err) throw err;
      setRows(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const refreshAll = useCallback(() => {
    load();
    loadFrontPage();
  }, [load, loadFrontPage]);

  useEffect(() => {
    loadFrontPage();
    fetchSiteSettings().then(({ settings, tableMissing }) => {
      setWidgets(settings);
      setWidgetsTableMissing(tableMissing);
    });
  }, [loadFrontPage]);

  const toggleWidget = async (key: 'show_weather_widget' | 'show_elections_countdown', next: boolean) => {
    setError('');
    const prev = widgets;
    setWidgets((w) => ({
      ...w,
      showWeatherWidget: key === 'show_weather_widget' ? next : w.showWeatherWidget,
      showElectionsCountdown: key === 'show_elections_countdown' ? next : w.showElectionsCountdown,
    }));
    setSavingWidget(key);
    try {
      await saveSiteSetting(key, String(next));
      setToast(
        `${key === 'show_weather_widget' ? 'Weather Forecast' : '2027 Elections Countdown'} turned ${next ? 'ON' : 'OFF'} on the homepage.`
      );
    } catch (err) {
      setWidgets(prev);
      setError(errorMessage(err));
    } finally {
      setSavingWidget(null);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(load, filters.q ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, filters.q]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const liveSlots = useMemo(
    () => resolveFrontPageSlots(frontPageRows, frontPageEdition),
    [frontPageRows, frontPageEdition]
  );

  const setStatus = async (row: ArticleRow, status: ArticleRow['status']) => {
    setError('');
    try {
      const { article, demotion } = await updateArticleStatusWithExclusivity(row, status);
      refreshAll();
      setToast(
        status === 'published'
          ? formatSaveToast(article, demotion)
          : `Unpublished "${article.title}" (moved to draft).`
      );
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const fixDuplicates = async (slot: ExclusiveHeroSlot) => {
    setError('');
    setFixingSlot(slot);
    try {
      const { kept, demoted } = await demoteSlotDuplicates(slot, frontPageEdition);
      refreshAll();
      if (demoted.length > 0 && kept) {
        const slotName = EXCLUSIVE_SLOT_META[slot].label;
        setToast(
          `Cleaned up ${slotName}: kept "${kept.title}" and moved ${demoted.length} duplicate ${demoted.length === 1 ? 'story' : 'stories'} to Hero Sub.`
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setFixingSlot(null);
    }
  };

  const remove = async (row: ArticleRow) => {
    const { error: err } = await getSupabase().from('articles').delete().eq('id', row.id);
    if (err) return setError(errorMessage(err));
    refreshAll();
  };

  const filterSelect = (key: keyof Filters, label: string, options: readonly string[], format = (v: string) => v) => (
    <select
      value={filters[key]}
      onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
      className={`${inputClass} !py-1.5 sm:!text-xs`}
      aria-label={label}
    >
      <option value="">All {label.toLowerCase()}</option>
      {options.map((o) => (
        <option key={o} value={o}>{format(o)}</option>
      ))}
    </select>
  );

  return (
    <div>
      <SectionHeader
        title="Articles"
        subtitle="Write, place and publish stories on the front page and category tabs."
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus className="w-3.5 h-3.5" /> New Article
          </Button>
        }
      />

      {/* Homepage Widgets Control Bar */}
      <Card className="p-3 sm:p-4 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">Homepage Widgets</h3>
            <p className="text-[11px] text-gray-500">
              Toggle the live Kenya Weather Outlook and 2027 General Elections Countdown on the front page.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Toggle
              checked={widgets.showWeatherWidget}
              disabled={widgetsTableMissing || savingWidget === 'show_weather_widget'}
              onChange={(v) => toggleWidget('show_weather_widget', v)}
              label="Weather Forecast"
            />
            <Toggle
              checked={widgets.showElectionsCountdown}
              disabled={widgetsTableMissing || savingWidget === 'show_elections_countdown'}
              onChange={(v) => toggleWidget('show_elections_countdown', v)}
              label="2027 Elections Countdown"
            />
          </div>
        </div>
        {widgetsTableMissing && (
          <div className="mt-3">
            <Alert tone="info">
              Defaulting both widgets to ON. Run{' '}
              <code className="font-mono font-semibold">supabase/migrations/009_site_widgets_and_categories.sql</code> in
              Supabase SQL Editor to persist ON/OFF switches.
            </Alert>
          </div>
        )}
      </Card>

      {/* Live Front Page Strip */}
      <Card className="p-3 sm:p-4 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#D90429]" aria-hidden="true" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900">Live Front Page</h3>
            <span className="text-[11px] text-gray-400 hidden sm:inline">
              Exclusive hero slots — publishing replaces the active story and moves it to Hero Sub
            </span>
          </div>

          <div className="inline-flex items-center p-0.5 bg-gray-100 border border-gray-200 rounded-full text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setFrontPageEdition('kenya')}
              className={`px-2.5 py-1 rounded-full transition-colors ${
                frontPageEdition === 'kenya' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Kenya
            </button>
            <button
              type="button"
              onClick={() => setFrontPageEdition('international')}
              className={`px-2.5 py-1 rounded-full transition-colors ${
                frontPageEdition === 'international'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              International
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {liveSlots.map((slot) => (
            <div
              key={slot.slot}
              className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
                slot.duplicates.length > 0
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-gray-200 bg-gray-50/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-gray-900">{slot.label}</span>
                  <span className="text-[11px] text-gray-400 ml-1.5">{slot.subtitle}</span>
                </div>
                {slot.isBreakingOverride ? (
                  <Badge tone="red">
                    <Zap className="w-2.5 h-2.5 mr-0.5 fill-current" />
                    Breaking override
                  </Badge>
                ) : slot.duplicates.length > 0 ? (
                  <Badge tone="amber">
                    <AlertTriangle className="w-2.5 h-2.5 mr-0.5" />
                    {slot.pinnedCount} in slot
                  </Badge>
                ) : slot.isAutoFilled ? (
                  <Badge tone="amber">Auto-fill</Badge>
                ) : slot.article ? (
                  <Badge tone="green">Pinned</Badge>
                ) : (
                  <Badge tone="gray">Empty</Badge>
                )}
              </div>

              {frontPageLoading && frontPageRows.length === 0 ? (
                <div className="h-12 rounded bg-gray-200/70 animate-pulse" />
              ) : slot.article ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-16 h-11 flex-shrink-0 rounded overflow-hidden bg-gray-200">
                    {slot.article.cover_image_url && (
                      <img
                        src={slot.article.cover_image_url}
                        alt=""
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-serif font-bold text-xs text-gray-900 leading-snug line-clamp-2">
                      {slot.article.title}
                    </p>
                    {slot.isAutoFilled && (
                      <p className="text-[10px] text-amber-700 font-medium mt-0.5">
                        Auto-filling — no story pinned here
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="shrink-0"
                    onClick={() => setEditing(slot.article!)}
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </Button>
                </div>
              ) : (
                <p className="text-[11px] text-gray-400 py-2">No published story available for this edition.</p>
              )}

              {slot.duplicates.length > 0 && (
                <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-amber-900 truncate">
                    Duplicate: <span className="font-semibold">"{slot.duplicates[0].title}"</span>
                    {slot.duplicates.length > 1 ? ` +${slot.duplicates.length - 1}` : ''}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="shrink-0 !bg-amber-100 hover:!bg-amber-200 !text-amber-950"
                    loading={fixingSlot === slot.slot}
                    onClick={() => fixDuplicates(slot.slot)}
                  >
                    <Wrench className="w-3 h-3" /> Fix duplicates
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search title, slug or excerpt…"
              className={`${inputClass} !py-1.5 sm:!text-xs pl-8`}
            />
          </div>
          {filterSelect('status', 'Statuses', STATUSES)}
          {filterSelect('edition', 'Editions', EDITIONS)}
          {filterSelect('category', 'Categories', NAV_CATEGORIES)}
          {filterSelect('placement', 'Placements', PLACEMENTS.map((p) => p.value), (v) => PLACEMENT_LABEL[v])}
        </div>
      </Card>

      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}

      <Card className="divide-y divide-gray-100 overflow-hidden">
        {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading articles…</p>}
        {!loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No articles match these filters.</p>}
        {rows.map((row) => (
          <div key={row.id} className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex gap-3 flex-1 min-w-0">
              <div className="w-20 h-14 flex-shrink-0 rounded-md overflow-hidden bg-gray-100">
                {row.cover_image_url && <img src={row.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1 mb-1">
                  <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  <Badge tone="dark">{row.category}</Badge>
                  <Badge tone="blue">{row.edition}</Badge>
                  <Badge>{row.placement.replace('_', ' ')}</Badge>
                  {row.is_trending && <Badge tone="amber"><Flame className="w-2.5 h-2.5 mr-0.5" />Trending</Badge>}
                  {row.is_breaking && <Badge tone="red"><Zap className="w-2.5 h-2.5 mr-0.5" />Breaking</Badge>}
                </div>
                <p className="font-serif font-bold text-sm text-gray-900 leading-snug line-clamp-2">{row.title}</p>
                <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                  /{row.slug} • {row.status === 'published' ? `Published ${formatDateTime(row.published_at)}` : `Updated ${formatDateTime(row.updated_at)}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              <Button size="sm" variant="secondary" onClick={() => setEditing(row)}>
                <Pencil className="w-3 h-3" /> Edit
              </Button>
              {row.status === 'published' ? (
                <Button size="sm" variant="secondary" onClick={() => setStatus(row, 'draft')}>
                  <EyeOff className="w-3 h-3" /> Unpublish
                </Button>
              ) : (
                <Button size="sm" onClick={() => setStatus(row, 'published')}>
                  <Eye className="w-3 h-3" /> Publish
                </Button>
              )}
              <ConfirmDeleteButton onConfirm={() => remove(row)} />
            </div>
          </div>
        ))}
      </Card>

      {editing && (
        <ArticleEditor
          article={editing === 'new' ? null : editing}
          publishedRows={frontPageRows}
          userId={userId}
          onClose={() => setEditing(null)}
          onSaved={({ article, demotion }) => {
            setEditing(null);
            refreshAll();
            setToast(formatSaveToast(article, demotion));
          }}
        />
      )}

      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};

/* ---------------- Editor ---------------- */

interface ArticleForm {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image_url: string;
  category: string;
  edition: string;
  placement: string;
  is_trending: boolean;
  is_breaking: boolean;
  author_name: string;
  read_time_label: string;
  status: string;
}

const toForm = (a: ArticleRow | null): ArticleForm => ({
  title: a?.title ?? '',
  slug: a?.slug ?? '',
  excerpt: a?.excerpt ?? '',
  content: a?.content ?? '',
  cover_image_url: a?.cover_image_url ?? '',
  category: a?.category ?? 'Kenya',
  edition: a?.edition ?? 'kenya',
  placement: a?.placement ?? 'feed',
  is_trending: a?.is_trending ?? false,
  is_breaking: a?.is_breaking ?? false,
  author_name: a?.author_name ?? '',
  read_time_label: a?.read_time_label ?? '',
  status: a?.status ?? 'draft',
});

/** ~200 words per minute reading estimate from the body text. */
const estimateReadTime = (text: string) => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words ? `${Math.max(1, Math.round(words / 200))} min read` : '';
};

const ArticleEditor: React.FC<{
  article: ArticleRow | null;
  publishedRows: ArticleRow[];
  userId: string;
  onClose: () => void;
  onSaved: (result: { article: ArticleRow; demotion: SlotDemotionResult }) => void;
}> = ({ article, publishedRows, userId, onClose, onSaved }) => {
  const [form, setForm] = useState<ArticleForm>(() => toForm(article));
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [heroMainTarget, setHeroMainTarget] = useState<HeroMainDemotionTarget>('hero_left');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof ArticleForm>(key: K, value: ArticleForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const categoryOptions: string[] = NAV_CATEGORIES.includes(form.category as (typeof NAV_CATEGORIES)[number])
    ? [...NAV_CATEGORIES]
    : [...NAV_CATEGORIES, form.category]; // keep legacy values (e.g. "Counties") selectable

  const slotConflicts = useMemo(
    () =>
      findSlotConflicts(publishedRows, {
        placement: form.placement,
        edition: form.edition,
        excludeId: article?.id ?? null,
      }),
    [publishedRows, form.placement, form.edition, article?.id]
  );

  const cascadedHeroLeft = useMemo(
    () =>
      form.placement === 'hero_main' && slotConflicts.length > 0
        ? findSlotConflicts(publishedRows, {
            placement: 'hero_left',
            edition: slotConflicts[0].edition,
            excludeId: article?.id ?? null,
          }).filter((r) => r.id !== slotConflicts[0].id)
        : [],
    [publishedRows, form.placement, slotConflicts, article?.id]
  );

  const save = async (statusOverride?: string) => {
    setError('');
    const status = statusOverride ?? form.status;
    const slug = slugify(form.slug || form.title);
    if (form.title.trim().length < 5) return setError('Title must be at least 5 characters.');
    if (!slug) return setError('Slug cannot be empty.');
    if (status === 'published' && !form.cover_image_url.trim()) return setError('Add a cover image before publishing.');

    const payload: TablesInsert<'articles'> = {
      title: form.title.trim(),
      slug,
      excerpt: form.excerpt.trim() || null,
      content: form.content.replace(/\r\n/g, '\n').trim() || null,
      cover_image_url: form.cover_image_url.trim() || null,
      category: form.category,
      edition: form.edition,
      placement: form.placement,
      is_trending: form.is_trending,
      is_breaking: form.is_breaking,
      author_name: form.author_name.trim() || null,
      read_time_label: form.read_time_label.trim() || estimateReadTime(form.content) || null,
      status,
    };
    if (status === 'published' && !article?.published_at) payload.published_at = new Date().toISOString();

    setSaving(true);
    try {
      const result = await saveArticleWithExclusivity({
        articleId: article?.id ?? null,
        userId,
        payload,
        heroMainDemotionTarget: heroMainTarget,
      });
      onSaved(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={article ? 'Edit Article' : 'New Article'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={saving} onClick={() => save()}>
            Save{form.status === 'published' ? '' : ' Draft'}
          </Button>
          {form.status !== 'published' && (
            <Button loading={saving} onClick={() => save('published')}>Save & Publish</Button>
          )}
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="Title">
        <input
          value={form.title}
          onChange={(e) => {
            set('title', e.target.value);
            if (!slugTouched) set('slug', slugify(e.target.value));
          }}
          className={`${inputClass} font-serif font-bold`}
        />
      </Field>

      <Field label="URL slug" hint="Auto-generated from the title; edit if needed. Lowercase letters, numbers and dashes.">
        <input
          value={form.slug}
          onChange={(e) => {
            setSlugTouched(true);
            set('slug', e.target.value);
          }}
          onBlur={() => set('slug', slugify(form.slug || form.title))}
          className={`${inputClass} font-mono text-xs`}
        />
      </Field>

      <Field label="Excerpt" hint="1–2 sentences shown on cards.">
        <textarea value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} rows={2} className={inputClass} />
      </Field>

      <Field label="Story content" hint="Separate paragraphs with a blank line.">
        <textarea value={form.content} onChange={(e) => set('content', e.target.value)} rows={10} className={`${inputClass} leading-relaxed`} />
      </Field>

      <ImageField
        label="Cover image"
        value={form.cover_image_url}
        onChange={(url) => set('cover_image_url', url)}
        bucket="article-images"
        folder="articles"
        spec={ARTICLE_COVER_SPEC}
        enableCropEditor
        hint="JPG, PNG, WebP, or PDF up to 10 MB — includes optional 16:9 crop, enhance & corner badge editor."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Category">
          <select value={form.category} onChange={(e) => set('category', e.target.value)} className={inputClass}>
            {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Edition">
          <select value={form.edition} onChange={(e) => set('edition', e.target.value)} className={inputClass}>
            {EDITIONS.map((e) => <option key={e} value={e}>{e === 'both' ? 'Both editions' : e[0].toUpperCase() + e.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Placement">
          <select value={form.placement} onChange={(e) => set('placement', e.target.value)} className={inputClass}>
            {PLACEMENTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </Field>
      </div>

      {form.placement === 'hero_main' && slotConflicts.length > 0 && (
        <div
          className={`rounded-xl border p-3 space-y-2.5 text-xs ${
            form.status === 'published'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-blue-50 border-blue-200 text-blue-950'
          }`}
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
            <p className="leading-relaxed">
              {form.status === 'published' ? (
                <>
                  Publishing here will replace <strong>"{slotConflicts[0].title}"</strong> in{' '}
                  <strong>Hero Main</strong>. Choose where the previous lead should go:
                </>
              ) : (
                <>
                  Saving as {form.status} won’t disturb the live front page. If you publish into{' '}
                  <strong>Hero Main</strong>, choose where <strong>"{slotConflicts[0].title}"</strong> should go:
                </>
              )}
            </p>
          </div>

          <div className="space-y-1.5 pl-6">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="radio"
                name="heroMainDemotionTarget"
                value="hero_left"
                checked={heroMainTarget === 'hero_left'}
                onChange={() => setHeroMainTarget('hero_left')}
                className="mt-0.5 accent-[#D90429]"
              />
              <span>
                <strong className="font-bold">Move previous lead to Hero Left</strong>{' '}
                <span className="text-[11px] opacity-80">(Default)</span>
                {cascadedHeroLeft.length > 0 && (
                  <span className="block text-[11px] opacity-80">
                    Automatically moves current Hero Left (“{cascadedHeroLeft[0].title}”) to Standard Feed.
                  </span>
                )}
              </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="radio"
                name="heroMainDemotionTarget"
                value="hero_sub"
                checked={heroMainTarget === 'hero_sub'}
                onChange={() => setHeroMainTarget('hero_sub')}
                className="mt-0.5 accent-[#D90429]"
              />
              <span>
                <strong className="font-bold">Move previous lead to Hero Sub</strong>
              </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="radio"
                name="heroMainDemotionTarget"
                value="feed"
                checked={heroMainTarget === 'feed'}
                onChange={() => setHeroMainTarget('feed')}
                className="mt-0.5 accent-[#D90429]"
              />
              <span>
                <strong className="font-bold">Move previous lead to Standard Feed</strong>
              </span>
            </label>
          </div>
        </div>
      )}

      {form.placement !== 'hero_main' &&
        isExclusiveHeroSlot(form.placement) &&
        slotConflicts.length > 0 &&
        form.status === 'published' && (
          <Alert tone="warning">
            {slotConflicts.length === 1 ? (
              <>
                Publishing here will replace <strong>"{slotConflicts[0].title}"</strong> and move it to{' '}
                <strong>Hero Sub</strong>.
              </>
            ) : (
              <>
                Publishing here will replace <strong>"{slotConflicts[0].title}"</strong> (and{' '}
                {slotConflicts.length - 1} other duplicate {slotConflicts.length - 1 === 1 ? 'story' : 'stories'}) and
                move them to <strong>Hero Sub</strong>.
              </>
            )}
          </Alert>
        )}

      {form.placement !== 'hero_main' &&
        isExclusiveHeroSlot(form.placement) &&
        slotConflicts.length > 0 &&
        form.status !== 'published' && (
          <Alert tone="info">
            Saving as {form.status} won’t change the live front page. Publishing here will replace{' '}
            <strong>"{slotConflicts[0].title}"</strong>
            {slotConflicts.length > 1 ? ` (+${slotConflicts.length - 1} more)` : ''} and move{' '}
            {slotConflicts.length > 1 ? 'them' : 'it'} to <strong>Hero Sub</strong>.
          </Alert>
        )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Author name">
          <input value={form.author_name} onChange={(e) => set('author_name', e.target.value)} placeholder="e.g. Derrick Otieno" className={inputClass} />
        </Field>
        <Field label="Read time" hint="Leave blank to auto-estimate.">
          <input value={form.read_time_label} onChange={(e) => set('read_time_label', e.target.value)} placeholder={estimateReadTime(form.content) || '3 min read'} className={inputClass} />
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={(e) => set('status', e.target.value)} className={inputClass}>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-5 pt-1">
        <Toggle checked={form.is_trending} onChange={(v) => set('is_trending', v)} label="Trending (ticker)" />
        <Toggle checked={form.is_breaking} onChange={(v) => set('is_breaking', v)} label="Breaking news" />
      </div>
      {form.is_breaking && (
        <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          While Breaking news is enabled on a published story, it takes over <strong>Hero Main</strong> with a red{' '}
          <strong>BREAKING</strong> badge. Turning it off restores the pinned Hero Main story.
        </p>
      )}
    </Drawer>
  );
};

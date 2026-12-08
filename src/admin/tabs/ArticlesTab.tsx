import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Eye, EyeOff, Flame, Zap } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables, TablesInsert } from '../../lib/supabase/database.types';
import { NAV_CATEGORIES } from '../../lib/categories';
import { slugify } from '../../lib/slug';
import {
  Alert, Badge, Button, Card, ConfirmDeleteButton, Drawer, Field, ImageField, SectionHeader, Toggle,
  errorMessage, formatDateTime, inputClass, statusTone,
} from '../ui';

type ArticleRow = Tables<'articles'>;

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

export const ArticlesTab: React.FC<{ userId: string }> = ({ userId }) => {
  const [rows, setRows] = useState<ArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [editing, setEditing] = useState<ArticleRow | 'new' | null>(null);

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

  useEffect(() => {
    const t = window.setTimeout(load, filters.q ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, filters.q]);

  const setStatus = async (row: ArticleRow, status: ArticleRow['status']) => {
    const patch: Partial<ArticleRow> = { status };
    if (status === 'published' && !row.published_at) patch.published_at = new Date().toISOString();
    const { error: err } = await getSupabase().from('articles').update(patch).eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
  };

  const remove = async (row: ArticleRow) => {
    const { error: err } = await getSupabase().from('articles').delete().eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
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
          userId={userId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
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
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}> = ({ article, userId, onClose, onSaved }) => {
  const [form, setForm] = useState<ArticleForm>(() => toForm(article));
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof ArticleForm>(key: K, value: ArticleForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const categoryOptions: string[] = NAV_CATEGORIES.includes(form.category as (typeof NAV_CATEGORIES)[number])
    ? [...NAV_CATEGORIES]
    : [...NAV_CATEGORIES, form.category]; // keep legacy values (e.g. "Counties") selectable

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
      const supabase = getSupabase();
      const { error: err } = article
        ? await supabase.from('articles').update(payload).eq('id', article.id)
        : await supabase.from('articles').insert({ ...payload, author_id: userId });
      if (err) throw err;
      onSaved();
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
        hint="JPG/PNG/WebP up to 5 MB, landscape (16:10) works best."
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
    </Drawer>
  );
};

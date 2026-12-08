import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Eye, EyeOff, Radio, CheckCircle2 } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables, TablesInsert } from '../../lib/supabase/database.types';
import { parseYouTubeUrl, youtubeThumbnailUrl } from '../../lib/youtube';
import {
  Alert, Badge, Button, Card, ConfirmDeleteButton, Drawer, Field, ImageField, SectionHeader, Toggle,
  errorMessage, formatDateTime, inputClass, statusTone,
} from '../ui';

type VideoRow = Tables<'videos'>;
const STATUSES = ['draft', 'published', 'archived'] as const;

export const VideosTab: React.FC = () => {
  const [rows, setRows] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<VideoRow | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    let query = getSupabase()
      .from('videos')
      .select('*')
      .order('is_featured_live', { ascending: false })
      .order('created_at', { ascending: false });
    if (statusFilter) query = query.eq('status', statusFilter);
    const { data, error: err } = await query;
    if (err) setError(errorMessage(err));
    else setRows(data);
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (row: VideoRow, status: string) => {
    const patch: Partial<VideoRow> = { status };
    if (status === 'published' && !row.published_at) patch.published_at = new Date().toISOString();
    const { error: err } = await getSupabase().from('videos').update(patch).eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
  };

  const remove = async (row: VideoRow) => {
    const { error: err } = await getSupabase().from('videos').delete().eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
  };

  return (
    <div>
      <SectionHeader
        title="Watch — YouTube Videos"
        subtitle="16:9 videos fill the main player; 9:16 Shorts appear under “Reels & Shorts”."
        action={
          <div className="flex gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} !py-1.5 sm:!text-xs !w-auto`} aria-label="Status filter">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <Button onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Video
            </Button>
          </div>
        }
      />

      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}

      {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading videos…</p>}
      {!loading && rows.length === 0 && <Card className="p-6 text-center text-xs text-gray-400">No videos yet. Add your first YouTube link.</Card>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {rows.map((row) => (
          <Card key={row.id} className="overflow-hidden flex flex-col">
            <div className="relative aspect-video bg-gray-900">
              <img src={row.thumbnail_url || youtubeThumbnailUrl(row.youtube_id)} alt="" className="w-full h-full object-cover" loading="lazy" />
              <div className="absolute top-2 left-2 flex gap-1">
                <Badge tone={row.format === 'short_9_16' ? 'red' : 'dark'}>{row.format === 'short_9_16' ? '9:16 Short' : '16:9'}</Badge>
                <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                {row.is_featured_live && <Badge tone="red"><Radio className="w-2.5 h-2.5 mr-0.5" />Live</Badge>}
              </div>
              {row.duration_label && (
                <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-mono px-1 rounded">{row.duration_label}</span>
              )}
            </div>
            <div className="p-3 flex-1 flex flex-col">
              <p className="font-serif font-bold text-sm leading-snug line-clamp-2">{row.title}</p>
              <p className="text-[11px] text-gray-400 mt-1">
                {row.category || 'Uncategorised'} • {row.status === 'published' ? formatDateTime(row.published_at) : 'Not published'}
              </p>
              <div className="mt-auto pt-3 flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setEditing(row)}><Pencil className="w-3 h-3" /> Edit</Button>
                {row.status === 'published' ? (
                  <Button size="sm" variant="secondary" onClick={() => setStatus(row, 'draft')}><EyeOff className="w-3 h-3" /> Draft</Button>
                ) : (
                  <Button size="sm" onClick={() => setStatus(row, 'published')}><Eye className="w-3 h-3" /> Publish</Button>
                )}
                <ConfirmDeleteButton onConfirm={() => remove(row)} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {editing && (
        <VideoEditor
          video={editing === 'new' ? null : editing}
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

const VideoEditor: React.FC<{ video: VideoRow | null; onClose: () => void; onSaved: () => void }> = ({ video, onClose, onSaved }) => {
  const [url, setUrl] = useState(video?.youtube_url ?? '');
  const [title, setTitle] = useState(video?.title ?? '');
  const [format, setFormat] = useState(video?.format ?? 'landscape_16_9');
  const [category, setCategory] = useState(video?.category ?? '');
  const [duration, setDuration] = useState(video?.duration_label ?? '');
  const [author, setAuthor] = useState(video?.author_label ?? '');
  const [views, setViews] = useState(video?.views_label ?? '');
  const [thumbnail, setThumbnail] = useState(video?.thumbnail_url ?? '');
  const [featured, setFeatured] = useState(video?.is_featured_live ?? false);
  const [status, setStatusValue] = useState(video?.status ?? 'draft');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const parsed = parseYouTubeUrl(url);

  const onUrlChange = (value: string) => {
    setUrl(value);
    const p = parseYouTubeUrl(value);
    if (p) setFormat(p.isShort ? 'short_9_16' : 'landscape_16_9');
  };

  const save = async (statusOverride?: string) => {
    setError('');
    if (!parsed) return setError('Paste a valid YouTube link (watch, youtu.be or shorts URL).');
    if (title.trim().length < 3) return setError('Add a title.');
    const finalStatus = statusOverride ?? status;

    const payload: TablesInsert<'videos'> = {
      title: title.trim(),
      youtube_url: format === 'short_9_16'
        ? `https://www.youtube.com/shorts/${parsed.youtubeId}`
        : `https://www.youtube.com/watch?v=${parsed.youtubeId}`,
      youtube_id: parsed.youtubeId,
      format,
      category: category.trim() || null,
      duration_label: duration.trim() || null,
      author_label: author.trim() || null,
      views_label: views.trim() || null,
      thumbnail_url: thumbnail.trim() || null,
      is_featured_live: featured,
      status: finalStatus,
    };
    if (finalStatus === 'published' && !video?.published_at) payload.published_at = new Date().toISOString();

    setSaving(true);
    try {
      const supabase = getSupabase();
      const { error: err } = video
        ? await supabase.from('videos').update(payload).eq('id', video.id)
        : await supabase.from('videos').insert(payload);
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
      title={video ? 'Edit Video' : 'Add YouTube Video'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={saving} onClick={() => save()}>Save</Button>
          {status !== 'published' && <Button loading={saving} onClick={() => save('published')}>Save & Publish</Button>}
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}

      <Field label="YouTube link" hint="youtube.com/watch?v=…, youtu.be/… or youtube.com/shorts/…">
        <input value={url} onChange={(e) => onUrlChange(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className={inputClass} />
      </Field>

      {url && !parsed && <Alert tone="error">That doesn’t look like a YouTube video link.</Alert>}

      {parsed && (
        <div className="flex gap-3 items-start">
          <div className={`flex-shrink-0 overflow-hidden rounded-lg bg-gray-900 ${format === 'short_9_16' ? 'w-24 aspect-[9/16]' : 'w-48 aspect-video'}`}>
            <img src={thumbnail || youtubeThumbnailUrl(parsed.youtubeId)} alt="Thumbnail preview" className="w-full h-full object-cover" />
          </div>
          <div className="text-xs space-y-1">
            <p className="flex items-center gap-1 text-emerald-700 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Video ID: <code className="font-mono">{parsed.youtubeId}</code></p>
            <p className="text-gray-500">Format detected: {parsed.isShort ? '9:16 Short' : '16:9'} (change below if needed)</p>
          </div>
        </div>
      )}

      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputClass} font-serif font-bold`} />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Format">
          <select value={format} onChange={(e) => setFormat(e.target.value)} className={inputClass}>
            <option value="landscape_16_9">16:9 — Main player / Documentaries</option>
            <option value="short_9_16">9:16 — Reels & Shorts</option>
          </select>
        </Field>
        <Field label="Status">
          <select value={status} onChange={(e) => setStatusValue(e.target.value)} className={inputClass}>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Category label">
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Special Documentary" className={inputClass} />
        </Field>
        <Field label="Duration">
          <input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 12:45" className={inputClass} />
        </Field>
        <Field label="Author / channel label">
          <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="e.g. iPulse24 Investigations" className={inputClass} />
        </Field>
        <Field label="Views label (optional)">
          <input value={views} onChange={(e) => setViews(e.target.value)} placeholder="e.g. 248K views" className={inputClass} />
        </Field>
      </div>

      <ImageField
        label="Custom thumbnail (optional)"
        value={thumbnail}
        onChange={setThumbnail}
        bucket="article-images"
        folder="video-thumbnails"
        hint="Leave empty to use YouTube’s own thumbnail."
        previewClassName="aspect-video"
      />

      <Toggle checked={featured} onChange={setFeatured} label="Featured / LIVE badge (shown first in the player)" />
    </Drawer>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Eye, EyeOff, Play, Pause } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables, TablesInsert } from '../../lib/supabase/database.types';
import {
  Alert, Badge, Button, Card, ConfirmDeleteButton, Drawer, Field, ImageField, SectionHeader,
  errorMessage, formatDateTime, inputClass, statusTone,
} from '../ui';

type BriefingRow = Tables<'briefings'>;
const STATUSES = ['draft', 'published', 'archived'] as const;
const TYPE_LABEL: Record<string, string> = { daily_briefing: 'Daily Briefing', podcast: 'Podcast' };

/**
 * The site's persistent bottom player is a native <audio> element, so it needs the audio FILE itself.
 * Podcast-host episode/embed pages (Spotify, RSS.com, Buzzsprout players…) are web pages, not audio,
 * and would fail silently for readers. Returns a hint when a URL looks like one of those.
 */
function embedPageHint(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '');
  const path = u.pathname.toLowerCase();
  if (/\.(mp3|m4a|aac|ogg|oga|opus|wav)$/.test(path)) return null;
  // Spotify for Creators RSS enclosures stream through anchor.fm/s/<show>/podcast/play/… — real audio.
  if (host === 'anchor.fm' && path.includes('/podcast/play/')) return null;
  if (host.endsWith('spotify.com') || host === 'creators.spotify.com' || host === 'anchor.fm')
    return 'This is a Spotify page, not an audio file. Paste the episode’s MP3 link from your show’s RSS feed (the <enclosure> URL) instead.';
  if (host.endsWith('rss.com') && !host.startsWith('media.'))
    return 'This is an RSS.com page. Use the episode’s MP3 link from the RSS feed (usually on media.rss.com).';
  if (host.endsWith('buzzsprout.com') && (/\/(embed|player)/.test(path) || u.searchParams.has('player') || !path.endsWith('.mp3')))
    return 'This looks like a Buzzsprout player link. Use the episode’s “.mp3” download link instead.';
  if (host.endsWith('soundcloud.com') || host.endsWith('podcasts.apple.com') || host.endsWith('youtube.com') || host === 'youtu.be')
    return 'This is a listening page, not an audio file. Paste a direct .mp3 / .m4a link (e.g. from your podcast RSS feed or a Cloudflare R2 bucket).';
  return null;
}

export const BriefingsTab: React.FC = () => {
  const [rows, setRows] = useState<BriefingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<BriefingRow | 'new' | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: err } = await getSupabase().from('briefings').select('*').order('created_at', { ascending: false });
    if (err) setError(errorMessage(err));
    else setRows(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (row: BriefingRow, status: string) => {
    const patch: Partial<BriefingRow> = { status };
    if (status === 'published' && !row.published_at) patch.published_at = new Date().toISOString();
    const { error: err } = await getSupabase().from('briefings').update(patch).eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
  };

  const remove = async (row: BriefingRow) => {
    const { error: err } = await getSupabase().from('briefings').delete().eq('id', row.id);
    if (err) return setError(errorMessage(err));
    load();
  };

  return (
    <div>
      <SectionHeader
        title="Listen — Briefings & Podcasts"
        subtitle="Published items appear in the Listen section and the bottom audio player."
        action={<Button onClick={() => setEditing('new')}><Plus className="w-3.5 h-3.5" /> New Episode</Button>}
      />

      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}

      <Card className="divide-y divide-gray-100 overflow-hidden">
        {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading…</p>}
        {!loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No briefings or podcasts yet.</p>}
        {rows.map((row) => (
          <div key={row.id} className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex gap-3 flex-1 min-w-0">
              <div className="w-14 h-14 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                {row.cover_image_url && <img src={row.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1 mb-1">
                  <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  <Badge tone={row.briefing_type === 'daily_briefing' ? 'red' : 'dark'}>{TYPE_LABEL[row.briefing_type] ?? row.briefing_type}</Badge>
                  {row.duration_label && <Badge>{row.duration_label}</Badge>}
                </div>
                <p className="font-serif font-bold text-sm leading-snug line-clamp-1">{row.title}</p>
                <p className="text-[11px] text-gray-400 truncate">
                  Host: {row.host_name || '—'} • {row.status === 'published' ? formatDateTime(row.published_at) : 'Not published'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              <Button size="sm" variant="ghost" onClick={() => setPreviewId(previewId === row.id ? null : row.id)}>
                {previewId === row.id ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} Preview
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setEditing(row)}><Pencil className="w-3 h-3" /> Edit</Button>
              {row.status === 'published' ? (
                <Button size="sm" variant="secondary" onClick={() => setStatus(row, 'draft')}><EyeOff className="w-3 h-3" /> Draft</Button>
              ) : (
                <Button size="sm" onClick={() => setStatus(row, 'published')}><Eye className="w-3 h-3" /> Publish</Button>
              )}
              <ConfirmDeleteButton onConfirm={() => remove(row)} />
            </div>
            {previewId === row.id && (
              <audio src={row.audio_url} controls autoPlay className="w-full sm:w-auto sm:basis-full h-8" />
            )}
          </div>
        ))}
      </Card>

      {editing && (
        <BriefingEditor
          briefing={editing === 'new' ? null : editing}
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

const BriefingEditor: React.FC<{ briefing: BriefingRow | null; onClose: () => void; onSaved: () => void }> = ({
  briefing,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState({
    title: briefing?.title ?? '',
    summary: briefing?.summary ?? '',
    host_name: briefing?.host_name ?? '',
    duration_label: briefing?.duration_label ?? '',
    audio_url: briefing?.audio_url ?? '',
    briefing_type: briefing?.briefing_type ?? 'daily_briefing',
    cover_image_url: briefing?.cover_image_url ?? '',
    status: briefing?.status ?? 'draft',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (statusOverride?: string) => {
    setError('');
    if (form.title.trim().length < 3) return setError('Add a title.');
    if (!/^https?:\/\/\S+$/i.test(form.audio_url.trim())) return setError('Add a valid audio URL (https://… .mp3 / .m4a).');
    const embedHint = embedPageHint(form.audio_url.trim());
    if (embedHint) return setError(embedHint);
    const status = statusOverride ?? form.status;

    const payload: TablesInsert<'briefings'> = {
      title: form.title.trim(),
      summary: form.summary.trim() || null,
      host_name: form.host_name.trim() || null,
      duration_label: form.duration_label.trim() || null,
      audio_url: form.audio_url.trim(),
      briefing_type: form.briefing_type,
      cover_image_url: form.cover_image_url.trim() || null,
      status,
    };
    if (status === 'published' && !briefing?.published_at) payload.published_at = new Date().toISOString();

    setSaving(true);
    try {
      const supabase = getSupabase();
      const { error: err } = briefing
        ? await supabase.from('briefings').update(payload).eq('id', briefing.id)
        : await supabase.from('briefings').insert(payload);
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
      title={briefing ? 'Edit Episode' : 'New Briefing / Podcast'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={saving} onClick={() => save()}>Save</Button>
          {form.status !== 'published' && <Button loading={saving} onClick={() => save('published')}>Save & Publish</Button>}
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="Title">
        <input value={form.title} onChange={(e) => set('title', e.target.value)} className={`${inputClass} font-serif font-bold`} />
      </Field>
      <Field label="Summary">
        <textarea value={form.summary} onChange={(e) => set('summary', e.target.value)} rows={3} className={inputClass} />
      </Field>
      <Field label="Audio URL" hint="Direct link to the MP3/M4A file: a Cloudflare R2 / CDN URL, or the episode’s enclosure link from your podcast host’s RSS feed (Spotify for Creators, RSS.com, Buzzsprout). Embed/player pages won’t play.">
        <input type="url" value={form.audio_url} onChange={(e) => set('audio_url', e.target.value)} placeholder="https://…/episode.mp3" className={inputClass} />
      </Field>
      {/^https?:\/\/\S+$/i.test(form.audio_url.trim()) && (
        embedPageHint(form.audio_url.trim())
          ? <p className="text-xs font-medium text-amber-600">{embedPageHint(form.audio_url.trim())}</p>
          : <audio src={form.audio_url.trim()} controls className="w-full h-8" />
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Type">
          <select value={form.briefing_type} onChange={(e) => set('briefing_type', e.target.value)} className={inputClass}>
            <option value="daily_briefing">Daily Briefing</option>
            <option value="podcast">Podcast</option>
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={(e) => set('status', e.target.value)} className={inputClass}>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Host">
          <input value={form.host_name} onChange={(e) => set('host_name', e.target.value)} className={inputClass} />
        </Field>
        <Field label="Duration">
          <input value={form.duration_label} onChange={(e) => set('duration_label', e.target.value)} placeholder="e.g. 02:18" className={inputClass} />
        </Field>
      </div>
      <ImageField
        label="Cover image"
        value={form.cover_image_url}
        onChange={(url) => set('cover_image_url', url)}
        bucket="article-images"
        folder="briefing-covers"
        hint="Square images work best."
        previewClassName="aspect-square !max-w-[140px]"
      />
    </Drawer>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Phone, Mail, MessageCircle, Check, X, RotateCcw, Film, ImageIcon, Upload } from 'lucide-react';
import { getSupabase } from '../../lib/supabase/client';
import type { Tables, TablesUpdate } from '../../lib/supabase/database.types';
import { SLOT_ORDER, SLOT_SPECS, formatKes, isVideoUrl, supportsVideoCreative } from '../../lib/advertising';
import { uploadAdVideo } from '../storage';
import {
  Alert, Badge, Button, Card, Drawer, Field, ImageField, SectionHeader,
  errorMessage, formatDateTime, fromLocalInput, inputClass, statusTone, toLocalInput,
} from '../ui';

type SlotRow = Tables<'ad_slots'>;
type BookingRow = Tables<'ad_bookings'>;

const MODE_TONE = { adsense: 'blue', direct: 'green', hidden: 'gray' } as const;

const sortSlotKeys = (a: SlotRow, b: SlotRow) => {
  const ai = SLOT_ORDER.indexOf(a.slot_key);
  const bi = SLOT_ORDER.indexOf(b.slot_key);
  return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
};

export const AdsTab: React.FC = () => (
  <div className="space-y-10">
    <SlotsManager />
    <BookingsInbox />
  </div>
);

/* ---------------- Ad slots ---------------- */

const SlotsManager: React.FC = () => {
  const [slots, setSlots] = useState<SlotRow[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<SlotRow | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await getSupabase().from('ad_slots').select('*');
    if (err) return setError(errorMessage(err));
    setSlots([...data].sort(sortSlotKeys));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const scheduleLabel = (s: SlotRow) => {
    if (!s.starts_at && !s.ends_at) return 'Always on';
    return `${s.starts_at ? formatDateTime(s.starts_at) : 'Now'} → ${s.ends_at ? formatDateTime(s.ends_at) : 'No end'}`;
  };

  const missingKeys = slots.length > 0 ? SLOT_ORDER.filter((k) => !slots.some((s) => s.slot_key === k)) : [];

  return (
    <section>
      <SectionHeader title="Ad Slots" subtitle="Switch each slot between Google AdSense, a direct sponsor, or hidden, and set campaign dates." />
      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}
      {missingKeys.length > 0 && (
        <div className="mb-3">
          <Alert tone="info">
            Run <code className="font-mono font-semibold">supabase/migrations/007_ad_slots_and_scheduling.sql</code> in Supabase SQL Editor to enable the new slots ({missingKeys.join(', ')}).
          </Alert>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {slots.map((slot) => {
          const spec = SLOT_SPECS[slot.slot_key];
          return (
          <Card key={slot.id} className="p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-gray-900">{slot.label}</p>
                <p className="text-[11px] text-gray-500">{spec?.position ?? slot.slot_key}</p>
                <code className="text-[10px] text-gray-400">{slot.slot_key}{spec ? ` • ${spec.desktop.label}` : ''}</code>
              </div>
              <Badge tone={MODE_TONE[slot.mode as keyof typeof MODE_TONE] ?? 'gray'}>
                {slot.slot_key === 'promo_popup' ? (slot.mode === 'hidden' ? 'OFF' : `ON (${slot.mode})`) : slot.mode}
              </Badge>
            </div>
            {slot.mode === 'direct' && (
              <div className="flex gap-3 items-center">
                {isVideoUrl(slot.desktop_image_url) ? (
                  slot.mobile_image_url && !isVideoUrl(slot.mobile_image_url) ? (
                    <img src={slot.mobile_image_url} alt="" className="h-12 max-w-[120px] object-cover rounded border border-gray-200" />
                  ) : (
                    <video
                      src={slot.desktop_image_url ?? undefined}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-12 max-w-[120px] object-cover rounded border border-gray-200 bg-gray-900"
                    />
                  )
                ) : (slot.desktop_image_url || slot.mobile_image_url) ? (
                  <img src={slot.desktop_image_url || slot.mobile_image_url || ''} alt="" className="h-12 max-w-[180px] object-cover rounded border border-gray-200" />
                ) : (
                  <span className="text-[11px] text-amber-600 font-semibold">No creative uploaded — placeholder will show.</span>
                )}
                <div className="text-[11px] text-gray-600 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold truncate">{slot.sponsor_name || 'Unnamed sponsor'}</p>
                    {isVideoUrl(slot.desktop_image_url) && <Badge tone="blue">Video</Badge>}
                  </div>
                  <p className="truncate text-gray-400">{slot.target_url || 'No link'}</p>
                </div>
              </div>
            )}
            {slot.mode === 'adsense' && (
              <p className="text-[11px] text-gray-600">
                AdSense slot ID: <code className="font-mono">{slot.adsense_slot_id || '— not set (house placeholder shows)'}</code>
              </p>
            )}
            <p className="text-[11px] text-gray-500">Schedule: {scheduleLabel(slot)}</p>
            <div>
              <Button size="sm" variant="secondary" onClick={() => setEditing(slot)}><Pencil className="w-3 h-3" /> Configure</Button>
            </div>
          </Card>
          );
        })}
      </div>

      {editing && (
        <SlotEditor
          slot={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </section>
  );
};

const SlotEditor: React.FC<{ slot: SlotRow; onClose: () => void; onSaved: () => void }> = ({ slot, onClose, onSaved }) => {
  const canUseVideo = supportsVideoCreative(slot.slot_key);
  const [mediaType, setMediaType] = useState<'image' | 'video'>(
    canUseVideo && isVideoUrl(slot.desktop_image_url) ? 'video' : 'image'
  );
  const [form, setForm] = useState({
    label: slot.label,
    mode: slot.mode,
    adsense_slot_id: slot.adsense_slot_id ?? '',
    sponsor_name: slot.sponsor_name ?? '',
    desktop_image_url: slot.desktop_image_url ?? '',
    mobile_image_url: slot.mobile_image_url ?? '',
    target_url: slot.target_url ?? '',
    starts_at: toLocalInput(slot.starts_at),
    ends_at: toLocalInput(slot.ends_at),
  });
  const [saving, setSaving] = useState(false);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [error, setError] = useState('');
  const videoInputRef = useRef<HTMLInputElement>(null);
  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const handleVideoFile = async (file: File | undefined) => {
    if (!file) return;
    setVideoError('');
    setVideoUploading(true);
    try {
      const url = await uploadAdVideo(file, slot.slot_key);
      set('desktop_image_url', url);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setVideoUploading(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const save = async () => {
    setError('');
    if (form.mode === 'direct') {
      if (mediaType === 'video') {
        if (!form.desktop_image_url.trim()) return setError('Paste or upload an MP4 / WebM video creative.');
        if (!isVideoUrl(form.desktop_image_url)) return setError('Video creative URL must end in .mp4 or .webm.');
      } else if (!form.desktop_image_url && !form.mobile_image_url) {
        return setError('Upload at least one creative for a direct sponsor.');
      }
      if (form.target_url && !/^https?:\/\/\S+$/i.test(form.target_url.trim())) return setError('Target URL must start with https://');
    }
    if (form.mode === 'adsense' && form.adsense_slot_id && !/^\d{6,20}$/.test(form.adsense_slot_id.trim())) {
      return setError('AdSense slot IDs are numeric (e.g. 1234567890).');
    }
    const startsAt = fromLocalInput(form.starts_at);
    const endsAt = fromLocalInput(form.ends_at);
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) return setError('End date must be after the start date.');

    const patch: TablesUpdate<'ad_slots'> = {
      label: form.label.trim() || slot.label,
      mode: form.mode,
      adsense_slot_id: form.adsense_slot_id.trim() || null,
      sponsor_name: form.sponsor_name.trim() || null,
      desktop_image_url: form.desktop_image_url.trim() || null,
      mobile_image_url: form.mobile_image_url.trim() || null,
      target_url: form.target_url.trim() || null,
      starts_at: startsAt,
      ends_at: endsAt,
    };
    setSaving(true);
    try {
      const { error: err } = await getSupabase().from('ad_slots').update(patch).eq('id', slot.id);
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
      title={`Configure: ${slot.label}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>Save Slot</Button>
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="Label">
        <input value={form.label} onChange={(e) => set('label', e.target.value)} className={inputClass} />
      </Field>

      <Field label="Mode">
        <div className="grid grid-cols-3 gap-2">
          {(['adsense', 'direct', 'hidden'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => set('mode', m)}
              className={`py-2 rounded-lg border text-xs font-bold capitalize transition-colors ${
                form.mode === m ? 'border-[#D90429] bg-red-50 text-[#D90429]' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
              }`}
            >
              {m === 'adsense' ? 'AdSense' : m}
            </button>
          ))}
        </div>
      </Field>

      {form.mode === 'adsense' && (
        <Field label="AdSense ad unit (slot) ID" hint="From AdSense → Ads → By ad unit. Leave empty to show the house placeholder until approved.">
          <input value={form.adsense_slot_id} onChange={(e) => set('adsense_slot_id', e.target.value)} placeholder="1234567890" className={`${inputClass} font-mono`} />
        </Field>
      )}

      {form.mode === 'direct' && (() => {
        const spec = SLOT_SPECS[slot.slot_key];
        const mobileSpec = spec?.mobile ?? spec?.desktop;
        return (
          <>
            <Field label="Sponsor name">
              <input value={form.sponsor_name} onChange={(e) => set('sponsor_name', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Click-through URL">
              <input type="url" value={form.target_url} onChange={(e) => set('target_url', e.target.value)} placeholder="https://sponsor.co.ke/campaign" className={inputClass} />
            </Field>

            {canUseVideo && (
              <Field label="Creative Format">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMediaType('image')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      mediaType === 'image' ? 'border-[#D90429] bg-red-50 text-[#D90429]' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Image / GIF
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaType('video')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      mediaType === 'video' ? 'border-[#D90429] bg-red-50 text-[#D90429]' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" /> Video Ad (MP4 / WebM)
                  </button>
                </div>
              </Field>
            )}

            {canUseVideo && mediaType === 'video' ? (
              <>
                <Field
                  label="Video Creative (.mp4 / .webm)"
                  hint="Paste a direct CDN .mp4/.webm URL (recommended: Cloudflare R2) or upload a short compressed video (max 5 MB; recommended ≤ 3 MB, H.264 MP4, 15–30s max)."
                >
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={form.desktop_image_url}
                        onChange={(e) => set('desktop_image_url', e.target.value)}
                        placeholder="https://cdn.example.com/ad.mp4"
                        className={inputClass}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        loading={videoUploading}
                        onClick={() => videoInputRef.current?.click()}
                      >
                        {!videoUploading && <Upload className="w-3.5 h-3.5" />}
                        Upload Video
                      </Button>
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/mp4,video/webm"
                        className="hidden"
                        onChange={(e) => handleVideoFile(e.target.files?.[0])}
                      />
                    </div>
                    {videoError && <Alert tone="error">{videoError}</Alert>}
                    {form.desktop_image_url && isVideoUrl(form.desktop_image_url) && (
                      <div className={`relative w-full max-w-xs overflow-hidden rounded-lg bg-black border border-gray-200 ${spec?.desktop.aspectClass ?? 'aspect-[6/5]'}`}>
                        <video
                          key={form.desktop_image_url}
                          src={form.desktop_image_url}
                          poster={form.mobile_image_url && !isVideoUrl(form.mobile_image_url) ? form.mobile_image_url : undefined}
                          autoPlay
                          muted
                          loop
                          playsInline
                          controls
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </Field>
                <ImageField
                  label="Poster / Fallback Image (optional)"
                  value={isVideoUrl(form.mobile_image_url) ? '' : form.mobile_image_url}
                  onChange={(url) => set('mobile_image_url', url)}
                  bucket="ad-creatives"
                  folder={slot.slot_key}
                  spec={spec?.desktop}
                  hint="Shown before the video loads or if playback is paused."
                />
              </>
            ) : (
              <>
                <ImageField
                  label="Desktop creative"
                  value={form.desktop_image_url}
                  onChange={(url) => set('desktop_image_url', url)}
                  bucket="ad-creatives"
                  folder={slot.slot_key}
                  spec={spec?.desktop}
                  hint="High-resolution PNG/JPG/WebP/PDF up to 10 MB preserved without aggressive compression."
                  previewClassName={spec ? `${spec.desktop.aspectClass} !max-w-md` : undefined}
                />
                {slot.slot_key !== 'promo_popup' && (
                  <ImageField
                    label="Mobile creative (optional)"
                    value={form.mobile_image_url}
                    onChange={(url) => set('mobile_image_url', url)}
                    bucket="ad-creatives"
                    folder={slot.slot_key}
                    spec={mobileSpec}
                    hint="Falls back to the desktop creative when empty."
                  />
                )}
              </>
            )}
          </>
        );
      })()}

      {slot.slot_key === 'promo_popup' && (
        <Alert tone="info">
          Switch Mode between Direct / AdSense (ON) and Hidden (OFF) to enable or disable the floating pop-up. Readers can dismiss it once per session.
        </Alert>
      )}

      {form.mode !== 'hidden' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Starts (optional)">
            <input type="datetime-local" value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Ends (optional)" hint="Slot disappears from the site after this time.">
            <input type="datetime-local" value={form.ends_at} onChange={(e) => set('ends_at', e.target.value)} className={inputClass} />
          </Field>
        </div>
      )}
    </Drawer>
  );
};

/* ---------------- Bookings inbox ---------------- */

/** Kenyan-friendly WhatsApp number: 0712… → 254712… ; strips spaces, dashes and "+". */
function whatsappNumber(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0') && digits.length === 10) digits = `254${digits.slice(1)}`;
  return digits.length >= 9 ? digits : null;
}

const BookingsInbox: React.FC = () => {
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | 'pending' | 'approved' | 'rejected'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    let query = getSupabase().from('ad_bookings').select('*').order('created_at', { ascending: false }).limit(200);
    if (statusFilter) query = query.eq('status', statusFilter);
    const { data, error: err } = await query;
    if (err) setError(errorMessage(err));
    else setRows(data);
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (row: BookingRow, status: string) => {
    setBusyId(row.id);
    const { error: err } = await getSupabase().from('ad_bookings').update({ status }).eq('id', row.id);
    setBusyId(null);
    if (err) return setError(errorMessage(err));
    load();
  };

  return (
    <section>
      <SectionHeader
        title="Booking Requests"
        subtitle="Submitted from the “Advertise with iPulse24” form, newest first."
        action={
          <div className="flex gap-1 p-1 bg-white rounded-lg border border-gray-200">
            {(['pending', 'approved', 'rejected', ''] as const).map((s) => (
              <button
                key={s || 'all'}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize ${statusFilter === s ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                {s || 'All'}
              </button>
            ))}
          </div>
        }
      />
      {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}

      <Card className="divide-y divide-gray-100 overflow-hidden">
        {loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">Loading bookings…</p>}
        {!loading && rows.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No {statusFilter || ''} booking requests.</p>}
        {rows.map((row) => {
          const wa = row.phone ? whatsappNumber(row.phone) : null;
          return (
            <div key={row.id} className="p-4 flex flex-col lg:flex-row lg:items-start gap-3">
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-bold text-sm text-gray-900">{row.business_name}</p>
                  <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  {row.requested_slot_key && <Badge tone="dark">{row.requested_slot_key}</Badge>}
                  {(row.duration_label || row.duration_days) && (
                    <Badge>{row.duration_label || `${row.duration_days} days`}</Badge>
                  )}
                  {typeof row.quoted_price_kes === 'number' && (
                    <Badge tone="green">{formatKes(row.quoted_price_kes)}</Badge>
                  )}
                  {row.requested_start_date && row.requested_end_date && (
                    <Badge tone="blue">{row.requested_start_date} → {row.requested_end_date}</Badge>
                  )}
                </div>
                <p className="text-xs text-gray-600">
                  {row.contact_name} • {row.contact_email}{row.phone ? ` • ${row.phone}` : ''}
                </p>
                {row.notes && <p className="text-xs text-gray-500 whitespace-pre-line bg-gray-50 rounded-md p-2 border border-gray-100">{row.notes}</p>}
                <p className="text-[11px] text-gray-400">Received {formatDateTime(row.created_at)}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 lg:justify-end lg:max-w-[340px]">
                <a href={`mailto:${row.contact_email}?subject=${encodeURIComponent('Your iPulse24 ad booking')}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-gray-100 text-gray-800 hover:bg-gray-200">
                  <Mail className="w-3 h-3" /> Email
                </a>
                {row.phone && (
                  <a href={`tel:${row.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-gray-100 text-gray-800 hover:bg-gray-200">
                    <Phone className="w-3 h-3" /> Call
                  </a>
                )}
                {wa && (
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#25D366] text-white hover:bg-[#20bd5a]">
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </a>
                )}
                {row.status !== 'approved' && (
                  <Button size="sm" loading={busyId === row.id} onClick={() => updateStatus(row, 'approved')}><Check className="w-3 h-3" /> Approve</Button>
                )}
                {row.status !== 'rejected' && (
                  <Button size="sm" variant="danger" loading={busyId === row.id} onClick={() => updateStatus(row, 'rejected')}><X className="w-3 h-3" /> Reject</Button>
                )}
                {row.status !== 'pending' && (
                  <Button size="sm" variant="ghost" loading={busyId === row.id} onClick={() => updateStatus(row, 'pending')}><RotateCcw className="w-3 h-3" /> Pending</Button>
                )}
              </div>
            </div>
          );
        })}
      </Card>
    </section>
  );
};

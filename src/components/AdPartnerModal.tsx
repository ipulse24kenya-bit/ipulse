import React, { useEffect, useMemo, useState } from 'react';
import {
  DollarSign,
  CheckCircle2,
  Download,
  MessageSquare,
  Loader2,
  AlertCircle,
  Calendar,
  Check,
  Clock,
} from 'lucide-react';
import { fetchAdSlotCalendar, insertAdBooking } from '../lib/supabase/queries';
import {
  AD_PACKAGES,
  DURATION_PRESETS,
  MAX_DAYS,
  MAX_MONTHS,
  SHOW_TRAFFIC_ESTIMATES,
  campaignEnd,
  checkAvailability,
  clampDuration,
  daysBetweenInclusive,
  durationLabel,
  formatDay,
  formatKes,
  parseDateInput,
  priceKes,
  toDateInput,
  type AdDuration,
  type AdPackageId,
  type BookedWindow,
} from '../lib/advertising';
import { PUBLISHER } from '../lib/trustPages';
import { ModalShell } from './ModalShell';

interface AdPartnerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const EMPTY_FORM = {
  businessName: '',
  contactName: '',
  contactEmail: '',
  phone: '',
  notes: '',
};

type FormState = typeof EMPTY_FORM;
type FormErrors = Partial<Record<keyof FormState, string>>;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (form.businessName.trim().length < 2) errors.businessName = 'Enter your business name.';
  if (form.contactName.trim().length < 2) errors.contactName = 'Enter a contact name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.contactEmail.trim())) errors.contactEmail = 'Enter a valid email address.';
  if (form.phone.trim() && !/^\+?[\d\s-]{7,20}$/.test(form.phone.trim())) {
    errors.phone = 'Enter a valid phone number with country code.';
  }
  if (form.notes.length > 1000) errors.notes = 'Keep notes under 1,000 characters.';
  return errors;
}

const inputClass = (hasError: boolean) =>
  `w-full px-3 py-2.5 sm:py-2 rounded-lg border text-base sm:text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-1 transition-colors ${
    hasError ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:border-red-500 focus:ring-red-500'
  }`;

export const AdPartnerModal: React.FC<AdPartnerModalProps> = ({ isOpen, onClose }) => {
  const todayStr = toDateInput(new Date());

  const [selectedPackageId, setSelectedPackageId] = useState<AdPackageId>('leaderboard');
  const [duration, setDuration] = useState<AdDuration>({ unit: 'months', amount: 1 });
  const [startDateStr, setStartDateStr] = useState<string>(todayStr);

  const [bookedWindows, setBookedWindows] = useState<BookedWindow[]>([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingAvailability(true);
    fetchAdSlotCalendar()
      .then((windows) => {
        if (!cancelled) setBookedWindows(windows);
      })
      .finally(() => {
        if (!cancelled) setLoadingAvailability(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const pkg = useMemo(
    () => AD_PACKAGES.find((p) => p.id === selectedPackageId) ?? AD_PACKAGES[0],
    [selectedPackageId]
  );

  const startDate = useMemo(() => parseDateInput(startDateStr) ?? new Date(), [startDateStr]);
  const endDate = useMemo(() => campaignEnd(startDate, duration), [startDate, duration]);
  const totalDays = useMemo(() => daysBetweenInclusive(startDate, endDate), [startDate, endDate]);
  const totalKes = useMemo(() => priceKes(pkg.monthlyKes, duration), [pkg.monthlyKes, duration]);
  const durationText = useMemo(() => durationLabel(duration), [duration]);

  const availability = useMemo(
    () => checkAvailability(pkg.slotKeys, bookedWindows, startDate, endDate),
    [pkg.slotKeys, bookedWindows, startDate, endDate]
  );

  if (!isOpen) return null;

  const updateField = (field: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

  const handleClose = () => {
    if (submitState === 'success') {
      setForm(EMPTY_FORM);
      setSubmitState('idle');
    }
    onClose();
  };

  const requestedSlotKey = availability.slotKey ?? pkg.slotKeys[0];
  const startIso = toDateInput(startDate);
  const endIso = toDateInput(endDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitState === 'submitting') return;
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitState('submitting');
    setSubmitError('');
    const summaryLine = `[Package: ${pkg.name} | Slot: ${requestedSlotKey} | ${durationText} (${startIso} to ${endIso}) | Quoted: ${formatKes(totalKes)} | Availability: ${availability.status}]`;

    try {
      await insertAdBooking({
        businessName: form.businessName,
        contactName: form.contactName,
        contactEmail: form.contactEmail,
        phone: form.phone,
        requestedSlotKey,
        durationDays: totalDays,
        startDate: startIso,
        endDate: endIso,
        quotedPriceKes: totalKes,
        durationLabel: durationText,
        notes: [form.notes.trim(), summaryLine].filter(Boolean).join('\n\n'),
      });
      setSubmitState('success');
    } catch (err) {
      console.error('[iPulse24] Ad booking failed', err);
      setSubmitError('We couldn’t send your request. Check your connection and try again, or book via WhatsApp below.');
      setSubmitState('error');
    }
  };

  const downloadRateCard = () => {
    const lines = [
      'iPulse24 — Official Advertising Rate Card (2026)',
      `Published by ${PUBLISHER.name} (${PUBLISHER.address})`,
      `Email: ${PUBLISHER.email} | Phone: ${PUBLISHER.phone}`,
      '',
      'FIXED MONTHLY RATES (30-Day Month)',
      ...AD_PACKAGES.map((p) => `- ${p.name}: ${formatKes(p.monthlyKes)} / month — ${p.description}`),
      '',
      'FLEXIBLE CAMPAIGN DURATIONS',
      '- Daily campaigns (1–29 days): Prorated from the 30-day monthly rate (rounded to nearest KSh 100)',
      '- Monthly campaigns (1–6 months): Exact monthly multiple',
      '',
      'NOTE: All booking requests require manual editorial & ad-desk verification before going live.',
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'iPulse24-Rate-Card-2026.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const whatsappText = encodeURIComponent(
    `Hello iPulse24 Advertising Team, I would like to book the ${pkg.name} placement for ${durationText} (${formatDay(startDate)} – ${formatDay(endDate)}) at ${formatKes(totalKes)}.`
  );

  // Kept behind SHOW_TRAFFIC_ESTIMATES until 6 months of real traffic data are available.
  const estimatedImpressions = Math.round((totalKes / 850) * 1000);
  const estimatedClicks = Math.round(estimatedImpressions * 0.024);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleClose}
      label="Advertise with iPulse24"
      maxWidth="max-w-2xl"
      header={
        <div className="flex items-center gap-2">
          <span className="p-1 rounded bg-emerald-100 text-emerald-700">
            <DollarSign className="w-4 h-4" />
          </span>
          <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
            Rate Card & Media Kit 2026
          </span>
        </div>
      }
    >
      <div className="p-5 sm:p-7">
        <h3 className="font-serif text-2xl font-black text-gray-900 leading-tight">
          Advertise with <span className="text-[#D90429]">iPulse24</span>
        </h3>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Transparent fixed KES rates with flexible daily (1–29 days) or monthly (1–6 months) campaigns across Kenya & Global editions.
        </p>

        {/* Traffic estimates hidden until SHOW_TRAFFIC_ESTIMATES is flipped to true */}
        {SHOW_TRAFFIC_ESTIMATES && (
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 my-5">
            <div className="bg-gray-50 border border-gray-200/80 rounded-xl p-3 text-center">
              <div className="text-lg sm:text-2xl font-black text-gray-900">1.4M+</div>
              <div className="text-[10px] sm:text-xs text-gray-500 font-medium">Monthly Pageviews</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl p-3 text-center">
              <div className="text-lg sm:text-2xl font-black text-emerald-700">82%</div>
              <div className="text-[10px] sm:text-xs text-emerald-800 font-medium">Mobile & IG Traffic</div>
            </div>
            <div className="bg-red-50 border border-red-200/80 rounded-xl p-3 text-center">
              <div className="text-lg sm:text-2xl font-black text-red-700">3.4 min</div>
              <div className="text-[10px] sm:text-xs text-red-800 font-medium">Avg. Engagement</div>
            </div>
          </div>
        )}

        {/* Package Selector */}
        <div className="space-y-2 my-5">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">1. Select Placement</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {AD_PACKAGES.map((item) => {
              const selected = item.id === selectedPackageId;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedPackageId(item.id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selected
                      ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-gray-900">{item.name}</span>
                    {item.id === 'native' && (
                      <span className="text-[9px] bg-red-600 text-white px-1.5 py-0.5 rounded font-bold uppercase">
                        Popular
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">{item.description}</div>
                  <div className="text-xs font-extrabold text-[#D90429] mt-2">
                    {formatKes(item.monthlyKes)} <span className="font-medium text-gray-500">/ month</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Duration & Fixed KES Calculator */}
        <div className="bg-gray-900 text-white p-4 rounded-xl mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-gray-400 font-bold block">
                2. Duration & Campaign Quote
              </span>
              <span className="text-xs text-gray-300">
                {pkg.name} • {durationText}
              </span>
            </div>
            <div className="text-right">
              <span className="text-emerald-400 font-black text-lg sm:text-xl block leading-tight">
                {formatKes(totalKes)}
              </span>
              {duration.unit === 'days' && (
                <span className="text-[10px] text-gray-400">
                  Prorated from {formatKes(pkg.monthlyKes)}/mo
                </span>
              )}
            </div>
          </div>

          {/* Quick preset pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {DURATION_PRESETS.map((preset) => {
              const active =
                preset.duration.unit === duration.unit && preset.duration.amount === duration.amount;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setDuration(preset.duration)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#D90429] text-white'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Unit switch + exact stepper/slider */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center pt-1">
            <div className="sm:col-span-5 flex rounded-lg bg-gray-800 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() =>
                  setDuration((d) =>
                    d.unit === 'days' ? d : clampDuration({ unit: 'days', amount: Math.min(MAX_DAYS, d.amount * 7) })
                  )
                }
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  duration.unit === 'days' ? 'bg-white text-gray-900' : 'text-gray-300 hover:text-white'
                }`}
              >
                Days (1–29)
              </button>
              <button
                type="button"
                onClick={() =>
                  setDuration((d) =>
                    d.unit === 'months' ? d : clampDuration({ unit: 'months', amount: 1 })
                  )
                }
                className={`flex-1 py-1.5 rounded-md transition-colors ${
                  duration.unit === 'months' ? 'bg-white text-gray-900' : 'text-gray-300 hover:text-white'
                }`}
              >
                Months (1–6)
              </button>
            </div>

            <div className="sm:col-span-7 flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={duration.unit === 'days' ? MAX_DAYS : MAX_MONTHS}
                step={1}
                value={duration.amount}
                aria-label="Campaign duration"
                onChange={(e) =>
                  setDuration((d) => clampDuration({ unit: d.unit, amount: Number(e.target.value) }))
                }
                className="flex-1 h-1.5 bg-gray-700 accent-emerald-500 rounded cursor-pointer"
              />
              <input
                type="number"
                min={1}
                max={duration.unit === 'days' ? MAX_DAYS : MAX_MONTHS}
                value={duration.amount}
                aria-label="Duration amount"
                onChange={(e) =>
                  setDuration((d) => clampDuration({ unit: d.unit, amount: Number(e.target.value) || 1 }))
                }
                className="w-16 px-2 py-1 rounded-md bg-gray-800 border border-gray-700 text-white text-xs font-bold text-center"
              />
            </div>
          </div>

          {SHOW_TRAFFIC_ESTIMATES && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-800">
              <span>
                Estimated Impressions: <strong className="text-white">{estimatedImpressions.toLocaleString()}</strong>
              </span>
              <span>
                Projected Clicks: <strong className="text-white">{estimatedClicks.toLocaleString()} (2.4% CTR)</strong>
              </span>
            </div>
          )}
        </div>

        {/* Start Date & Live Availability */}
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 mb-5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold text-gray-800">
              <Calendar className="w-4 h-4 text-[#D90429]" />
              <span>3. Start Date & Availability</span>
            </label>
            <input
              type="date"
              min={todayStr}
              value={startDateStr}
              onChange={(e) => setStartDateStr(e.target.value || todayStr)}
              className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-900 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-gray-600">
              Window: <strong className="text-gray-900">{formatDay(startDate)} – {formatDay(endDate)}</strong> ({totalDays} {totalDays === 1 ? 'day' : 'days'})
            </span>

            {loadingAvailability ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking availability…
              </span>
            ) : availability.status === 'available' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                <Check className="w-3 h-3" /> Available
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                <Clock className="w-3 h-3" /> Booked for these dates
              </span>
            )}
          </div>

          {!loadingAvailability && availability.status === 'booked' && (
            <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span>
                {availability.freeFrom
                  ? `This placement is currently reserved until ${formatDay(availability.freeFrom)}.`
                  : 'This placement is currently occupied by an ongoing campaign. You can still submit a request to join the waitlist or pick another date.'}
              </span>
              {availability.freeFrom && (
                <button
                  type="button"
                  onClick={() => setStartDateStr(toDateInput(availability.freeFrom!))}
                  className="font-bold text-[#D90429] hover:underline shrink-0"
                >
                  Use {formatDay(availability.freeFrom)}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Booking Request Form → ad_bookings (status: pending) */}
        {submitState === 'success' ? (
          <div className="mb-5 p-4 rounded-xl border border-emerald-200 bg-emerald-50 flex items-start gap-3" role="status">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-800">Booking request received</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Thanks, {form.contactName.trim().split(' ')[0]}! We’ve logged your {pkg.name} request ({durationText} starting {formatDay(startDate)}, {formatKes(totalKes)}) and will reply at {form.contactEmail.trim()}.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-3 w-full sm:w-auto min-h-[44px] px-5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mb-5 space-y-2.5">
            <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">4. Request Booking</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <input type="text" value={form.businessName} onChange={updateField('businessName')} placeholder="Business name *" aria-label="Business name" aria-invalid={!!errors.businessName} className={inputClass(!!errors.businessName)} />
                {errors.businessName && <p className="text-[11px] text-red-600 mt-1">{errors.businessName}</p>}
              </div>
              <div>
                <input type="text" value={form.contactName} onChange={updateField('contactName')} placeholder="Contact name *" aria-label="Contact name" aria-invalid={!!errors.contactName} className={inputClass(!!errors.contactName)} />
                {errors.contactName && <p className="text-[11px] text-red-600 mt-1">{errors.contactName}</p>}
              </div>
              <div>
                <input type="email" value={form.contactEmail} onChange={updateField('contactEmail')} placeholder="Email *" aria-label="Email" aria-invalid={!!errors.contactEmail} className={inputClass(!!errors.contactEmail)} />
                {errors.contactEmail && <p className="text-[11px] text-red-600 mt-1">{errors.contactEmail}</p>}
              </div>
              <div>
                <input type="tel" value={form.phone} onChange={updateField('phone')} placeholder="Phone / WhatsApp" aria-label="Phone" aria-invalid={!!errors.phone} className={inputClass(!!errors.phone)} />
                {errors.phone && <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>}
              </div>
            </div>
            <div>
              <textarea value={form.notes} onChange={updateField('notes')} rows={2} placeholder="Campaign notes (creative link, targeting, billing contact)" aria-label="Campaign notes" aria-invalid={!!errors.notes} className={inputClass(!!errors.notes)} />
              {errors.notes && <p className="text-[11px] text-red-600 mt-1">{errors.notes}</p>}
            </div>

            {submitState === 'error' && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700" role="alert">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitState === 'submitting'}
              className="w-full min-h-[44px] py-3 bg-[#D90429] hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm sm:text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
            >
              {submitState === 'submitting' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending request…</span>
                </>
              ) : (
                <span>Request {pkg.name} ({formatKes(totalKes)})</span>
              )}
            </button>
            <p className="text-[11px] text-gray-500 text-center">
              All booking requests are reviewed by our editorial and ad desk before going live.
            </p>
          </form>
        )}

        {/* Action CTAs */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <a
            href={`https://wa.me/254700029360?text=${whatsappText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Book via WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={downloadRateCard}
            className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Rate Card</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

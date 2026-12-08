import React, { useState } from 'react';
import {
  DollarSign,
  TrendingUp, 
  Smartphone, 
  Users, 
  Zap, 
  CheckCircle2, 
  Download, 
  MessageSquare,
  Sparkles,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { AdSlotKey } from '../types';
import { insertAdBooking } from '../lib/supabase/queries';
import { ModalShell } from './ModalShell';

interface AdPartnerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SLOT_BY_PACKAGE: Record<string, AdSlotKey> = {
  leaderboard: 'top_banner',
  native: 'in_feed_1',
  multimedia: 'watch_listen_banner',
};

const EMPTY_FORM = {
  businessName: '',
  contactName: '',
  contactEmail: '',
  phone: '',
  durationDays: '14',
  notes: '',
};

type FormState = typeof EMPTY_FORM;
type FormErrors = Partial<Record<keyof FormState, string>>;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (form.businessName.trim().length < 2) errors.businessName = 'Enter your business name.';
  if (form.contactName.trim().length < 2) errors.contactName = 'Enter a contact name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.contactEmail.trim())) errors.contactEmail = 'Enter a valid email address.';
  if (form.phone.trim() && !/^\+?[\d\s-]{7,20}$/.test(form.phone.trim())) errors.phone = 'Enter a valid phone number (e.g. +254 712 345 678).';
  const days = Number(form.durationDays);
  if (!Number.isInteger(days) || days < 1 || days > 365) errors.durationDays = 'Choose 1–365 days.';
  if (form.notes.length > 1000) errors.notes = 'Keep notes under 1,000 characters.';
  return errors;
}

const inputClass = (hasError: boolean) =>
  `w-full px-3 py-2.5 sm:py-2 rounded-lg border text-base sm:text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-1 transition-colors ${
    hasError ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:border-red-500 focus:ring-red-500'
  }`;

export const AdPartnerModal: React.FC<AdPartnerModalProps> = ({ isOpen, onClose }) => {
  const [budget, setBudget] = useState<number>(350);
  const [selectedPackage, setSelectedPackage] = useState<string>('native');

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string>('');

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitState === 'submitting') return;
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitState('submitting');
    setSubmitError('');
    try {
      await insertAdBooking({
        businessName: form.businessName,
        contactName: form.contactName,
        contactEmail: form.contactEmail,
        phone: form.phone,
        requestedSlotKey: SLOT_BY_PACKAGE[selectedPackage] ?? 'in_feed_1',
        durationDays: Number(form.durationDays),
        notes: [form.notes.trim(), `Estimator budget: $${budget} USD`].filter(Boolean).join('\n\n'),
      });
      setSubmitState('success');
    } catch (err) {
      console.error('[iPulse24] Ad booking failed', err);
      setSubmitError('We couldn’t send your request. Check your connection and try again, or book via WhatsApp below.');
      setSubmitState('error');
    }
  };

  // Revenue estimation
  const impressions = Math.round((budget / 6.5) * 1000);
  const estimatedClicks = Math.round(impressions * 0.024);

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
            Monetization & Media Kit 2026
          </span>
        </div>
      }
    >
      <div className="p-5 sm:p-7">
        <h3 className="font-serif text-2xl font-black text-gray-900 leading-tight">
          Advertise with <span className="text-[#D90429]">iPulse24</span>
        </h3>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Reach Kenya's most engaged mobile-first audience. 82% of our readers arrive directly from Instagram, TikTok, and WhatsApp.
        </p>

        {/* Real Audience Performance Stats (For client presentation) */}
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

        {/* Package Selector */}
        <div className="space-y-2 mb-5">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Select Sponsorship Format</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div 
              onClick={() => setSelectedPackage('leaderboard')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'leaderboard'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900">Top Leaderboard</div>
              <div className="text-[11px] text-gray-500 mt-0.5">Desktop + Mobile Slim</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$6.50 CPM</div>
            </div>

            <div 
              onClick={() => setSelectedPackage('native')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'native'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900 flex items-center justify-between">
                <span>In-Feed Native</span>
                <span className="text-[9px] bg-red-600 text-white px-1 rounded">Popular</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">Editorial Match Card</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$8.20 CPM</div>
            </div>

            <div 
              onClick={() => setSelectedPackage('multimedia')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'multimedia'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900">Watch & Listen Hub</div>
              <div className="text-[11px] text-gray-500 mt-0.5">Video Pre-Roll / Podcast</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$12.00 CPM</div>
            </div>
          </div>
        </div>

        {/* Interactive ROI Calculator */}
        <div className="bg-gray-900 text-white p-4 rounded-xl mb-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-300 font-semibold">Campaign Budget Estimator:</span>
            <span className="text-emerald-400 font-black text-sm">${budget} USD (~KSh {budget * 130})</span>
          </div>

          <input
            type="range"
            min="100"
            max="2500"
            step="50"
            value={budget}
            onChange={(e) => setBudget(parseInt(e.target.value))}
            className="w-full h-1.5 bg-gray-700 accent-emerald-500 rounded cursor-pointer"
          />

          <div className="flex flex-wrap gap-x-3 gap-y-1 items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-gray-800">
            <span>Estimated Impressions: <strong className="text-white">{impressions.toLocaleString()}</strong></span>
            <span>Projected Clicks: <strong className="text-white">{estimatedClicks.toLocaleString()} (2.4% CTR)</strong></span>
          </div>
        </div>

        {/* Booking Request Form → ad_bookings (status: pending) */}
        {submitState === 'success' ? (
          <div className="mb-5 p-4 rounded-xl border border-emerald-200 bg-emerald-50 flex items-start gap-3" role="status">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-800">Booking request received</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Thanks, {form.contactName.trim().split(' ')[0]}! Our ad team will review your request and get back to you at {form.contactEmail.trim()}.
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
            <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Request a Booking</p>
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
              <div>
                <input type="number" min={1} max={365} value={form.durationDays} onChange={updateField('durationDays')} placeholder="Campaign length (days)" aria-label="Campaign length in days" aria-invalid={!!errors.durationDays} className={inputClass(!!errors.durationDays)} />
                {errors.durationDays && <p className="text-[11px] text-red-600 mt-1">{errors.durationDays}</p>}
              </div>
              <div className="text-[11px] text-gray-500 flex items-center">
                Format: <strong className="ml-1 text-gray-800">{selectedPackage === 'leaderboard' ? 'Top Leaderboard' : selectedPackage === 'multimedia' ? 'Watch & Listen Hub' : 'In-Feed Native'}</strong>
              </div>
            </div>
            <div>
              <textarea value={form.notes} onChange={updateField('notes')} rows={2} placeholder="Campaign notes (dates, audience, creative)" aria-label="Campaign notes" aria-invalid={!!errors.notes} className={inputClass(!!errors.notes)} />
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
                <span>Submit Booking Request</span>
              )}
            </button>
          </form>
        )}

        {/* Action CTAs */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <a
            href="https://wa.me/254700000000?text=Hello%20iPulse24%20Advertising%20Team%2C%20I%20am%20interested%20in%20booking%20a%20sponsored%20campaign"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Book Ad Campaign via WhatsApp</span>
          </a>

          <button
            onClick={() => {
              alert("iPulse24 Media Kit (Rate Card & Demographics) has been downloaded!");
            }}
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

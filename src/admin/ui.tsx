import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBodyScrollLock, useEscapeKey } from '../hooks/useBodyScrollLock';
import { Loader2, Upload, X, AlertCircle, AlertTriangle, CheckCircle2, Info, Trash2 } from 'lucide-react';
import type { ImageSpec } from '../lib/advertising';
import { evaluateImageQuality, readImageDimensions, uploadImage, type ImageBucket, type ImageDimensions } from './storage';
import { ImageCropModal } from './ImageCropModal';
import { PdfPagePickerModal } from './PdfPagePickerModal';
import { isPdfFile, loadPdfDocument, renderPdfPageToFile, type LoadedPdf } from '../lib/pdfToImage';

/* ---------- Layout ---------- */

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-200 shadow-xs ${className}`}>{children}</div>
);

export const SectionHeader: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode }> = ({
  title,
  subtitle,
  action,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
    <div>
      <h2 className="font-serif text-xl sm:text-2xl font-black text-gray-900">{title}</h2>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
    {action}
  </div>
);

/* ---------- Buttons ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-[#D90429] hover:bg-red-700 text-white',
  secondary: 'bg-gray-100 hover:bg-gray-200 text-gray-800',
  danger: 'bg-white border border-red-200 text-red-600 hover:bg-red-50',
  ghost: 'text-gray-600 hover:text-gray-900 hover:bg-gray-100',
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean; size?: 'sm' | 'md' }
> = ({ variant = 'primary', loading = false, size = 'md', className = '', children, disabled, ...rest }) => (
  <button
    {...rest}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-bold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
      size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'
    } ${BUTTON_STYLES[variant]} ${className}`}
  >
    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
    {children}
  </button>
);

/** Two-step delete: first click arms, second click (within 4s) confirms. */
export const ConfirmDeleteButton: React.FC<{ onConfirm: () => Promise<void> | void; label?: string }> = ({
  onConfirm,
  label = 'Delete',
}) => {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);

  return (
    <Button
      size="sm"
      variant="danger"
      loading={busy}
      className={armed ? '!bg-red-600 !text-white !border-red-600' : ''}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
    >
      <Trash2 className="w-3 h-3" />
      {armed ? 'Confirm delete?' : label}
    </Button>
  );
};

/* ---------- Badges ---------- */

const BADGE_TONES = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  gray: 'bg-gray-100 text-gray-600 border-gray-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  dark: 'bg-gray-900 text-white border-gray-900',
} as const;

export const Badge: React.FC<{ tone?: keyof typeof BADGE_TONES; title?: string; children: React.ReactNode }> = ({
  tone = 'gray',
  title,
  children,
}) => (
  <span
    title={title}
    className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wide ${BADGE_TONES[tone]}`}
  >
    {children}
  </span>
);

export const statusTone = (status: string): keyof typeof BADGE_TONES =>
  status === 'published' || status === 'approved' ? 'green' : status === 'archived' || status === 'rejected' ? 'red' : status === 'pending' ? 'amber' : 'gray';

/* ---------- Form fields ---------- */

export const inputClass =
  'w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 disabled:bg-gray-50 disabled:text-gray-500';

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; className?: string }> = ({
  label,
  hint,
  children,
  className = '',
}) => (
  <label className={`block ${className}`}>
    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
  </label>
);

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  title?: string;
}> = ({
  checked,
  onChange,
  label,
  disabled,
  title,
}) => (
  <label
    title={title}
    className={`inline-flex items-center gap-2 select-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
  >
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors ${checked ? 'bg-[#D90429]' : 'bg-gray-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
    <span className="text-xs font-semibold text-gray-700">{label}</span>
  </label>
);

const ALERT_STYLES = {
  error: 'bg-red-50 border-red-200 text-red-700',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  info: 'bg-blue-50 border-blue-200 text-blue-800',
} as const;

export const Alert: React.FC<{ tone: keyof typeof ALERT_STYLES; children: React.ReactNode }> = ({ tone, children }) => {
  const Icon =
    tone === 'error'
      ? AlertCircle
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'info'
          ? Info
          : CheckCircle2;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs ${ALERT_STYLES[tone]}`}
    >
      <Icon className="w-4 h-4 flex-shrink-0 mt-0.5" />
      <span>{children}</span>
    </div>
  );
};

export const Toast: React.FC<{ message: string; onDismiss: () => void }> = ({ message, onDismiss }) =>
  createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 left-4 sm:left-auto z-[120] sm:max-w-md bg-gray-900 text-white border border-gray-800 rounded-xl shadow-2xl px-4 py-3 flex items-start gap-2.5 text-xs"
    >
      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
      <p className="flex-1 leading-relaxed font-medium">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-gray-400 hover:text-white p-0.5 rounded"
      >
        <X className="w-4 h-4" />
      </button>
    </div>,
    document.body
  );

/* ---------- Drawer (editor panel) ---------- */

export const Drawer: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }> = ({
  title,
  onClose,
  children,
  footer,
}) => {
  useBodyScrollLock(true);
  useEscapeKey(true, onClose);

  return createPortal(
    <div className="fixed inset-0 z-[110] h-[100dvh] flex justify-end bg-black/60 backdrop-blur-xs" onMouseDown={onClose}>
      <div
        className="w-full max-w-2xl h-[100dvh] bg-gray-50 shadow-2xl flex flex-col"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="shrink-0 flex items-center justify-between pl-4 sm:pl-5 pr-1.5 py-1.5 bg-gray-900 text-white">
          <h3 className="font-serif text-lg font-bold truncate">{title}</h3>
          <button
            onClick={onClose}
            className="shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-white/10"
            aria-label="Close modal"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">{children}</div>
        {footer && <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-gray-200 bg-white flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};

/* ---------- Image picker (upload to Storage or paste URL) ---------- */

export const ImageField: React.FC<{
  label: string;
  value: string;
  onChange: (url: string) => void;
  bucket: ImageBucket;
  folder: string;
  hint?: string;
  previewClassName?: string;
  spec?: ImageSpec;
  enableCropEditor?: boolean;
}> = ({ label, value, onChange, bucket, folder, hint, previewClassName, spec, enableCropEditor = false }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [convertingPdf, setConvertingPdf] = useState(false);
  const [error, setError] = useState('');
  const [dims, setDims] = useState<ImageDimensions | null>(null);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [pendingPdf, setPendingPdf] = useState<LoadedPdf | null>(null);

  useEffect(() => {
    if (!value) setDims(null);
  }, [value]);

  useEffect(() => {
    return () => {
      pendingPdf?.destroy().catch(() => {});
    };
  }, [pendingPdf]);

  const routeImageFile = async (file: File) => {
    if (enableCropEditor) {
      setError('');
      setPendingCropFile(file);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    await performUpload(file);
  };

  const performUpload = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const measured = await readImageDimensions(file);
      const url = await uploadImage(bucket, file, folder);
      setDims(measured);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (isPdfFile(file)) {
      setError('');
      setConvertingPdf(true);
      try {
        const loaded = await loadPdfDocument(file);
        if (loaded.numPages <= 1) {
          const converted = await renderPdfPageToFile(loaded.pdf, 1, file.name);
          await loaded.destroy();
          setConvertingPdf(false);
          await routeImageFile(converted);
        } else {
          setConvertingPdf(false);
          setPendingPdf(loaded);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not convert PDF.');
        setConvertingPdf(false);
      } finally {
        if (fileRef.current) fileRef.current.value = '';
      }
      return;
    }
    await routeImageFile(file);
  };

  const warnings = dims && spec ? evaluateImageQuality(dims, spec) : [];
  const aspectClass = previewClassName ?? spec?.aspectClass ?? 'aspect-[16/10]';

  return (
    <Field label={label} hint={hint}>
      <div className="space-y-2">
        {spec && (
          <p className="text-[11px] font-medium text-gray-500">
            Recommended: <span className="font-semibold text-gray-700">{spec.label}</span>
          </p>
        )}
        <div className="flex gap-2">
          <input
            type="url"
            value={value}
            onChange={(e) => {
              setDims(null);
              onChange(e.target.value);
            }}
            placeholder="https://… or upload"
            className={inputClass}
          />
          <Button
            type="button"
            variant="secondary"
            loading={uploading || convertingPdf}
            onClick={() => fileRef.current?.click()}
          >
            {!uploading && !convertingPdf && <Upload className="w-3.5 h-3.5" />}
            {convertingPdf ? 'Converting PDF…' : 'Upload'}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>
        {convertingPdf && (
          <p className="text-[11px] font-medium text-gray-600 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D90429]" />
            Converting PDF to image…
          </p>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        {warnings.map((w, i) => (
          <Alert key={i} tone="warning">
            {w}
          </Alert>
        ))}
        {value && (
          <div className={`relative w-full max-w-xs overflow-hidden rounded-lg bg-gray-100 border border-gray-200 ${aspectClass}`}>
            <img
              src={value}
              alt="Preview"
              className="w-full h-full object-cover"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setDims({ width: img.naturalWidth, height: img.naturalHeight });
                }
              }}
            />
            {dims && (
              <span className="absolute bottom-1 left-1 bg-black/75 text-white text-[10px] font-mono px-1.5 py-0.5 rounded pointer-events-none">
                {dims.width} × {dims.height}
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
      {pendingPdf && (
        <PdfPagePickerModal
          loadedPdf={pendingPdf}
          onCancel={() => {
            pendingPdf.destroy().catch(() => {});
            setPendingPdf(null);
          }}
          onSelectPage={async (pageNo) => {
            setConvertingPdf(true);
            try {
              const converted = await renderPdfPageToFile(pendingPdf.pdf, pageNo, pendingPdf.originalName);
              await pendingPdf.destroy();
              setPendingPdf(null);
              setConvertingPdf(false);
              await routeImageFile(converted);
            } catch (err) {
              setConvertingPdf(false);
              throw err;
            }
          }}
        />
      )}
      {pendingCropFile && (
        <ImageCropModal
          file={pendingCropFile}
          onCancel={() => setPendingCropFile(null)}
          onUploadOriginal={async (orig) => {
            await performUpload(orig);
            setPendingCropFile(null);
          }}
          onUploadEdited={async (edited) => {
            await performUpload(edited);
            setPendingCropFile(null);
          }}
        />
      )}
    </Field>
  );
};

/* ---------- Helpers ---------- */

export function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: unknown }).message);
    if (msg.includes('duplicate key') && msg.includes('slug')) return 'That URL slug is already used by another article.';
    if (msg.includes('row-level security')) return 'Your role does not have permission to do that.';
    return msg;
  }
  return 'Something went wrong. Please try again.';
}

export const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

/** ISO → value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromLocalInput = (value: string): string | null => (value ? new Date(value).toISOString() : null);

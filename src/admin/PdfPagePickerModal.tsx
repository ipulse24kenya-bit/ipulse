import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, FileText, Loader2, X } from 'lucide-react';
import { useBodyScrollLock, useEscapeKey } from '../hooks/useBodyScrollLock';
import { renderPdfPageToCanvas, type LoadedPdf } from '../lib/pdfToImage';
import { Alert, Button } from './ui';

interface PdfPagePickerModalProps {
  loadedPdf: LoadedPdf;
  onSelectPage: (pageNumber: number) => Promise<void>;
  onCancel: () => void;
}

const PAGES_PER_VIEW = 12;

export const PdfPagePickerModal: React.FC<PdfPagePickerModalProps> = ({
  loadedPdf,
  onSelectPage,
  onCancel,
}) => {
  const [selectedPage, setSelectedPage] = useState(1);
  const [windowIndex, setWindowIndex] = useState(0);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [renderingThumbs, setRenderingThumbs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useBodyScrollLock(true);
  useEscapeKey(true, () => {
    if (!submitting) onCancel();
  });

  const totalWindows = Math.max(1, Math.ceil(loadedPdf.numPages / PAGES_PER_VIEW));
  const startPage = windowIndex * PAGES_PER_VIEW + 1;
  const endPage = Math.min(loadedPdf.numPages, startPage + PAGES_PER_VIEW - 1);

  useEffect(() => {
    let cancelled = false;
    setRenderingThumbs(true);
    setError('');

    const run = async () => {
      for (let pageNo = startPage; pageNo <= endPage; pageNo++) {
        if (cancelled) return;
        try {
          const canvas = await renderPdfPageToCanvas(loadedPdf.pdf, pageNo, {
            scale: 1,
            maxWidth: 320,
          });
          if (cancelled) return;
          const url = canvas.toDataURL('image/jpeg', 0.8);
          setThumbs((prev) => (prev[pageNo] ? prev : { ...prev, [pageNo]: url }));
        } catch {
          if (!cancelled) setError('Some PDF page previews could not be rendered.');
        }
      }
      if (!cancelled) setRenderingThumbs(false);
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [loadedPdf, startPage, endPage]);

  const handleConfirm = async () => {
    setError('');
    setSubmitting(true);
    try {
      await onSelectPage(selectedPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert PDF page.');
      setSubmitting(false);
    }
  };

  const pageNumbers: number[] = [];
  for (let p = startPage; p <= endPage; p++) pageNumbers.push(p);

  return createPortal(
    <div
      className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={() => !submitting && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose PDF page"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-3xl max-h-[92dvh] rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-serif text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D90429] shrink-0" />
              <span className="truncate">Select PDF Page to Import</span>
            </h3>
            <p className="text-[11px] text-gray-500 truncate">
              {loadedPdf.originalName} • {loadedPdf.numPages} pages • Selected Page {selectedPage} of {loadedPdf.numPages}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close"
            className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          {loadedPdf.numPages > PAGES_PER_VIEW && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs">
              <span className="font-semibold text-gray-700">
                Showing pages {startPage}–{endPage} of {loadedPdf.numPages}
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
                  Go to page:
                  <input
                    type="number"
                    min={1}
                    max={loadedPdf.numPages}
                    value={selectedPage}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(loadedPdf.numPages, Number(e.target.value) || 1));
                      setSelectedPage(val);
                      setWindowIndex(Math.floor((val - 1) / PAGES_PER_VIEW));
                    }}
                    className="w-16 px-2 py-1 rounded border border-gray-300 bg-white text-gray-900 text-xs"
                  />
                </label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={windowIndex === 0}
                    onClick={() => setWindowIndex((w) => Math.max(0, w - 1))}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={windowIndex >= totalWindows - 1}
                    onClick={() => setWindowIndex((w) => Math.min(totalWindows - 1, w + 1))}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {pageNumbers.map((pageNo) => {
              const isSelected = selectedPage === pageNo;
              const thumb = thumbs[pageNo];
              return (
                <button
                  key={pageNo}
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedPage(pageNo)}
                  className={`group relative rounded-xl border-2 p-2 text-left transition-all bg-gray-50 hover:border-gray-400 ${
                    isSelected ? 'border-[#D90429] ring-2 ring-red-500/20 bg-red-50/30' : 'border-gray-200'
                  }`}
                >
                  <div className="aspect-[4/3] w-full rounded-lg bg-white border border-gray-200 overflow-hidden flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={`Page ${pageNo}`} className="w-full h-full object-contain" />
                    ) : (
                      <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-gray-800">
                    <span>Page {pageNo}</span>
                    {isSelected && (
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#D90429] text-white">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {renderingThumbs && (
            <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D90429]" />
              Rendering page previews…
            </p>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" loading={submitting} onClick={handleConfirm}>
            {submitting ? 'Converting PDF to image…' : `Use Page ${selectedPage}`}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

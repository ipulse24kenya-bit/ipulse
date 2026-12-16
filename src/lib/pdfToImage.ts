import type { PDFDocumentProxy } from 'pdfjs-dist';

export interface LoadedPdf {
  pdf: PDFDocumentProxy;
  numPages: number;
  originalName: string;
  destroy: () => Promise<void>;
}

export interface RenderPdfOptions {
  scale?: number;
  maxWidth?: number;
  quality?: number;
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

async function loadPdfJs() {
  const [pdfjs, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  return pdfjs;
}

function normalizePdfError(err: unknown): Error {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
  const message =
    err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : '';
  const combined = `${name} ${message}`.toLowerCase();

  if (name === 'PasswordException' || combined.includes('password') || combined.includes('encrypt')) {
    return new Error('This PDF is password-protected or encrypted. Unlock it or export as JPG/PNG first.');
  }
  return new Error('Could not read this PDF file. It may be corrupted or use an unsupported format.');
}

export async function loadPdfDocument(file: File): Promise<LoadedPdf> {
  try {
    const [pdfjs, buffer] = await Promise.all([loadPdfJs(), file.arrayBuffer()]);
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    return {
      pdf,
      numPages: pdf.numPages,
      originalName: file.name,
      destroy: async () => {
        try {
          await loadingTask.destroy();
        } catch {
          /* ignore cleanup error */
        }
      },
    };
  } catch (err) {
    throw normalizePdfError(err);
  }
}

export async function renderPdfPageToCanvas(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  options: RenderPdfOptions = {}
): Promise<HTMLCanvasElement> {
  const { scale = 2, maxWidth = 2400 } = options;
  const page = await pdf.getPage(pageNumber);
  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const clampedScale = Math.max(0.25, Math.min(scale, maxWidth / Math.max(1, baseViewport.width)));
    const viewport = page.getViewport({ scale: clampedScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not prepare canvas for PDF rendering.');

    // Composite transparent PDF pages onto white so JPEG output stays clean.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderParams = {
      canvasContext: ctx,
      canvas,
      viewport,
    } as Parameters<typeof page.render>[0];
    await page.render(renderParams).promise;
    return canvas;
  } finally {
    page.cleanup();
  }
}

export async function renderPdfPageToFile(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  originalName: string,
  options: RenderPdfOptions = {}
): Promise<File> {
  const { scale = 2, maxWidth = 2400, quality = 0.92 } = options;
  const canvas = await renderPdfPageToCanvas(pdf, pageNumber, { scale, maxWidth });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not convert PDF page to image.'))),
      'image/jpeg',
      quality
    );
  });

  const base = originalName.replace(/\.pdf$/i, '').trim() || 'document';
  const safeBase = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'document';
  return new File([blob], `${safeBase}-p${pageNumber}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

import { getSupabase } from '../lib/supabase/client';
import type { ImageSpec } from '../lib/advertising';

export type ImageBucket = 'article-images' | 'ad-creatives';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB — preserves full-res PNGs & high-res hero/ad banners

export interface ImageDimensions {
  width: number;
  height: number;
}

/** Reads natural pixel dimensions of a local image file without altering it. */
export function readImageDimensions(file: File): Promise<ImageDimensions | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** Non-blocking resolution and aspect-ratio warnings against a slot's recommended spec. */
export function evaluateImageQuality(actual: ImageDimensions, spec: ImageSpec): string[] {
  const warnings: string[] = [];
  if (actual.width < Math.round(spec.width * 0.85) || actual.height < Math.round(spec.height * 0.85)) {
    warnings.push(
      `Low resolution (${actual.width} × ${actual.height} px). Recommended at least ${spec.width} × ${spec.height} px for crisp display.`
    );
  }
  const actualRatio = actual.width / Math.max(1, actual.height);
  const expectedRatio = spec.width / Math.max(1, spec.height);
  if (Math.abs(actualRatio - expectedRatio) / expectedRatio > 0.18) {
    warnings.push(
      `Aspect ratio is ${actualRatio.toFixed(2)}:1 vs recommended ${expectedRatio.toFixed(2)}:1 (${spec.label}) — edges may crop.`
    );
  }
  return warnings;
}

/**
 * Only invoked if a JPEG or WebP exceeds MAX_BYTES: caps longest edge at 2400 px
 * (preserving ≥ 1600 px width) and encodes at high quality (0.92). PNGs stay lossless.
 */
async function optimizeOversizedImage(file: File): Promise<File> {
  if (file.type !== 'image/jpeg' && file.type !== 'image/webp') return file;
  const dims = await readImageDimensions(file);
  if (!dims) return file;

  const maxEdge = 2400;
  const longest = Math.max(dims.width, dims.height);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.round(dims.width * scale);
  const height = Math.round(dims.height * scale);

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, 0.92));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name, { type: file.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Uploads an image to a public Storage bucket and returns its public URL.
 * Preserves original full-resolution files (no downscaling or compression under 10 MB).
 */
export async function uploadImage(bucket: ImageBucket, file: File, folder: string): Promise<string> {
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error('Use a JPG, PNG, WebP, GIF or AVIF image.');

  const uploadFile = file.size > MAX_BYTES ? await optimizeOversizedImage(file) : file;
  if (uploadFile.size > MAX_BYTES) {
    throw new Error(`Image is ${(uploadFile.size / 1024 / 1024).toFixed(1)} MB — the limit is 10 MB.`);
  }

  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storage = getSupabase().storage.from(bucket);
  const { error } = await storage.upload(path, uploadFile, {
    cacheControl: '31536000',
    contentType: uploadFile.type,
    upsert: false,
  });
  if (error) {
    throw new Error(
      error.message.includes('row-level security')
        ? 'Your role cannot upload to this folder.'
        : `Upload failed: ${error.message}`
    );
  }
  return storage.getPublicUrl(path).data.publicUrl;
}

const ALLOWED_VIDEO_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};
const MAX_VIDEO_BYTES = 5 * 1024 * 1024; // 5 MB strict cap to protect Supabase bandwidth

/**
 * Uploads a short compressed MP4/WebM ad creative (max 5 MB) to `ad-creatives`.
 * Recommends <= 3 MB H.264 MP4 or external Cloudflare R2 CDN URLs for larger assets.
 */
export async function uploadAdVideo(file: File, folder: string): Promise<string> {
  const ext = ALLOWED_VIDEO_TYPES[file.type];
  if (!ext) throw new Error('Use an MP4 or WebM video file.');
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `Video is ${(file.size / 1024 / 1024).toFixed(1)} MB — max upload is 5 MB (recommended ≤ 3 MB H.264 MP4, or host on Cloudflare R2 and paste the URL).`
    );
  }

  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storage = getSupabase().storage.from('ad-creatives');
  const { error } = await storage.upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    if (error.message.includes('row-level security')) {
      throw new Error('Your role cannot upload to this folder.');
    }
    throw new Error(
      `Upload failed: ${error.message}. Tip: host the .mp4 on Cloudflare R2 and paste the direct URL above.`
    );
  }
  return storage.getPublicUrl(path).data.publicUrl;
}

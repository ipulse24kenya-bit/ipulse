import { getSupabase } from '../lib/supabase/client';

export type ImageBucket = 'article-images' | 'ad-creatives';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Uploads an image to a public Storage bucket and returns its public URL.
 * Storage RLS only lets editors write `article-images` and ad managers write `ad-creatives`.
 */
export async function uploadImage(bucket: ImageBucket, file: File, folder: string): Promise<string> {
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) throw new Error('Use a JPG, PNG, WebP, GIF or AVIF image.');
  if (file.size > MAX_BYTES) throw new Error(`Image is ${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is 5 MB.`);

  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storage = getSupabase().storage.from(bucket);
  const { error } = await storage.upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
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

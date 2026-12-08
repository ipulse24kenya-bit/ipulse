export interface ParsedYouTube {
  youtubeId: string;
  isShort: boolean;
  /** Canonical URL stored in videos.youtube_url */
  canonicalUrl: string;
}

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Accepts youtube.com/watch?v=…, youtu.be/…, youtube.com/shorts/…, /embed/…, /live/…,
 * m./music./www. and youtube-nocookie hosts, or a bare 11-character video id.
 */
export function parseYouTubeUrl(input: string): ParsedYouTube | null {
  const raw = input.trim();
  if (!raw) return null;

  if (ID_RE.test(raw)) return build(raw, false);

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  const segments = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    return segments[0] && ID_RE.test(segments[0]) ? build(segments[0], false) : null;
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v');
    if (segments[0] === 'watch' && v && ID_RE.test(v)) return build(v, false);
    if (['shorts', 'embed', 'live', 'v'].includes(segments[0]) && segments[1] && ID_RE.test(segments[1])) {
      return build(segments[1], segments[0] === 'shorts');
    }
  }
  return null;
}

function build(youtubeId: string, isShort: boolean): ParsedYouTube {
  return {
    youtubeId,
    isShort,
    canonicalUrl: isShort
      ? `https://www.youtube.com/shorts/${youtubeId}`
      : `https://www.youtube.com/watch?v=${youtubeId}`,
  };
}

export const youtubeThumbnailUrl = (id: string) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

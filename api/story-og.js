// Vercel Function: per-story Open Graph previews for social crawlers.
// vercel.json routes /story/:slug here only for crawler user-agents; browsers get the SPA from the CDN.
// Any miss (unknown UA, bad slug, Supabase error) falls back to the SPA index.html.

const CRAWLER_RE =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot/i;

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80';

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const truncate = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

async function serveSpa(origin) {
  try {
    const res = await fetch(`${origin}/index.html`);
    if (res.ok) {
      return new Response(await res.text(), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' },
      });
    }
  } catch {
    /* fall through */
  }
  // Last resort: hand the visitor to the client-side router.
  return Response.redirect(`${origin}/`, 302);
}

async function lookupArticle(slug) {
  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return null;
  const url =
    `${base.replace(/\/$/, '')}/rest/v1/articles` +
    `?slug=eq.${encodeURIComponent(slug)}&status=eq.published` +
    `&select=title,excerpt,cover_image_url,slug,category,author_name,published_at&limit=1`;
  const res = await fetch(url, { headers: { apikey: key, Accept: 'application/json' } });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

export async function GET(request) {
  const reqUrl = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || reqUrl.host;
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  const origin = `${proto}://${host}`;
  const slug = (reqUrl.searchParams.get('slug') || '').trim();
  const ua = request.headers.get('user-agent') || '';

  if (!slug || !CRAWLER_RE.test(ua)) return serveSpa(origin);

  let article = null;
  try {
    article = await lookupArticle(slug);
  } catch {
    article = null;
  }
  if (!article) return serveSpa(origin);

  const pageUrl = `${origin}/story/${encodeURIComponent(article.slug)}`;
  const title = `${article.title} | iPulse24`;
  const description = truncate(article.excerpt || 'Fast, mobile-first journalism from Kenya to the World.', 200);
  const image = article.cover_image_url || FALLBACK_IMAGE;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<link rel="canonical" href="${escapeHtml(pageUrl)}" />
<meta property="og:site_name" content="iPulse24" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${escapeHtml(article.title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:image" content="${escapeHtml(image)}" />
<meta property="og:url" content="${escapeHtml(pageUrl)}" />
${article.published_at ? `<meta property="article:published_time" content="${escapeHtml(article.published_at)}" />` : ''}
${article.category ? `<meta property="article:section" content="${escapeHtml(article.category)}" />` : ''}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(article.title)}" />
<meta name="twitter:description" content="${escapeHtml(description)}" />
<meta name="twitter:image" content="${escapeHtml(image)}" />
</head>
<body>
<h1>${escapeHtml(article.title)}</h1>
<p>${escapeHtml(description)}</p>
<p><a href="${escapeHtml(pageUrl)}">Read on iPulse24</a></p>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
      'X-Story-OG': 'hit',
    },
  });
}

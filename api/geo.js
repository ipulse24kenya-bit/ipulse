// Vercel Function: zero-cost geo & bot detection from Vercel edge request headers.
const BOT_UA_RE =
  /(bot|crawler|spider|headless|lighthouse|pagespeed|puppeteer|playwright|selenium|phantom|curl|wget|python-requests|go-http-client|axios|node-fetch|facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|applebot|bingpreview|googlebot|bingbot|yandex|baiduspider|duckduckbot|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|oai-searchbot|chatgpt-user|claudebot|anthropic-ai|perplexitybot|amazonbot|ccbot|uptime|pingdom|statuscake|datadog|vercel)/i;

export async function GET(request) {
  const rawCountry = (request.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
  const rawCity = (request.headers.get('x-vercel-ip-city') || '').trim();
  const rawUa = (request.headers.get('user-agent') || '').trim();

  const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'Unknown';
  let city = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }

  const isBot = !rawUa || BOT_UA_RE.test(rawUa);

  return new Response(JSON.stringify({ country, city, isBot }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

// Vercel Function: zero-cost geo lookup from Vercel edge request headers.
export async function GET(request) {
  const rawCountry = (request.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
  const rawCity = (request.headers.get('x-vercel-ip-city') || '').trim();

  const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : 'Unknown';
  let city = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }

  return new Response(JSON.stringify({ country, city }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

export const config = {
  runtime: 'edge',
};

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      },
    });
  }

  const reqUrl = new URL(req.url);
  const q = (reqUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  const tag = (reqUrl.searchParams.get('tag') ?? '').trim().slice(0, 40);
  const country = (reqUrl.searchParams.get('country') ?? '').trim().slice(0, 4).toUpperCase();
  const limitRaw = Number(reqUrl.searchParams.get('limit') ?? 36);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 60) : 36;
  const offsetRaw = Number(reqUrl.searchParams.get('offset') ?? 0);
  const offset = Number.isFinite(offsetRaw) ? Math.max(offsetRaw, 0) : 0;

  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    order: 'clickcount',
    reverse: 'true',
    hidebroken: 'true',
  });

  if (q) params.set('name', q);
  if (tag) params.set('tag', tag);
  if (country) params.set('countrycode', country);

  for (const mirror of RADIO_BROWSER_MIRRORS) {
    try {
      const upstream = await fetch(`${mirror}/json/stations/search?${params.toString()}`, {
        headers: {
          'User-Agent': 'OndeLive/1.0 (+https://ondelive.app)',
          Accept: 'application/json',
        },
      });
      if (!upstream.ok) continue;

      const data = (await upstream.json()) as Array<Record<string, unknown>>;
      const stations = data
        .filter((item) => typeof item.url_resolved === 'string' && item.url_resolved.length > 0)
        .map((item) => ({
          id: String(item.stationuuid ?? ''),
          name: String(item.name ?? 'Station').trim(),
          url: String(item.url_resolved ?? item.url ?? ''),
          favicon: typeof item.favicon === 'string' ? item.favicon : '',
          country: typeof item.country === 'string' ? item.country : '',
          countryCode: typeof item.countrycode === 'string' ? item.countrycode : '',
          language: typeof item.language === 'string' ? item.language : '',
          tags: typeof item.tags === 'string' ? item.tags : '',
          codec: typeof item.codec === 'string' ? item.codec : 'MP3',
          bitrate: typeof item.bitrate === 'number' ? item.bitrate : 128,
          votes: typeof item.votes === 'number' ? item.votes : 0,
          homepage: typeof item.homepage === 'string' ? item.homepage : '',
        }));

      return new Response(JSON.stringify({ stations }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=120',
        },
      });
    } catch {
      // Try next mirror
    }
  }

  return new Response(JSON.stringify({ error: 'Annuaire indisponible', stations: [] }), {
    status: 502,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

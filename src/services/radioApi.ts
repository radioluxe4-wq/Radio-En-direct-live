import type { RadioStation } from '../types/radio';

export interface SearchStationsParams {
  query?: string;
  tag?: string;
  countryCode?: string;
  limit?: number;
  offset?: number;
}

const DIRECT_FALLBACK_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
];

export async function searchDirectoryStations(
  params: SearchStationsParams
): Promise<RadioStation[]> {
  const qs = new URLSearchParams();
  if (params.query) qs.set('q', params.query);
  if (params.tag) qs.set('tag', params.tag);
  if (params.countryCode) qs.set('country', params.countryCode);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));

  // Primary: server proxy (works on Express & Vercel Edge)
  try {
    const res = await fetch(`/api/radios?${qs.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { stations?: RadioStation[] };
      if (Array.isArray(json.stations)) {
        return json.stations;
      }
    }
  } catch {
    // Fallback to direct Radio Browser query
  }

  // Fallback: direct Radio Browser API (works even on pure static hosts)
  const directParams = new URLSearchParams({
    limit: String(params.limit ?? 36),
    offset: String(params.offset ?? 0),
    order: 'clickcount',
    reverse: 'true',
    hidebroken: 'true',
  });
  if (params.query) directParams.set('name', params.query);
  if (params.tag) directParams.set('tag', params.tag);
  if (params.countryCode) directParams.set('countrycode', params.countryCode);

  for (const mirror of DIRECT_FALLBACK_MIRRORS) {
    try {
      const res = await fetch(
        `${mirror}/json/stations/search?${directParams.toString()}`
      );
      if (!res.ok) continue;
      const raw = (await res.json()) as Array<Record<string, unknown>>;
      return raw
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
        }));
    } catch {
      // Try next mirror
    }
  }

  return [];
}

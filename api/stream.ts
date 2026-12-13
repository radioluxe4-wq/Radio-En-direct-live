export const config = {
  runtime: 'edge',
};

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  if (lower.startsWith('fe80:') || lower.startsWith('fc00:') || lower.startsWith('fd00:')) {
    return true;
  }

  return false;
}

function validateStreamUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (isBlockedHost(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function rewriteM3u8Playlist(content: string, baseUrl: string): string {
  return content
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          try {
            const resolved = new URL(uri, baseUrl).toString();
            return `URI="/api/stream?url=${encodeURIComponent(resolved)}"`;
          } catch {
            return `URI="${uri}"`;
          }
        });
      }
      try {
        const resolved = new URL(trimmed, baseUrl).toString();
        return `/api/stream?url=${encodeURIComponent(resolved)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Range',
      },
    });
  }

  const reqUrl = new URL(req.url);
  const rawUrl = reqUrl.searchParams.get('url') ?? '';
  const target = validateStreamUrl(rawUrl);

  if (!target) {
    return new Response(JSON.stringify({ error: 'URL de flux invalide' }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'OndeLive/1.0 (Radio Player)',
      Accept: '*/*',
    };
    const range = req.headers.get('range');
    if (range) headers['Range'] = range;

    const upstream = await fetch(target.toString(), {
      redirect: 'follow',
      headers,
    });

    if (!upstream.ok || !upstream.body) {
      return new Response(null, {
        status: upstream.status || 502,
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    }

    const finalUrl = validateStreamUrl(upstream.url) ?? target;
    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    const isPlaylist =
      contentType.toLowerCase().includes('mpegurl') ||
      finalUrl.pathname.toLowerCase().endsWith('.m3u8');

    if (isPlaylist) {
      const text = await upstream.text();
      const rewritten = rewriteM3u8Playlist(text, finalUrl.toString());
      return new Response(rewritten, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        },
      });
    }

    const resHeaders = new Headers({
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Type, Content-Length',
      'Cache-Control': 'no-store',
    });

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      resHeaders.set('Content-Length', contentLength);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: resHeaders,
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Flux audio indisponible' }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}

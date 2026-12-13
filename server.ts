import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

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

  // Block private IPv4 ranges & metadata IPs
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

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');

  // CORS preflight for API routes
  app.options('/api/{*splat}', (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.status(204).end();
  });

  // Radio Browser directory proxy
  app.get('/api/radios', async (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().slice(0, 40) : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim().slice(0, 4).toUpperCase() : '';
    const limitRaw = Number(req.query.limit ?? 36);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 60) : 36;
    const offsetRaw = Number(req.query.offset ?? 0);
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
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      try {
        const upstream = await fetch(`${mirror}/json/stations/search?${params.toString()}`, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'OndeLive/1.0 (+https://ondelive.app)',
            Accept: 'application/json',
          },
        });
        clearTimeout(timeout);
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

        res.setHeader('Cache-Control', 'public, max-age=120');
        res.json({ stations });
        return;
      } catch {
        clearTimeout(timeout);
      }
    }

    res.status(502).json({ error: 'Impossible de joindre annuaire radio', stations: [] });
  });

  // CORS-clean live audio stream proxy (supports MP3/AAC & HLS m3u8 playlists)
  app.get('/api/stream', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const target = validateStreamUrl(rawUrl);

    if (!target) {
      res.status(400).json({ error: 'URL de flux invalide' });
      return;
    }

    const controller = new AbortController();
    req.on('close', () => {
      controller.abort();
    });

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'OndeLive/1.0 (Radio Player)',
        Accept: '*/*',
      };
      if (typeof req.headers.range === 'string') {
        headers['Range'] = req.headers.range;
      }

      const upstream = await fetch(target.toString(), {
        signal: controller.signal,
        redirect: 'follow',
        headers,
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).end();
        return;
      }

      const finalUrl = validateStreamUrl(upstream.url) ?? target;
      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const isPlaylist =
        contentType.toLowerCase().includes('mpegurl') ||
        finalUrl.pathname.toLowerCase().endsWith('.m3u8');

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Type, Content-Length');
      res.setHeader('Cache-Control', 'no-store');

      if (isPlaylist) {
        const text = await upstream.text();
        const rewritten = rewriteM3u8Playlist(text, finalUrl.toString());
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.status(200).send(rewritten);
        return;
      }

      res.setHeader('Content-Type', contentType);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Flux audio indisponible' });
      } else {
        res.end();
      }
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`OndeLive server running on http://localhost:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

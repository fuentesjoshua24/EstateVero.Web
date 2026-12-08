import { injectHead, noIndexHead, propertyId, propertyPage, robotsTxt, searchPage, searchQuery, SeoPage, SeoProperty, SeoSearch, SitemapEntry, sitemapXml } from './seo';

export interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  /** Public API origin (wrangler.jsonc "vars"). */
  API_ORIGIN: string;
  /** Shared secret (wrangler secret, never in wrangler.jsonc). Must equal the API's RateLimiting__ProxySecret. */
  PROXY_SECRET?: string;
}

const CLIENT_IP_HEADER = 'X-EstateVero-Client-IP';
const PROXY_SECRET_HEADER = 'X-EstateVero-Proxy-Secret';

function apiOriginOf(env: Env): URL | null {
  const apiOrigin = new URL(env.API_ORIGIN);
  return apiOrigin.protocol !== 'https:' || apiOrigin.username || apiOrigin.password ? null : apiOrigin;
}

/** The visitor's IP for the API's rate limits. Never let a browser supply these itself. */
function setClientIp(headers: Headers, request: Request, env: Env): Headers {
  headers.delete(CLIENT_IP_HEADER);
  headers.delete(PROXY_SECRET_HEADER);
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (env.PROXY_SECRET && clientIp) {
    headers.set(CLIENT_IP_HEADER, clientIp);
    headers.set(PROXY_SECRET_HEADER, env.PROXY_SECRET);
  }
  return headers;
}

/** Public data for SEO, asked without the visitor's cookies. 'missing' is a 404; null means the API cannot answer. */
async function publicJson<T>(request: Request, env: Env, apiOrigin: URL, path: string): Promise<T | 'missing' | null> {
  try {
    const headers = setClientIp(new Headers({ Accept: 'application/json' }), request, env);
    const response = await fetch(new Request(new URL(path, apiOrigin), { headers }));
    if (response.status === 404) return 'missing';
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * Property and search pages: index.html with the page's own title, description, canonical address and preview tags. A
 * property that is not public answers 404. When the API is unreachable the plain app is served, so the site never
 * breaks because of SEO.
 */
async function seoPage(request: Request, env: Env, apiOrigin: URL): Promise<Response> {
  const url = new URL(request.url);
  const id = propertyId(url.pathname);
  const load = async (): Promise<SeoPage | 'missing' | 'empty' | null> => {
    if (id) {
      const property = await publicJson<SeoProperty>(request, env, apiOrigin, `/api/listings/${id}`);
      return property && property !== 'missing' ? propertyPage(property, url.origin) : property;
    }
    const result = await publicJson<SeoSearch>(request, env, apiOrigin, `/api/listings?${searchQuery(url.searchParams)}`);
    return result && result !== 'missing' ? (searchPage(url.searchParams, result) ?? 'empty') : null;
  };
  const [shell, page] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/', url), { headers: { Accept: 'text/html' } })),
    load(),
  ]);
  if (!shell.ok || !page) return shell;
  const html = await shell.text();
  const headers = new Headers(shell.headers);
  // They describe the unchanged index.html.
  for (const name of ['Content-Length', 'ETag', 'Last-Modified']) headers.delete(name);
  const body = typeof page === 'string' ? noIndexHead(html) : injectHead(html, page, url.origin);
  return new Response(request.method === 'HEAD' ? null : body, { status: page === 'missing' ? 404 : 200, headers });
}

/**
 * Serves the Angular build and proxies /api/* to the API, so the auth cookie is first-party on the web
 * origin. Forwards the real client IP (with a shared secret) so the API can rate-limit per visitor
 * instead of per Cloudflare egress IP. Also writes the SEO tags and serves sitemap.xml and robots.txt (seo.ts).
 */
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/api' || requestUrl.pathname.startsWith('/api/')) {
      const apiOrigin = apiOriginOf(env);
      if (!apiOrigin) {
        return new Response('API_ORIGIN must be an HTTPS origin without credentials.', { status: 500 });
      }

      const headers = setClientIp(new Headers(request.headers), request, env);

      const apiUrl = new URL(requestUrl.pathname + requestUrl.search, apiOrigin);
      return fetch(
        new Request(apiUrl, {
          method: request.method,
          headers,
          // API payloads are small JSON bodies; buffering avoids streaming/duplex differences between runtimes.
          body: request.method === 'GET' || request.method === 'HEAD' ? null : await request.arrayBuffer(),
          redirect: 'manual',
        }),
      );
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      if (requestUrl.pathname === '/robots.txt') {
        return new Response(robotsTxt(requestUrl.origin), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        });
      }
      const isSitemap = requestUrl.pathname === '/sitemap.xml';
      const isSeoPage = requestUrl.pathname === '/search' || propertyId(requestUrl.pathname) !== null;
      const apiOrigin = isSitemap || isSeoPage ? apiOriginOf(env) : null;
      if (isSitemap) {
        const entries = apiOrigin && (await publicJson<SitemapEntry[]>(request, env, apiOrigin, '/api/listings/sitemap'));
        if (!entries || entries === 'missing') return new Response('Sitemap unavailable.', { status: 503, headers: { 'Retry-After': '300' } });
        return new Response(sitemapXml(entries, requestUrl.origin), {
          headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        });
      }
      if (apiOrigin) return seoPage(request, env, apiOrigin);
    }

    return env.ASSETS.fetch(request);
  },
};

export default worker;

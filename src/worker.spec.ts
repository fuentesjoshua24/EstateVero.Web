import { card, pageOf, property } from './testing/public-listing-fixtures';
import worker, { Env } from './worker';

describe('Cloudflare worker', () => {
  let forwarded: Request | undefined;
  const assets = { fetch: vi.fn(async () => new Response('asset')) };
  const env = (overrides: Partial<Env> = {}): Env => ({
    ASSETS: assets,
    API_ORIGIN: 'https://api.example.test',
    PROXY_SECRET: 'proxy-secret',
    ...overrides,
  });

  beforeEach(() => {
    forwarded = undefined;
    assets.fetch.mockClear();
    vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
      forwarded = request;
      return new Response('api');
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('serves non-API paths from static assets', async () => {
    await worker.fetch(new Request('https://web.example.test/account'), env());
    expect(assets.fetch).toHaveBeenCalled();
    expect(forwarded).toBeUndefined();
  });

  it('proxies /api requests to the API origin, keeping path and query', async () => {
    await worker.fetch(new Request('https://web.example.test/api/admin/users?page=2'), env());
    expect(forwarded?.url).toBe('https://api.example.test/api/admin/users?page=2');
  });

  it('forwards the visitor IP with the proxy secret and strips spoofed copies', async () => {
    const request = new Request('https://web.example.test/api/auth/login', {
      method: 'POST',
      body: '{}',
      headers: {
        'CF-Connecting-IP': '203.0.113.9',
        'X-EstateVero-Client-IP': '1.2.3.4',
        'X-EstateVero-Proxy-Secret': 'guess',
        Cookie: 'estatevero_auth=abc',
      },
    });

    await worker.fetch(request, env());

    expect(forwarded?.method).toBe('POST');
    expect(forwarded?.headers.get('X-EstateVero-Client-IP')).toBe('203.0.113.9');
    expect(forwarded?.headers.get('X-EstateVero-Proxy-Secret')).toBe('proxy-secret');
    expect(forwarded?.headers.get('Cookie')).toBe('estatevero_auth=abc');
  });

  it('does not send client IP headers when no proxy secret is configured', async () => {
    const request = new Request('https://web.example.test/api/users/me', {
      headers: { 'CF-Connecting-IP': '203.0.113.9', 'X-EstateVero-Client-IP': '1.2.3.4' },
    });

    await worker.fetch(request, env({ PROXY_SECRET: undefined }));

    expect(forwarded?.headers.has('X-EstateVero-Client-IP')).toBe(false);
    expect(forwarded?.headers.has('X-EstateVero-Proxy-Secret')).toBe(false);
  });

  it('refuses a non-HTTPS API origin', async () => {
    const response = await worker.fetch(new Request('https://web.example.test/api/x'), env({ API_ORIGIN: 'http://api.example.test' }));
    expect(response.status).toBe(500);
    expect(forwarded).toBeUndefined();
  });

  describe('SEO', () => {
    const id = '4af79792-45a6-46ba-9d21-87b94b2b2417';
    const shell = '<html><head><title>EstateVero</title></head><body><app-root></app-root></body></html>';
    let asked: Request[];
    const get = (path: string, api: () => Response, init?: RequestInit) => {
      asked = [];
      assets.fetch.mockImplementation(async () =>
        new Response(shell, { headers: { 'Content-Type': 'text/html', ETag: '"shell"', 'Content-Security-Policy': "default-src 'self'" } }));
      vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
        asked.push(request);
        return api();
      }));
      return worker.fetch(new Request(`https://web.example.test${path}`, init), env());
    };

    afterEach(() => assets.fetch.mockImplementation(async () => new Response('asset')));

    it('writes the property into the page without sending the visitor\'s cookies', async () => {
      const response = await get(`/properties/${id}`, () => Response.json(property({ id })), {
        headers: { Cookie: 'estatevero_auth=abc', 'CF-Connecting-IP': '203.0.113.9' },
      });
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('<title>House in Teachers Village · EstateVero</title>');
      expect(response.headers.get('Content-Security-Policy')).toBe("default-src 'self'");
      expect(response.headers.get('ETag')).toBeNull();
      expect(asked[0].url).toBe(`https://api.example.test/api/listings/${id}`);
      expect(asked[0].headers.get('Cookie')).toBeNull();
      expect(asked[0].headers.get('X-EstateVero-Client-IP')).toBe('203.0.113.9');
    });

    it('answers 404 for a property that is not public', async () => {
      const response = await get(`/properties/${id}`, () => new Response('{}', { status: 404 }));
      expect(response.status).toBe(404);
      expect(await response.text()).toContain('<meta name="robots" content="noindex">');
    });

    it('serves the plain app when the API fails', async () => {
      const response = await get(`/properties/${id}`, () => new Response('busy', { status: 503 }));
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(shell);
    });

    it('titles search pages and keeps empty ones out of search engines', async () => {
      const found = await get('/search?city=Makati&page=2', () => Response.json(pageOf([card()])));
      expect(asked[0].url).toBe('https://api.example.test/api/listings?city=Makati');
      expect(await found.text()).toContain('<link rel="canonical" href="https://web.example.test/search?city=Makati">');
      const empty = await get('/search?city=Nowhere', () => Response.json(pageOf([])));
      expect(empty.status).toBe(200);
      expect(await empty.text()).toContain('noindex');
    });

    it('serves sitemap.xml and robots.txt', async () => {
      const sitemap = await get('/sitemap.xml', () => Response.json([{ path: '/', lastModified: null }]));
      expect(sitemap.headers.get('Content-Type')).toContain('application/xml');
      expect(await sitemap.text()).toContain('<loc>https://web.example.test/</loc>');
      expect((await get('/sitemap.xml', () => new Response('', { status: 500 }))).status).toBe(503);
      expect(await (await get('/robots.txt', () => new Response())).text()).toContain('Sitemap: https://web.example.test/sitemap.xml');
    });
  });
});

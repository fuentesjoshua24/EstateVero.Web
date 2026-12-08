import { searchTitle } from './app/core/listings/search-title';

/**
 * Search-engine support for the Cloudflare Worker (there is no server-side rendering). For property and search pages
 * the Worker asks the public API for the content and writes title, description and link-preview tags into index.html
 * before the Angular app starts. Pure functions only (no Worker APIs), so they are unit-tested.
 */

export const SITE_NAME = 'EstateVero';

/** The parts of the API's public property that are used here. */
export interface SeoProperty {
  id: string;
  title: string;
  description: string;
  categoryName: string;
  listingType: string;
  price: number | null;
  barangay: string | null;
  city: string | null;
  province: string | null;
  images: { url: string; kind: string }[];
  publishedAt: string | null;
}

/** The parts of the API's search result that are used here. */
export interface SeoSearch {
  items: { categoryName: string; coverUrl: string | null }[];
  totalCount: number;
}

export interface SeoPage {
  /** Path and query of the canonical address. */
  path: string;
  title: string;
  description: string;
  imageUrl: string | null;
  jsonLd: Record<string, unknown> | null;
}

export interface SitemapEntry {
  path: string;
  lastModified: string | null;
}

const PROPERTY_PATH = /^\/properties\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i;

export function propertyId(pathname: string): string | null {
  return PROPERTY_PATH.exec(pathname)?.[1].toLowerCase() ?? null;
}

/** The only filters that make a page of their own, in the order of the API's sitemap. Others share its address. */
const TOPIC_FILTERS = ['listingType', 'category', 'province', 'city'] as const;

export function searchQuery(url: URLSearchParams): string {
  return TOPIC_FILTERS.filter((name) => url.get(name)?.trim())
    .map((name) => `${name}=${encodeURIComponent(url.get(name)!.trim())}`)
    .join('&');
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** JSON inside a script tag: "<" is escaped so the content can never close the tag. */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** One line of at most about 160 characters, cut between words. */
export function summary(text: string, max = 160): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : cut.length)}…`;
}

export function propertyPage(p: SeoProperty, origin: string): SeoPage {
  const path = `/properties/${p.id.toLowerCase()}`;
  const rent = p.listingType === 'ForRent';
  const place = [p.barangay, p.city, p.province].filter(Boolean).join(', ');
  const price = p.price === null ? '' : `₱${p.price.toLocaleString('en-PH', { maximumFractionDigits: 2 })}${rent ? ' a month' : ''}. `;
  const photos = p.images.filter((i) => i.kind === 'Photo').map((i) => i.url);
  const description = summary(`${p.categoryName} for ${rent ? 'rent' : 'sale'} in ${place}. ${price}${p.description}`);
  return {
    path,
    title: p.title,
    description,
    imageUrl: photos[0] ?? null,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'RealEstateListing',
      name: p.title,
      description,
      url: origin + path,
      ...(p.publishedAt ? { datePosted: p.publishedAt } : {}),
      ...(photos.length ? { image: photos.slice(0, 5).map((url) => origin + url) } : {}),
      ...(p.price === null ? {} : {
        offers: {
          '@type': 'Offer',
          price: p.price.toFixed(2),
          priceCurrency: 'PHP',
          businessFunction: `http://purl.org/goodrelations/v1#${rent ? 'LeaseOut' : 'Sell'}`,
          availability: 'https://schema.org/InStock',
          url: origin + path,
        },
      }),
    },
  };
}

/** Null when nothing matches: an empty page should not be in a search engine. */
export function searchPage(url: URLSearchParams, result: SeoSearch): SeoPage | null {
  if (!result.totalCount) return null;
  const query = searchQuery(url);
  const title = searchTitle({
    listingType: url.get('listingType')?.trim(),
    categoryName: url.get('category')?.trim() ? result.items[0]?.categoryName : null,
    province: url.get('province')?.trim(),
    city: url.get('city')?.trim(),
  });
  const count = `${result.totalCount.toLocaleString('en-PH')} ${result.totalCount === 1 ? 'property' : 'properties'}`;
  return {
    path: query ? `/search?${query}` : '/search',
    title,
    description: `${title}: ${count} on ${SITE_NAME}, posted by owners and agents. See photos, prices and locations.`,
    imageUrl: result.items.find((i) => i.coverUrl)?.coverUrl ?? null,
    jsonLd: null,
  };
}

/** index.html with the page's title and head tags (all values escaped); the default description is replaced. */
export function injectHead(html: string, page: SeoPage, origin: string): string {
  const url = escapeHtml(origin + page.path);
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const tags = [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    ...(page.imageUrl ? [`<meta property="og:image" content="${escapeHtml(origin + page.imageUrl)}">`] : []),
    `<meta name="twitter:card" content="${page.imageUrl ? 'summary_large_image' : 'summary'}">`,
    ...(page.jsonLd ? [`<script type="application/ld+json">${jsonForScript(page.jsonLd)}</script>`] : []),
  ].join('\n  ');
  // Replacement functions: a "$" in a listing must not be read as a pattern.
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title} · ${SITE_NAME}</title>`)
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace('</head>', () => `  ${tags}\n</head>`);
}

/** index.html for a page without content: the app explains it; search engines drop the address. */
export function noIndexHead(html: string): string {
  return html.replace('</head>', '  <meta name="robots" content="noindex">\n</head>');
}

export function sitemapXml(entries: SitemapEntry[], origin: string): string {
  const urls = entries.map((e) => {
    const lastmod = e.lastModified ? `<lastmod>${escapeHtml(e.lastModified.slice(0, 10))}</lastmod>` : '';
    return `  <url><loc>${escapeHtml(origin + e.path)}</loc>${lastmod}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** Private areas are not crawled. The public API stays open: crawlers that run the app need it, and photos live there. */
export function robotsTxt(origin: string): string {
  return [
    'User-agent: *',
    ...['/admin', '/account', '/sell', '/login', '/reset-password', '/verify-email', '/accept-invitation',
      '/api/admin', '/api/account', '/api/auth', '/api/users'].map((path) => `Disallow: ${path}`),
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

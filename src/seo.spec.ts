import { property } from './testing/public-listing-fixtures';
import { injectHead, propertyId, propertyPage, robotsTxt, searchPage, searchQuery, sitemapXml, summary } from './seo';

const ORIGIN = 'https://web.example.test';
const HTML = '<html><head><title>EstateVero</title>\n  <meta name="description" content="Default"></head><body></body></html>';
const ID = '4af79792-45a6-46ba-9d21-87b94b2b2417';

describe('seo', () => {
  it('recognises property addresses only', () => {
    expect(propertyId(`/properties/${ID.toUpperCase()}/`)).toBe(ID);
    expect(propertyId('/properties/new')).toBeNull();
    expect(propertyId(`/properties/${ID}/edit`)).toBeNull();
  });

  it('describes a property without its street', () => {
    const page = propertyPage({ ...property({ id: ID }) }, ORIGIN);
    expect(page.path).toBe(`/properties/${ID}`);
    expect(page.description).toBe('House & Lot for sale in Teachers Village East, Quezon City, Metro Manila. ₱8,500,000. Well-kept house near schools.');
    expect(page.imageUrl).toBe('/api/media/listings/l/1.jpg');
    expect(page.jsonLd).toMatchObject({
      '@type': 'RealEstateListing',
      image: [`${ORIGIN}/api/media/listings/l/1.jpg`],
      offers: { price: '8500000.00', priceCurrency: 'PHP' },
    });
    expect(JSON.stringify(page)).not.toContain('Maginhawa');
  });

  it('escapes what sellers write', () => {
    const title = 'Lot "A" </title></script><script>alert(1)</script> $& deal';
    const html = injectHead(HTML, propertyPage(property({ id: ID, title }), ORIGIN), ORIGIN);
    const bodyStart = html.indexOf('<body>');
    expect(html).not.toContain('<script>alert');
    expect(html.match(/<\/script>/g)?.length).toBe(1);
    expect(html).toContain('$&amp; deal');
    const json = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)![1];
    expect((JSON.parse(json) as { name: string }).name).toBe(title);
    expect(html.match(/name="description"/g)?.length).toBe(1);
    expect(html.slice(0, bodyStart)).toContain(`<link rel="canonical" href="${ORIGIN}/properties/${ID}">`);
  });

  it('gives a search page one address and title, whatever else is in the URL', () => {
    const url = new URLSearchParams('page=3&city=Makati&q=pool&province=Metro Manila&category=condominium&listingType=ForRent&view=map');
    expect(searchQuery(url)).toBe('listingType=ForRent&category=condominium&province=Metro%20Manila&city=Makati');
    const page = searchPage(url, { items: [{ categoryName: 'Condominium', coverUrl: null }], totalCount: 1 })!;
    expect(page.title).toBe('Condominium for rent in Makati, Metro Manila');
    expect(page.description).toContain('1 property on EstateVero');
    expect(searchPage(url, { items: [], totalCount: 0 })).toBeNull();
    expect(searchPage(new URLSearchParams(), { items: [{ categoryName: 'Lot', coverUrl: null }], totalCount: 1200 })!).toMatchObject({
      path: '/search', title: 'Properties for sale and rent',
    });
  });

  it('cuts long descriptions between words', () => {
    const text = summary('word '.repeat(100));
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith('word…')).toBe(true);
  });

  it('writes a valid sitemap and keeps private areas out of robots.txt', () => {
    const xml = sitemapXml([{ path: '/search?province=Cebu&city=Mandaue', lastModified: '2026-12-07T01:00:00Z' }, { path: '/', lastModified: null }], ORIGIN);
    expect(xml).toContain(`<url><loc>${ORIGIN}/search?province=Cebu&amp;city=Mandaue</loc><lastmod>2026-12-07</lastmod></url>`);
    expect(new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('url').length).toBe(2);
    const robots = robotsTxt(ORIGIN);
    expect(robots).toContain('Disallow: /account\n');
    expect(robots).not.toContain('Disallow: /api\n');
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });
});

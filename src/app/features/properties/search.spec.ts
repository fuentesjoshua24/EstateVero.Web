import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { amenities, categories } from '../../../testing/listing-fixtures';
import { card, pageOf, pin, stubMapSize } from '../../../testing/public-listing-fixtures';
import { API } from '../../../testing/test-users';
import { Search } from './search';

describe('Search', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
  };
  const open = async (url: string) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'search', component: Search }])],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(url);
    el = harness.routeNativeElement!;
    http.expectOne(`${API}/categories`).flush(categories);
    http.expectOne(`${API}/amenities`).flush(amenities);
    http.expectOne(`${API}/listings/locations`).flush([
      { province: 'Cebu', city: 'Mandaue', count: 1 },
      { province: 'Metro Manila', city: 'Makati', count: 2 },
      { province: 'Metro Manila', city: 'Quezon City', count: 4 },
    ]);
  };
  const set = (selector: string, value: string, event = 'input') => {
    const control = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    control.value = value;
    control.dispatchEvent(new Event(event));
  };
  const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit'));

  afterEach(() => {
    // The advertisement and the view count have their own tests.
    http.match((r) => r.url.includes('/advertisements/') || r.url.endsWith('/view'));
    http.verify();
  });

  it('searches with the filters in the URL and fills the form from them', async () => {
    await open('/search?q=garden&province=Metro%20Manila&city=Makati&minPrice=1000000&amenityIds=am-pool&amenityIds=am-gym&utm_source=x');
    const request = http.expectOne((r) => r.url === `${API}/listings`);
    expect(request.request.params.get('city')).toBe('Makati');
    expect(request.request.params.getAll('amenityIds')).toEqual(['am-pool', 'am-gym']);
    expect(request.request.params.has('utm_source')).toBe(false);
    request.flush(pageOf([card()]));
    await settle();

    expect(el.querySelector<HTMLSelectElement>('#city')!.value).toBe('Makati');
    expect(el.querySelector<HTMLInputElement>('#minPrice')!.value).toBe('1000000');
    expect(el.querySelectorAll('fieldset input:checked').length).toBe(2);
    expect(el.querySelector('.results-bar [role="status"]')?.textContent).toContain('1 property');
    const link = el.querySelector('a[href="/properties/listing-1"]')!;
    expect(link.textContent).toContain('3 bed · 2 bath · 140 sqm floor · 1,200 sqm lot');
    expect(link.textContent).toContain('Teachers Village East, Quezon City, Metro Manila');
  });

  it('puts new filters in the URL and goes back to the first page', async () => {
    await open('/search?page=2&q=garden');
    http.expectOne(`${API}/listings?q=garden&page=2`).flush(pageOf([card()], 2, 30));
    await settle();
    expect(el.querySelector('.pager')?.textContent).toContain('Page 2 of 2');
    expect(el.querySelector('.pager a')?.getAttribute('href')).toBe('/search?page=1&q=garden');

    set('#listingType', 'ForRent', 'change');
    set('#maxPrice', '30000');
    submit();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/search?q=garden&listingType=ForRent&maxPrice=30000');
    http.expectOne(`${API}/listings?q=garden&listingType=ForRent&maxPrice=30000`).flush(pageOf([]));
    await settle();
    expect(el.textContent).toContain('No properties match your search.');
  });

  it('clears the city when the province changes', async () => {
    await open('/search?province=Metro%20Manila&city=Makati');
    http.expectOne((r) => r.url === `${API}/listings`).flush(pageOf([]));
    await settle();
    set('#province', 'Cebu', 'change');
    await settle();
    expect(el.querySelector<HTMLSelectElement>('#city')!.value).toBe('');
    expect(el.querySelector('#city')!.textContent).toContain('Mandaue (1)');
    expect(el.querySelector('#city')!.textContent).not.toContain('Makati');
  });

  it('refuses a reversed price range without searching', async () => {
    await open('/search');
    http.expectOne(`${API}/listings`).flush(pageOf([]));
    await settle();
    expect(el.textContent).toContain('No properties have been published yet.');
    set('#minPrice', '500');
    set('#maxPrice', '100');
    submit();
    await settle();
    expect(el.querySelector('.field-error')?.textContent).toContain('cannot be above');
    http.expectNone((r) => r.url === `${API}/listings`);
  });

  it('shows the API message for a bad URL', async () => {
    await open('/search?page=0');
    http.expectOne(`${API}/listings?page=0`).flush({ errors: { Page: ['Page must be 1 or more.'] } }, { status: 400, statusText: 'Bad Request' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Page must be 1 or more.');
  });

  it('ignores the answer to an older search', async () => {
    await open('/search?q=old');
    const old = http.expectOne(`${API}/listings?q=old`);
    await harness.navigateByUrl('/search?q=new');
    http.expectOne(`${API}/listings?q=new`).flush(pageOf([card({ title: 'New result' })]));
    await settle();
    old.flush(pageOf([card({ title: 'Old result' })]));
    await settle();
    expect(el.textContent).toContain('New result');
    expect(el.textContent).not.toContain('Old result');
  });

  it('names the page after its filters', async () => {
    await open(`/search?listingType=ForRent&category=${categories[0].slug}&province=Cebu&city=Mandaue`);
    http.expectOne((r) => r.url === `${API}/listings`).flush(pageOf([]));
    await settle();
    expect(el.querySelector('h1')?.textContent).toBe(`${categories[0].name} for rent in Mandaue, Cebu`);
    expect(TestBed.inject(Title).getTitle()).toBe(`${categories[0].name} for rent in Mandaue, Cebu · EstateVero`);
  });

  it('shows the same search on a map and keeps the map when filters change', async () => {
    const restore = stubMapSize();
    const mapRequest = () => vi.waitFor(() => http.expectOne((r) => r.url === `${API}/listings/map`));
    await open('/search?view=map&city=Makati');
    harness.detectChanges();
    http.expectNone((r) => r.url === `${API}/listings`);
    const request = await mapRequest();
    expect(request.request.params.get('city')).toBe('Makati');
    expect(request.request.params.has('view')).toBe(false);
    request.flush({ pins: [], totalCount: 0 });
    await settle();
    expect(el.querySelector('.views [aria-current="page"]')?.textContent).toBe('Map');
    expect(el.querySelector('.views a')?.getAttribute('href')).toBe('/search?city=Makati');

    set('#listingType', 'ForRent', 'change');
    submit();
    await settle();
    expect(TestBed.inject(Router).url).toContain('view=map');
    const next = await mapRequest();
    expect(next.request.params.get('listingType')).toBe('ForRent');
    next.flush({ pins: [pin()], totalCount: 1 });
    harness.fixture.destroy();
    restore();
  });
});

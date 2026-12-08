import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { pin, stubMapSize } from '../../../testing/public-listing-fixtures';
import { API } from '../../../testing/test-users';
import { groupPins, shortPeso } from './map-clusters';
import { SearchMap } from './search-map';

describe('map pins', () => {
  it('groups pins that would overlap on the screen', () => {
    const pins = [pin({ id: 'a' }), pin({ id: 'b', longitude: 121.07 }), pin({ id: 'c', longitude: 122 })];
    const at = (scale: number) => groupPins(pins, (p) => ({ x: p.longitude * scale, y: 0 })).map((g) => g.pins.map((p) => p.id));
    expect(at(1000)).toEqual([['a', 'b'], ['c']]);
    expect(at(10000)).toEqual([['a'], ['b'], ['c']]);
    expect(at(1)).toEqual([['a', 'b', 'c']]);
  });

  it('shortens prices', () => {
    expect([850, 25000, 999999, 8500000, 125400000, 1200000000, null].map(shortPeso)).toEqual(['₱850', '₱25K', '₱1M', '₱8.5M', '₱125M', '₱1.2B', '—']);
  });
});

describe('SearchMap', () => {
  let fixture: ComponentFixture<SearchMap>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let restore: () => void;

  const mapRequest = () => vi.waitFor(() => http.expectOne((r) => r.url === `${API}/listings/map`));
  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };

  beforeEach(() => {
    restore = stubMapSize();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SearchMap);
    fixture.componentRef.setInput('params', { listingType: 'ForSale' });
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    http.match((r) => r.url.includes('/advertisements/'));
    http.verify();
    restore();
  });

  it('asks for the whole country first, then for the part in view, and opens a pin', async () => {
    const first = await mapRequest();
    expect(first.request.params.get('listingType')).toBe('ForSale');
    expect(first.request.params.get('south')).toBe('4');
    first.flush({ pins: [pin()], totalCount: 1 });
    // The map zooms to the result and asks again for that area.
    const second = await mapRequest();
    expect(Number(second.request.params.get('south'))).toBeGreaterThan(14);
    expect(Number(second.request.params.get('north'))).toBeLessThan(15);
    second.flush({ pins: [pin()], totalCount: 1 });
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('1 property in this area.');

    const marker = el.querySelector<HTMLElement>('.map-pin')!;
    expect(marker.textContent).toBe('₱8.5M');
    expect(marker.title).toBe('House in Teachers Village, ₱8,500,000');
    marker.click();
    await settle();
    expect(el.querySelector('section a')?.getAttribute('href')).toBe('/properties/listing-1');
  });

  it('lists every property at the same place and says when some are not shown', async () => {
    (await mapRequest()).flush({ pins: [pin(), pin({ id: 'listing-2', approximate: true })], totalCount: 700 });
    (await mapRequest()).flush({ pins: [pin(), pin({ id: 'listing-2', approximate: true })], totalCount: 700 });
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Showing the newest 2; zoom in to see the rest.');
    expect(el.querySelector('.map-pin')?.textContent).toBe('2 properties');
    el.querySelector<HTMLElement>('.map-pin')!.click();
    await settle();
    expect(el.querySelectorAll('section li').length).toBe(2);
    expect(el.querySelector('section')?.textContent).toContain('Approximate location');
  });

  it('shows API errors', async () => {
    (await mapRequest()).flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Too many requests.');
  });
});

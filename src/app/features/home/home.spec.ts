import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { card, pageOf } from '../../../testing/public-listing-fixtures';
import { API, member } from '../../../testing/test-users';
import { AuthService } from '../../core/auth/auth.service';
import { PublicListingSummary } from '../../core/listings/public-listings.models';
import { Home } from './home';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const setup = async (items: PublicListingSummary[] = [], signedIn = false, featured: PublicListingSummary[] = []) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    if (signedIn) TestBed.inject(AuthService).currentUser.set(member);
    fixture = TestBed.createComponent(Home);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/listings/locations`).flush([
      { province: 'Cebu', city: 'Mandaue', count: 1 },
      { province: 'Metro Manila', city: 'Makati', count: 4 },
    ]);
    http.expectOne(`${API}/listings/featured`).flush(featured);
    http.expectOne(`${API}/listings?sort=Newest`).flush(pageOf(items));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => {
    // The advertisement and the view count have their own tests.
    http.match((r) => r.url.includes('/advertisements/') || r.url.endsWith('/view'));
    http.verify();
  });

  it('invites guests to create an account or sign in', async () => {
    await setup();
    expect(el.querySelector('h1')?.textContent).toContain('property in the Philippines');
    expect(el.textContent).toContain('Create an account');
    expect(el.textContent).toContain('Sign in');
  });

  it('offers signed-in members Post a property and My listings', async () => {
    await setup([], true);
    expect(el.querySelector('a[href="/sell"]')?.textContent).toContain('Post a property');
    expect(el.querySelector('a[href="/account/listings"]')?.textContent).toContain('My listings');
    expect(el.textContent).not.toContain('Create an account');
  });

  it('says so when nothing is published instead of showing samples', async () => {
    await setup();
    expect(el.textContent).toContain('No properties have been published yet.');
    expect(el.querySelector('app-property-card')).toBeNull();
  });

  it('shows at most eight of the newest properties', async () => {
    await setup(Array.from({ length: 10 }, (_, i) => card({ id: `l-${i}` })));
    expect(el.querySelectorAll('app-property-card').length).toBe(8);
    expect(el.querySelector('a[href="/properties/l-0"]')?.textContent).toContain('₱8,500,000');
  });

  it('shows promoted properties with a label, and no such section without them', async () => {
    await setup([card({ id: 'new' })], false, [card({ id: 'paid', isFeatured: true })]);
    const section = el.querySelector('[aria-labelledby="featured-title"]')!;
    expect(section.querySelector('a[href="/properties/paid"]')).not.toBeNull();
    expect(section.querySelector('.featured')?.textContent).toBe('Featured');
    expect(el.querySelector('[aria-labelledby="newest-title"] .featured')).toBeNull();
    TestBed.resetTestingModule();
    await setup([card()]);
    expect(el.querySelector('#featured-title')).toBeNull();
  });

  it('searches by type and place', async () => {
    await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const q = el.querySelector<HTMLInputElement>('#home-q')!;
    q.value = ' Cebu ';
    q.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(navigate).toHaveBeenCalledWith(['/search'], { queryParams: { listingType: 'ForSale', q: 'Cebu' } });
  });

  it('links the cities with the most properties first', async () => {
    await setup();
    const links = [...el.querySelectorAll('.places a')];
    expect(links.map((a) => a.textContent)).toEqual(['Makati Metro Manila · 4', 'Mandaue Cebu · 1']);
    expect(links[0].getAttribute('href')).toBe('/search?province=Metro%20Manila&city=Makati');
  });
});

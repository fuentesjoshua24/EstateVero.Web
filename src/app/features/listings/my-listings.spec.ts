import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { mySubscription } from '../../../testing/payment-fixtures';
import { API } from '../../../testing/test-users';
import { ListingSummary } from '../../core/listings/listings.models';
import { MyListings } from './my-listings';

describe('MyListings', () => {
  let fixture: ComponentFixture<MyListings>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const summary = (overrides: Partial<ListingSummary>): ListingSummary => ({
    id: 'l-1', status: 'Draft', title: 'House', categoryName: 'House & Lot', listingType: 'ForSale', price: 8500000,
    city: 'Quezon City', province: 'Metro Manila', coverImageUrl: null, updatedAt: '2026-12-06T01:00:00Z', submittedAt: null,
    rejectionReason: null, featuredUntil: null, ...overrides,
  });

  const setup = async (items: ListingSummary[], plan = mySubscription()) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyListings);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/account/listings?page=1`).flush({ items, page: 1, pageSize: 20, totalCount: items.length });
    http.expectOne(`${API}/account/subscription`).flush(plan);
    await settle();
  };
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => http.verify());

  it('invites members with no listings to post their first property', async () => {
    await setup([]);
    expect(el.textContent).toContain('You have not posted a property yet.');
    expect(el.querySelector('.empty a')?.getAttribute('href')).toBe('/sell');
  });

  it('shows how many places of the plan are used', async () => {
    await setup([summary({ status: 'Paused' })], mySubscription({ activeListings: 2, pausedListings: 1 }));
    expect(el.querySelector('.plan-usage')?.textContent).toContain('2 of 2 active listings on the Free plan, 1 paused');
    expect(el.querySelector('.plan-usage a')?.textContent).toBe('Get more places');
    expect(el.querySelector('.promotion')).toBeNull();
  });

  it('shows status, price, place, cover photo and rejection reason', async () => {
    await setup([
      summary({ id: 'a', status: 'Pending', coverImageUrl: '/api/media/listings/a/1.jpg' }),
      summary({ id: 'b', status: 'Rejected', listingType: 'ForRent', price: 25000, rejectionReason: 'Blurry photos.' }),
    ]);
    const rows = el.querySelectorAll('.listing-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute('href')).toBe('/account/listings/a');
    expect(rows[0].textContent).toContain('Pending review');
    expect(rows[0].textContent).toContain('₱8,500,000');
    expect(rows[0].textContent).toContain('Quezon City, Metro Manila');
    expect(rows[0].querySelector('img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/listings/a/1.jpg');
    expect(rows[1].textContent).toContain('Rejected: Blurry photos.');
    expect(rows[1].textContent).toContain('/mo');
  });

  it('offers promotion for published listings and shows a running one', async () => {
    await setup([
      summary({ id: 'a', status: 'Approved' }),
      summary({ id: 'b', status: 'Approved', featuredUntil: '2026-12-14T01:00:00Z' }),
      summary({ id: 'c', status: 'Archived', featuredUntil: '2026-12-14T01:00:00Z' }),
      summary({ id: 'd' }),
    ]);
    const rows = el.querySelectorAll('.listing-list > li');
    expect(rows[0].querySelector('a[href="/account/listings/a/promote"]')?.textContent).toBe('Promote');
    expect(rows[1].querySelector('.promotion')?.textContent).toContain('until Dec 14, 2026');
    expect(rows[1].querySelector('a[href="/account/listings/b/promote"]')?.textContent).toBe('Extend');
    expect(rows[2].querySelector('.promotion')?.textContent).toContain('Featured');
    expect(rows[2].querySelector('.promotion a')).toBeNull();
    expect(rows[3].querySelector('.promotion')).toBeNull();
  });

  it('filters by status', async () => {
    await setup([summary({})]);
    [...el.querySelectorAll<HTMLButtonElement>('.filter-tabs button')].find((b) => b.textContent === 'Published')!.click();
    http.expectOne(`${API}/account/listings?page=1&status=Approved`).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    await settle();
    expect(el.textContent).toContain('No listings with this status.');
  });
});

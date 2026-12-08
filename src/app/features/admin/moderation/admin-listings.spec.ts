import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API } from '../../../../testing/test-users';
import { licenseReview, queueRow } from '../../../../testing/moderation-fixtures';
import { AdminLicenses } from './admin-licenses';
import { AdminListings } from './admin-listings';

const page = <T>(items: T[]) => ({ items, page: 1, pageSize: 20, totalCount: items.length });

describe('AdminListings', () => {
  let fixture: ComponentFixture<AdminListings>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminListings);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('opens on the review queue and links each listing to its review', async () => {
    http.expectOne(`${API}/admin/listings?page=1&status=Pending`).flush(page([queueRow]));
    await settle();
    const row = el.querySelector<HTMLAnchorElement>('.row-link')!;
    expect(row.getAttribute('href')).toBe('/admin/listings/listing-1');
    expect(row.textContent).toContain('Maria Santos (maria@example.test)');
    expect(row.textContent).toContain('Waiting for review');
    expect(row.textContent).toContain('₱8,500,000');
  });

  it('filters by status and searches', async () => {
    http.expectOne(`${API}/admin/listings?page=1&status=Pending`).flush(page([]));
    await settle();
    expect(el.textContent).toContain('No listings are waiting for review.');

    [...el.querySelectorAll<HTMLButtonElement>('.filter-tabs button')].find((b) => b.textContent === 'Published')!.click();
    http.expectOne(`${API}/admin/listings?page=1&status=Approved`).flush(page([]));
    await settle();

    const search = el.querySelector<HTMLInputElement>('#listing-search')!;
    search.value = 'Quezon';
    search.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('form.search')!.dispatchEvent(new Event('submit'));
    http.expectOne(`${API}/admin/listings?page=1&status=Approved&q=Quezon`).flush(page([]));
    await settle();
    expect(el.textContent).toContain('No listings found.');
  });
});

describe('AdminLicenses', () => {
  it('opens on licenses waiting for review', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminLicenses);
    fixture.detectChanges();
    const l = licenseReview();
    http.expectOne(`${API}/admin/agent-licenses?page=1&status=Unverified`).flush(page([{
      id: l.id, userId: l.userId, legalName: l.legalName, displayName: l.displayName, email: l.email, role: l.role,
      licenseNumber: l.licenseNumber, expiresOn: l.expiresOn, expired: true, status: l.status, hasPrcId: false,
      pendingListings: 1, updatedAt: '2026-12-05T03:00:00Z',
    }]));
    await fixture.whenStable();
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.row-link')!;
    expect(row.getAttribute('href')).toBe('/admin/agent-licenses/license-1');
    expect(row.textContent).toContain('Licensed Broker · PRC 0012345');
    expect(row.textContent).toContain('Expired');
    expect(row.textContent).toContain('No PRC ID photo');
    expect(row.textContent).toContain('1 listing(s) pending review');
    http.verify();
  });
});

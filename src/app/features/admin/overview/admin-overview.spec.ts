import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { statistics } from '../../../../testing/statistics-fixtures';
import { administrator, API } from '../../../../testing/test-users';
import { AuthService } from '../../../core/auth/auth.service';
import { AdminOverview } from './admin-overview';

describe('AdminOverview', () => {
  let fixture: ComponentFixture<AdminOverview>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set(administrator);
    fixture = TestBed.createComponent(AdminOverview);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/admin/statistics?days=30`).flush(statistics());
  });

  afterEach(() => http.verify());

  it('shows who is signed in', () => {
    http.expectOne(`${API}/admin/moderation-summary`).flush({ pendingListings: 0, unverifiedLicenses: 0, openReports: 0 });
    expect(el.textContent).toContain('Ana Reyes');
    expect(el.textContent).toContain(administrator.email);
  });

  it('shows the real review queue counts with links', async () => {
    http.expectOne(`${API}/admin/moderation-summary`).flush({ pendingListings: 3, unverifiedLicenses: 1, openReports: 2 });
    await fixture.whenStable();
    fixture.detectChanges();
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.queue a')];
    expect(links.map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '3 listings pending review',
      '1 agent license to verify',
      '2 open reports',
    ]);
    expect(el.querySelector('.numbers')?.textContent).toContain('12 new members, 120 in total');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/admin/listings', '/admin/agent-licenses', '/admin/reports']);
  });

  it('links every admin page except the overview itself', () => {
    http.expectOne(`${API}/admin/moderation-summary`).flush({ pendingListings: 0, unverifiedLicenses: 0, openReports: 0 });
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.page-list a')].map((a) => a.textContent?.trim());
    expect(links).toEqual(['Listings', 'Agent verifications', 'Reports', 'Analytics', 'Promotions', 'Plans', 'Badges', 'Advertising', 'Payments', 'Categories', 'Users', 'Audit log', 'Settings']);
  });
});

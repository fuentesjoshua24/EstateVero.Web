import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { report } from '../../../../testing/inquiry-fixtures';
import { pageOf } from '../../../../testing/public-listing-fixtures';
import { API } from '../../../../testing/test-users';
import { AdminReports } from './admin-reports';

describe('AdminReports', () => {
  let fixture: ComponentFixture<AdminReports>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const setup = (query: Record<string, string> = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminReports);
    el = fixture.nativeElement;
    fixture.detectChanges();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('.report button')].find((b) => b.textContent?.trim() === text);
  const openUrl = `${API}/admin/reports?page=1&status=Open`;

  afterEach(() => http.verify());

  it('lists open reports and closes one with a note', async () => {
    setup();
    http.expectOne(openUrl).flush(pageOf([report()]));
    await settle();
    expect(el.querySelector('.report a')?.getAttribute('href')).toBe('/admin/listings/listing-1');
    expect(el.querySelector('.report')?.textContent).toContain('Open Scam or fraud');
    button('Close report…')!.click();
    fixture.detectChanges();
    const note = el.querySelector<HTMLTextAreaElement>('#note')!;
    note.value = ' Seller warned. ';
    note.dispatchEvent(new Event('input'));
    button('Action taken')!.click();
    const request = http.expectOne(`${API}/admin/reports/report-1/review`);
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9M=', outcome: 'ActionTaken', note: 'Seller warned.' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    http.expectOne(openUrl).flush(pageOf([]));
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Report closed.');
    expect(el.textContent).toContain('No open reports.');
  });

  it('keeps the conflict message after reloading', async () => {
    setup();
    http.expectOne(openUrl).flush(pageOf([report()]));
    await settle();
    button('Close report…')!.click();
    fixture.detectChanges();
    button('Dismiss')!.click();
    http.expectOne(`${API}/admin/reports/report-1/review`).flush({ title: 'This report was already reviewed.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    http.expectOne(openUrl).flush(pageOf([]));
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('already reviewed');
  });

  it('filters by listing and status, and leaves own reports to others', async () => {
    setup({ listingId: 'listing-1' });
    http.expectOne(`${openUrl}&listingId=listing-1`).flush(pageOf([report({ canReview: false })]));
    await settle();
    expect(button('Close report…')).toBeUndefined();
    expect(el.textContent).toContain('another administrator must review it');
    [...el.querySelectorAll<HTMLButtonElement>('.filter-tabs button')].find((b) => b.textContent === 'All')!.click();
    http.expectOne(`${API}/admin/reports?page=1&listingId=listing-1`)
      .flush(pageOf([report({ status: 'Dismissed', canReview: false, reviewedAt: '2026-12-07T03:00:00Z', reviewNote: 'Listing is fine.' })]));
    await settle();
    expect(el.querySelector('.report')?.textContent).toContain(': Listing is fine.');
  });
});

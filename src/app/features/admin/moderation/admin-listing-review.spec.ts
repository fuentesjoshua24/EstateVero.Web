import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { API } from '../../../../testing/test-users';
import { pendingReview } from '../../../../testing/moderation-fixtures';
import { AdminListing } from '../../../core/admin/moderation.models';
import { AdminListingReview } from './admin-listing-review';

describe('AdminListingReview', () => {
  let fixture: ComponentFixture<AdminListingReview>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = `${API}/admin/listings/listing-1`;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const setup = async (review: AdminListing) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'listing-1' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminListingReview);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(url).flush(review);
    await settle();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));
  const typeReason = (value: string) => {
    const reason = el.querySelector<HTMLTextAreaElement>('#reason')!;
    reason.value = value;
    reason.dispatchEvent(new Event('input'));
    reason.dispatchEvent(new Event('blur'));
  };
  const submitReason = () => el.querySelector<HTMLFormElement>('form.decision')!.dispatchEvent(new Event('submit'));

  afterEach(() => http.verify());

  it('shows the listing, photos, map pin and seller for review', async () => {
    await setup(pendingReview());
    expect(el.querySelector('h1')?.textContent).toContain('Two-storey house in Teachers Village');
    expect(el.querySelector('.gallery img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/listings/l/1.jpg');
    expect(el.querySelector('a[href^="https://www.google.com/maps"]')?.getAttribute('href')).toBe('https://www.google.com/maps?q=14.644,121.062');
    expect(el.textContent).toContain('Swimming pool');
    expect(el.textContent).toContain('Maria Clara Santos');
    expect(el.textContent).toContain('₱8,500,000');
  });

  it('approves with the reviewed version', async () => {
    await setup(pendingReview());
    button('Approve and publish')!.click();
    const request = http.expectOne(`${url}/approve`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9E=' });
    request.flush(pendingReview({
      listing: { ...pendingReview().listing, status: 'Approved' }, canApprove: false, canReject: false, approvedAt: '2026-12-06T01:00:00Z',
    }));
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Approved. The listing is published');
    expect(el.querySelector('.page-header .badge')?.textContent).toContain('Published');
  });

  it('needs a reason of at least 10 characters to reject', async () => {
    await setup(pendingReview());
    button('Reject…')!.click();
    fixture.detectChanges();
    typeReason('Bad');
    submitReason();
    fixture.detectChanges();
    http.expectNone(`${url}/reject`);
    expect(el.querySelector('.field-error')?.textContent).toContain('10 to 500 characters');

    typeReason('  The photos show a different property.  ');
    submitReason();
    const request = http.expectOne(`${url}/reject`);
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9E=', reason: 'The photos show a different property.' });
    request.flush(pendingReview({ listing: { ...pendingReview().listing, status: 'Rejected' }, canApprove: false, canReject: false }));
    await settle();
    expect(el.textContent).toContain('Rejected. The seller was notified');
    expect(el.querySelector('#reason')).toBeNull();
  });

  it('explains why approval is blocked', async () => {
    await setup(pendingReview({
      canApprove: false,
      approveProblem: 'The seller can no longer post: Your license has expired.',
      seller: { ...pendingReview().seller, missing: [{ code: 'agent-license-expired', message: 'Your license has expired.' }] },
    }));
    expect(el.querySelector('.decision [role="alert"]')?.textContent).toContain('can no longer post');
    expect(button('Approve and publish')!.disabled).toBe(true);
    expect(button('Reject…')).toBeTruthy();
  });

  it('reloads the listing when it changed since it was opened', async () => {
    await setup(pendingReview());
    button('Approve and publish')!.click();
    http.expectOne(`${url}/approve`).flush(
      { title: 'The seller changed this listing after you opened it. Reload and review it again.' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    http.expectOne(url).flush(pendingReview({ version: 'AAAAAAAAB+A=', listing: { ...pendingReview().listing, title: 'Changed title' } }));
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('changed this listing');
    expect(el.querySelector('h1')?.textContent).toContain('Changed title');
  });

  it('links to the open reports about the listing', async () => {
    await setup(pendingReview({ openReports: 2 }));
    expect(el.textContent).toContain('2 open reports about this listing.');
    expect(el.querySelector('a[href="/admin/reports?listingId=listing-1"]')).not.toBeNull();
  });

  it('removes a listing with a reason', async () => {
    await setup(pendingReview({ listing: { ...pendingReview().listing, status: 'Approved' }, canApprove: false, canReject: false }));
    expect(button('Approve and publish')).toBeUndefined();
    button('Remove listing…')!.click();
    fixture.detectChanges();
    typeReason('Duplicate of another listing.');
    submitReason();
    const request = http.expectOne(`${url}/remove`);
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9E=', reason: 'Duplicate of another listing.' });
    request.flush(pendingReview({ listing: { ...pendingReview().listing, status: 'Archived' }, canApprove: false, canReject: false, canRemove: false }));
    await settle();
    expect(el.textContent).toContain('Removed. The listing is archived');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { API } from '../../../../testing/test-users';
import { licenseReview } from '../../../../testing/moderation-fixtures';
import { AdminAgentLicense } from '../../../core/admin/moderation.models';
import { AdminLicenseReview } from './admin-license-review';

describe('AdminLicenseReview', () => {
  let fixture: ComponentFixture<AdminLicenseReview>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = `${API}/admin/agent-licenses/license-1`;
  const photo = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const setup = async (license: AdminAgentLicense) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'license-1' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminLicenseReview);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(url).flush(license);
    await settle();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));

  beforeEach(() => {
    // jsdom has no object URLs; the component only needs a string back.
    URL.createObjectURL = vi.fn(() => 'blob:prc-id');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('shows the license and loads the private PRC ID photo with the session', async () => {
    await setup(licenseReview());
    const request = http.expectOne(`${url}/prc-id`);
    expect(request.request.responseType).toBe('blob');
    request.flush(photo);
    await settle();
    expect(el.querySelector('h1')?.textContent).toContain('Jose Rizal Reyes');
    expect(el.textContent).toContain('0012345');
    expect(el.textContent).toContain('Reyes Realty');
    expect(el.querySelector<HTMLImageElement>('.prc-photo img')?.getAttribute('src')).toBe('blob:prc-id');
    expect(el.querySelector('a[href="/admin/listings/listing-1"]')?.textContent).toContain('Condo in Makati');

    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prc-id');
  });

  it('verifies with the reviewed version', async () => {
    await setup(licenseReview());
    http.expectOne(`${url}/prc-id`).flush(photo);
    await settle();
    button('Verify license')!.click();
    const request = http.expectOne(`${url}/verify`);
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9I=' });
    request.flush(licenseReview({ status: 'Verified', canVerify: false, reviewedAt: '2026-12-06T02:00:00Z' }));
    await settle();
    expect(el.textContent).toContain('License verified. The agent was notified.');
    expect(button('Verify license')).toBeUndefined();
    expect(button('Revoke verification…')).toBeTruthy();
  });

  it('rejects with a reason', async () => {
    await setup(licenseReview());
    http.expectOne(`${url}/prc-id`).flush(photo);
    await settle();
    button('Reject…')!.click();
    fixture.detectChanges();
    const reason = el.querySelector<HTMLTextAreaElement>('#license-reason')!;
    reason.value = 'Number does not match PRC records.';
    reason.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('form.decision')!.dispatchEvent(new Event('submit'));
    const request = http.expectOne(`${url}/reject`);
    expect(request.request.body).toEqual({ version: 'AAAAAAAAB9I=', reason: 'Number does not match PRC records.' });
    request.flush(licenseReview({ status: 'Rejected', canVerify: false, canReject: false, rejectionReason: 'Number does not match PRC records.' }));
    await settle();
    expect(el.textContent).toContain('License rejected. The agent was notified');
  });

  describe('agency', () => {
    const agency = { status: 'Unverified', rejectionReason: null, registrationUploadedAt: '2026-12-05T05:00:00Z', canVerify: true, verifyProblem: null, canReject: true } as const;
    const open = async () => {
      await setup(licenseReview({ status: 'Verified', canVerify: false, agency }));
      http.expectOne(`${url}/prc-id`).flush(photo);
      http.expectOne(`${url}/agency-registration`).flush(photo);
      await settle();
    };

    it('shows the private registration and verifies with the reviewed version', async () => {
      await open();
      expect(el.querySelector('app-agency-review img')?.getAttribute('src')).toBe('blob:prc-id');
      button('Verify agency')!.click();
      const request = http.expectOne(`${url}/agency/verify`);
      expect(request.request.body).toEqual({ version: 'AAAAAAAAB9I=' });
      request.flush(licenseReview({ status: 'Verified', canVerify: false, agency: { ...agency, status: 'Verified', canVerify: false } }));
      await settle();
      expect(el.textContent).toContain('Agency verified. The agent was notified.');
      expect(button('Revoke agency…')).toBeTruthy();
      http.expectNone(`${url}/agency-registration`); // the same document is not loaded again
    });

    it('needs a reason to reject and reloads after a conflict', async () => {
      await open();
      button('Reject agency…')!.click();
      fixture.detectChanges();
      const form = el.querySelector<HTMLFormElement>('app-agency-review form')!;
      form.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      expect(form.querySelector('.field-error')).not.toBeNull();
      const reason = el.querySelector<HTMLTextAreaElement>('#agency-reason')!;
      reason.value = 'The registration names another company.';
      reason.dispatchEvent(new Event('input'));
      form.dispatchEvent(new Event('submit'));
      const request = http.expectOne(`${url}/agency/reject`);
      expect(request.request.body).toEqual({ version: 'AAAAAAAAB9I=', reason: 'The registration names another company.' });
      request.flush({ title: 'The agent changed this meanwhile.' }, { status: 409, statusText: 'Conflict' });
      await settle();
      http.expectOne(url).flush(licenseReview({ agencyName: 'Reyes Homes', agency }));
      await settle();
      expect(el.querySelector('app-agency-review [role="alert"]')?.textContent).toContain('changed this meanwhile');
      expect(el.querySelector('#agency-title')?.textContent).toContain('Reyes Homes');
    });
  });

  it('explains why a license cannot be verified and skips a missing photo', async () => {
    await setup(licenseReview({ canVerify: false, verifyProblem: 'The agent has not uploaded a PRC ID photo yet.', prcIdUploadedAt: null }));
    http.expectNone(`${url}/prc-id`);
    expect(el.querySelector('.decision [role="alert"]')?.textContent).toContain('has not uploaded a PRC ID photo');
    expect(button('Verify license')!.disabled).toBe(true);
  });
});

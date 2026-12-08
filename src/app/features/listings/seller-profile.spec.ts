import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { API, member } from '../../../testing/test-users';
import { incompleteStatus, ownerStatus } from '../../../testing/listing-fixtures';
import { AuthService } from '../../core/auth/auth.service';
import { SellerStatus } from '../../core/listings/listings.models';
import { SellerProfilePage } from './seller-profile';

describe('SellerProfilePage', () => {
  let fixture: ComponentFixture<SellerProfilePage>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async (status: SellerStatus, postFlow: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { postFlow } } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set(member);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(SellerProfilePage);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/account/seller-profile`).flush(status);
    await settle();
  };
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const input = (selector: string) => el.querySelector<HTMLInputElement>(selector)!;
  const type = (selector: string, value: string) => {
    input(selector).value = value;
    input(selector).dispatchEvent(new Event('input'));
    input(selector).dispatchEvent(new Event('change'));
  };
  const check = (selector: string) => {
    input(selector).checked = true;
    input(selector).dispatchEvent(new Event('change'));
  };
  const submit = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('goes straight to a new listing when the member can already post', async () => {
    await setup(ownerStatus, true);
    expect(navigate).toHaveBeenCalledWith(['/account/listings/new'], { replaceUrl: true });
  });

  it('shows what is missing and prefills the name and mobile from the account', async () => {
    await setup(incompleteStatus, true);
    expect(el.querySelector('.missing')?.textContent).toContain('Complete your seller profile.');
    expect(input('#legal-name').value).toBe('Maria Santos');
    expect(input('#seller-mobile').value).toBe('+639171234567');
    expect(input('#seller-terms').checked).toBe(false);
  });

  it('saves an owner profile and continues to a new listing', async () => {
    await setup(incompleteStatus, true);
    type('#seller-city', 'Quezon City');
    type('#seller-province', 'Metro Manila');
    check('#seller-terms');
    check('#privacy');
    submit();

    const request = http.expectOne(`${API}/account/seller-profile`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({
      legalName: 'Maria Santos',
      profileType: 'Owner',
      city: 'Quezon City',
      province: 'Metro Manila',
      acceptSellerTerms: true,
      acceptPrivacy: true,
      agentRole: null,
      licenseNumber: null,
    });
    request.flush(ownerStatus);
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/account/listings/new'], { replaceUrl: true });
  });

  it('does not send the form without both consents', async () => {
    await setup(incompleteStatus, true);
    type('#seller-city', 'Pasig');
    type('#seller-province', 'Metro Manila');
    submit();
    await settle();
    http.expectNone(`${API}/account/seller-profile`);
    expect(el.textContent).toContain('You must accept the Seller Terms to post.');
  });

  it('asks agents for license details, then for the PRC ID photo', async () => {
    await setup(incompleteStatus, true);
    const agentRadio = el.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1];
    agentRadio.checked = true;
    agentRadio.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelector('#license-number')).not.toBeNull();

    // Salesperson: supervising broker fields appear and are required.
    const role = el.querySelector<HTMLSelectElement>('#agent-role')!;
    role.value = 'AccreditedSalesperson';
    role.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    type('#seller-city', 'Makati');
    type('#seller-province', 'Metro Manila');
    type('#license-number', '0012345');
    type('#license-expiry', '2028-01-31');
    check('#seller-terms');
    check('#privacy');
    submit();
    await settle();
    http.expectNone(`${API}/account/seller-profile`);
    expect(el.textContent).toContain("Enter your supervising broker's name.");

    type('#broker-name', 'Ana Broker');
    type('#broker-license', '0000111');
    submit();
    const request = http.expectOne(`${API}/account/seller-profile`);
    expect(request.request.body).toMatchObject({
      profileType: 'Agent',
      agentRole: 'AccreditedSalesperson',
      licenseNumber: '0012345',
      licenseExpiresOn: '2028-01-31',
      supervisingBrokerName: 'Ana Broker',
    });
    const needsId: SellerStatus = {
      ...ownerStatus,
      profile: { ...ownerStatus.profile!, profileType: 'Agent' },
      license: {
        role: 'AccreditedSalesperson', licenseNumber: '0012345', expiresOn: '2028-01-31', supervisingBrokerName: 'Ana Broker',
        supervisingBrokerLicenseNumber: '0000111', agencyName: null, status: 'Unverified', rejectionReason: null, agencyStatus: 'Unverified', agencyRejectionReason: null,
      },
      missing: [{ code: 'prc-id', message: 'Upload a photo of the front of your PRC ID.' }],
      canPost: false,
    };
    request.flush(needsId);
    await settle();
    expect(navigate).not.toHaveBeenCalled();
    expect(el.textContent).toContain('License not yet verified');
    expect(el.querySelector('.missing')?.textContent).toContain('Upload a photo of the front of your PRC ID.');

    const file = new File([new Uint8Array([1, 2, 3])], 'prc.png', { type: 'image/png' });
    const fileInput = input('#prc-id');
    Object.defineProperty(fileInput, 'files', { value: [file] });
    fileInput.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Upload PRC ID'))!.click();
    const upload = http.expectOne(`${API}/account/seller-profile/prc-id`);
    expect((upload.request.body as FormData).get('file')).toBe(file);
    upload.flush({ ...needsId, prcIdUploaded: true, missing: [], canPost: true });
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/account/listings/new'], { replaceUrl: true });
  });

  describe('agency of a broker', () => {
    const license = {
      role: 'LicensedBroker', licenseNumber: '0012345', expiresOn: '2028-01-31', supervisingBrokerName: null, supervisingBrokerLicenseNumber: null,
      agencyName: 'Reyes Realty', status: 'Verified', rejectionReason: null, agencyStatus: 'Rejected', agencyRejectionReason: 'The photo is not readable.',
    } as const;
    const broker: SellerStatus = { ...ownerStatus, profile: { ...ownerStatus.profile!, profileType: 'Agent' }, license, prcIdUploaded: true, agencyRegistrationUploaded: true };

    it('shows the reason and uploads another registration', async () => {
      await setup(broker, false);
      const panel = () => el.querySelector('app-agency-registration')!;
      expect(panel().textContent).toContain('Reason: The photo is not readable.');
      const file = new File([new Uint8Array([1])], 'dti.png', { type: 'image/png' });
      const picker = input('#agency-file');
      Object.defineProperty(picker, 'files', { value: [file] });
      picker.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      panel().querySelector<HTMLButtonElement>('button')!.click();
      const upload = http.expectOne(`${API}/account/seller-profile/agency-registration`);
      expect((upload.request.body as FormData).get('file')).toBe(file);
      upload.flush({ ...broker, license: { ...license, agencyStatus: 'Unverified', agencyRejectionReason: null } });
      await settle();
      expect(panel().querySelector('.badge')?.textContent).toBe('Waiting for review');
      expect(panel().querySelector('[role="status"]')?.textContent).toContain('Registration uploaded');
    });

    it('asks for the agency name first', async () => {
      await setup({ ...broker, agencyRegistrationUploaded: false, license: { ...license, agencyName: null, agencyStatus: 'Unverified', agencyRejectionReason: null } }, false);
      expect(el.querySelector('#agency-file')).toBeNull();
      expect(el.querySelector('app-agency-registration')?.textContent).toContain('Save the name of your agency above first.');
    });
  });

  it('on the account page, says when the profile is complete instead of redirecting', async () => {
    await setup(ownerStatus, false);
    expect(navigate).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Your seller profile is complete.');
    expect(input('#seller-terms').checked).toBe(true);
    expect(input('#display-name').value).toBe('Maria Santos');
  });
});

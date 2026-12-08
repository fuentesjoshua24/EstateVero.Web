import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API } from '../../../../testing/test-users';
import { AdminAdvertisement, AdSlot } from '../../../core/advertising/advertising.models';
import { AdminAdvertising } from './admin-advertising';

const slots: AdSlot[] = [
  { id: 'slot-1', name: 'Home page banner', placement: 'Homepage', price: 2000, durationDays: 30, sortOrder: 0, isActive: true, campaignCount: 1 },
  { id: 'slot-2', name: 'Old banner', placement: 'Search', price: 500, durationDays: 7, sortOrder: 1, isActive: false, campaignCount: 0 },
];
const ad = (overrides: Partial<AdminAdvertisement> = {}): AdminAdvertisement => ({
  id: 'ad-1', slotId: 'slot-1', slotName: 'Home page banner', placement: 'Homepage', price: 2000, durationDays: 30, advertiserName: 'Sample Bank',
  contactEmail: null, headline: 'Home loans', body: '', linkUrl: 'https://bank.example.test/', imageUrl: null, startsOn: '2026-12-07',
  startsAt: '2026-12-06T16:00:00Z', endsAt: '2027-01-05T16:00:00Z', state: 'Unpaid', isPaused: false, paidAt: null, paymentReference: null, views: 0, clicks: 0,
  ...overrides,
});

describe('AdminAdvertising', () => {
  let fixture: ComponentFixture<AdminAdvertising>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const slotsUrl = `${API}/admin/ad-slots`;
  const adsUrl = `${API}/admin/advertisements`;
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const flushLists = async (items: AdminAdvertisement[]) => {
    http.expectOne(slotsUrl).flush(slots);
    http.expectOne(`${adsUrl}?page=1`).flush({ items, page: 1, pageSize: 20, totalCount: items.length });
    await settle();
  };
  const flushHistory = () => http.expectOne(`${API}/admin/pricing-history?page=1`).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  const setup = async (items: AdminAdvertisement[] = [ad()]) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminAdvertising);
    el = fixture.nativeElement;
    fixture.detectChanges();
    flushHistory();
    await flushLists(items);
  };
  const click = (label: string) => {
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };
  const type = (selector: string, value: string, event = 'input') => {
    const control = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    control.value = value;
    control.dispatchEvent(new Event(event));
  };
  const submit = () => {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('adds a campaign without sending a price and offers only active slots', async () => {
    await setup([]);
    click('Add campaign');
    expect([...el.querySelectorAll<HTMLOptionElement>('#ad-slot option')].map((o) => o.value)).toEqual(['', 'slot-1']);
    type('#ad-slot', 'slot-1', 'change');
    type('#ad-advertiser', ' Sample Bank ');
    type('#ad-headline', 'Home loans');
    type('#ad-start', '2026-12-10');
    type('#ad-link', 'http://bank.example.test/');
    submit();
    expect(el.querySelector('.field-error')?.textContent).toContain('https://');
    type('#ad-link', 'https://bank.example.test/');
    submit();
    const request = http.expectOne(adsUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      slotId: 'slot-1', advertiserName: 'Sample Bank', contactEmail: null, headline: 'Home loans', body: '', linkUrl: 'https://bank.example.test/',
      startsOn: '2026-12-10', isPaused: false,
    });
    request.flush(ad());
    await settle();
    await flushLists([ad()]);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('shown once you record the payment');
    expect(el.querySelector('.campaigns')?.textContent).toContain('Not paid');
  });

  it('records a payment only with a reference', async () => {
    await setup();
    click('Record the payment of Home loans');
    submit();
    expect(el.querySelector('.field-error')).not.toBeNull();
    type('#ad-reference', ' OR-123 ');
    submit();
    const request = http.expectOne(`${adsUrl}/ad-1/payment`);
    expect(request.request.body).toEqual({ reference: 'OR-123' });
    const paid = ad({ state: 'Running', paidAt: '2026-12-07T01:00:00Z', paymentReference: 'OR-123' });
    request.flush(paid);
    await settle();
    await flushLists([paid]);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('"Home loans" is shown now.');
    expect(el.querySelector('[aria-label="Delete Home loans"]')).toBeNull();
  });

  it('locks the slot and first day of a paid campaign that has started', async () => {
    await setup([ad({ state: 'Running', paidAt: '2020-12-07T01:00:00Z', startsAt: '2020-12-06T16:00:00Z', startsOn: '2020-12-07' })]);
    click('Edit Home loans');
    expect(el.querySelector<HTMLSelectElement>('#ad-slot')!.disabled).toBe(true);
    expect(el.querySelector<HTMLInputElement>('#ad-start')!.disabled).toBe(true);
    el.querySelector<HTMLInputElement>('#ad-paused')!.click();
    submit();
    const request = http.expectOne(`${adsUrl}/ad-1`);
    expect(request.request.body).toMatchObject({ slotId: 'slot-1', startsOn: '2020-12-07', isPaused: true });
    request.flush({ title: 'Not allowed.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Not allowed.');
    expect(el.querySelector('#ad-slot')).not.toBeNull();
  });

  it('uploads an image, deletes an unpaid campaign and filters', async () => {
    await setup();
    const file = new File([new Uint8Array([1])], 'ad.png', { type: 'image/png' });
    const picker = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(picker, 'files', { value: [file] });
    picker.dispatchEvent(new Event('change'));
    const upload = http.expectOne(`${adsUrl}/ad-1/image`);
    expect((upload.request.body as FormData).get('file')).toBe(file);
    upload.flush(ad({ imageUrl: '/api/media/ads/1.png' }));
    await settle();
    await flushLists([ad({ imageUrl: '/api/media/ads/1.png' })]);
    expect(el.querySelector('.campaigns img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/ads/1.png');

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('Delete Home loans');
    http.expectOne(`${adsUrl}/ad-1`).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    await flushLists([]);
    expect(el.textContent).toContain('No campaigns yet.');

    type('#ad-state', 'Ended', 'change');
    http.expectOne(`${adsUrl}?page=1&state=Ended`).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    await settle();
    expect(el.textContent).toContain('No campaigns match.');
  });

  it('changes a slot price and deletes only unused slots', async () => {
    await setup();
    expect(el.querySelector('[aria-label="Delete slot Home page banner"]')).toBeNull();
    expect(el.querySelector('[aria-label="Delete slot Old banner"]')).not.toBeNull();
    click('Edit slot Home page banner');
    type('#slot-price', '10.005');
    submit();
    expect(el.querySelector('.field-error')).not.toBeNull();
    type('#slot-price', '2500');
    submit();
    const request = http.expectOne(`${slotsUrl}/slot-1`);
    expect(request.request.body).toEqual({ name: 'Home page banner', placement: 'Homepage', price: 2500, durationDays: 30, sortOrder: 0, isActive: true });
    request.flush({ ...slots[0], price: 2500 });
    await settle();
    http.expectOne(slotsUrl).flush(slots);
    flushHistory();
    await settle();
    expect(el.querySelector('app-ad-slots [role="status"]')?.textContent).toContain('Saved "Home page banner"');
  });
});

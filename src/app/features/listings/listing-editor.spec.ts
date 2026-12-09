import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { API } from '../../../testing/test-users';
import { amenities, categories, draft } from '../../../testing/listing-fixtures';
import { ListingDetail } from '../../core/listings/listings.models';
import { ListingEditor } from './listing-editor';

describe('ListingEditor', () => {
  let fixture: ComponentFixture<ListingEditor>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async (existing: ListingDetail | null) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(existing ? { id: existing.id } : {}) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ListingEditor);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/categories`).flush(categories);
    http.expectOne(`${API}/amenities`).flush(amenities);
    if (existing) http.expectOne(`${API}/account/listings/${existing.id}`).flush(existing);
    await settle();
  };
  // The editor awaits Promise.all before rendering, so give it two stable/detect passes.
  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const field = <T extends HTMLElement = HTMLInputElement>(selector: string) => el.querySelector<T>(selector)!;
  const type = (selector: string, value: string) => {
    const input = field(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const select = (selector: string, value: string) => {
    const s = field<HTMLSelectElement>(selector);
    s.value = value;
    s.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));
  const saveForm = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('creates a draft from the basics and opens it for photos', async () => {
    await setup(null);
expect(el.querySelector('h1')?.textContent).toContain('New listing');
    type('#title', 'Lot in Tagaytay');
    select('#category', 'cat-lot');
    (el.querySelectorAll<HTMLInputElement>('.amenity-grid input')[0]).click();
    saveForm();

    const request = http.expectOne(`${API}/account/listings`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      title: 'Lot in Tagaytay', categoryId: 'cat-lot', listingType: 'ForSale', description: null, price: null, amenityIds: ['am-pool'],
    });
    request.flush(draft({ id: 'new-1', categoryId: 'cat-lot' }));
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/account/listings', 'new-1'], { replaceUrl: true });
  });

  it('links to the plans when the plan has no free place, also for a paused listing', async () => {
    await setup(draft({ status: 'Paused', canEdit: false, canSubmit: false, canWithdraw: true, canResume: true }));
    expect(el.textContent).toContain('not published, because your plan ended');
    button('Resume')!.click();
    const url = `${API}/account/listings/${draft().id}/resume`;
    http.expectOne(url).flush({ title: 'Your plan allows 2 listings.', code: 'LISTING_LIMIT' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Your plan allows 2 listings. See the plans');
    expect(el.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('/account/subscription');

    button('Resume')!.click();
    http.expectOne(url).flush({ title: 'Changed at the same time.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(el.querySelector('[role="alert"] a')).toBeNull();

    button('Resume')!.click();
    http.expectOne(url).flush(draft({ status: 'Approved', canEdit: false, canWithdraw: true }));
    await settle();
    expect(el.textContent).toContain('This listing is published.');
  });

  it('keeps what was typed and shows why when there are too many unfinished listings', async () => {
    await setup(null);
    type('#title', 'One draft too many');
    select('#category', 'cat-house');
    saveForm();
    http.expectOne(`${API}/account/listings`).flush(
      { title: 'You have 20 unfinished listings. The limit is 20.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('You have 20 unfinished listings.');
    expect(field('#title').value).toBe('One draft too many');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends members without a seller profile to complete it', async () => {
    await setup(null);
    type('#title', 'House for sale');
    select('#category', 'cat-house');
    saveForm();
    http.expectOne(`${API}/account/listings`).flush(
      { title: 'Complete your seller profile before posting a property.', code: 'PROFILE_INCOMPLETE',
        missing: [{ code: 'seller-profile', message: 'Complete your seller profile.' }] },
      { status: 403, statusText: 'Forbidden' },
    );
    await settle();
    const alert = el.querySelector('.missing')!;
    expect(alert.textContent).toContain('Complete your seller profile.');
    expect(alert.querySelector('a')?.getAttribute('href')).toBe('/sell');
  });

  it('marks the specifications the category requires and shows rent terms only for rentals', async () => {
    await setup(draft());
    expect(field('label[for="bedrooms"]').textContent).toContain('*');
    expect(field('label[for="lot-area"]').textContent).toContain('*');
    expect(el.querySelector('#deposit')).toBeNull();
    expect(el.querySelector('#title-status')).not.toBeNull();

    const rent = el.querySelectorAll<HTMLInputElement>('input[type="radio"][value="ForRent"]')[0];
    rent.checked = true;
    rent.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelector('#deposit')).not.toBeNull();
    expect(el.querySelector('#title-status')).toBeNull();
    expect(field('label[for="price"]').textContent).toContain('Monthly rent');

    select('#category', 'cat-lot');
    expect(field('label[for="bedrooms"]').textContent).not.toContain('*');
  });

  it('lists what is still needed and uploads photos with their type', async () => {
    await setup(draft());
    expect(el.querySelector('.missing')?.textContent).toContain('Upload at least one photo.');
    expect(button('Submit for review')!.disabled).toBe(true);

    const file = new File([new Uint8Array([1])], 'front.jpg', { type: 'image/jpeg' });
    const upload = field('#upload');
    Object.defineProperty(upload, 'files', { value: [file] });
    upload.dispatchEvent(new Event('change'));
    const request = http.expectOne(`${API}/account/listings/listing-1/images`);
    const body = request.request.body as FormData;
    expect(body.get('file')).toBe(file);
    expect(body.get('kind')).toBe('Photo');
    request.flush(draft({
      images: [{ id: 'img-1', url: '/api/media/listings/l/1.jpg', kind: 'Photo', isCover: true, sortOrder: 0 }],
      submissionIssues: ['Add a description.'],
    }));
    await settle();
    expect(el.querySelector('.image-grid img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/listings/l/1.jpg');
    expect(el.querySelector('.image-grid')?.textContent).toContain('Cover');
  });

  it('submits a complete listing only with the ownership declaration', async () => {
    await setup(draft({ submissionIssues: [] }));
    expect(el.textContent).toContain('Everything required is filled in.');
    expect(button('Submit for review')!.disabled).toBe(true);

    const declare = field('#declare');
    declare.checked = true;
    declare.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    button('Submit for review')!.click();
    const request = http.expectOne(`${API}/account/listings/listing-1/submit`);
    expect(request.request.body).toEqual({ declareOwnership: true });
    request.flush(draft({ status: 'Pending', canEdit: false, canSubmit: false, canWithdraw: true, canDelete: false, submissionIssues: [] }));
    await settle();
    expect(el.textContent).toContain('Submitted. An administrator will review your listing');
    expect(field('#title').disabled).toBe(true);
    expect(button('Withdraw to edit')).toBeTruthy();
  });

  it('keeps pending listings read-only until withdrawn', async () => {
    const pending = draft({ status: 'Pending', canEdit: false, canSubmit: false, canWithdraw: true, canDelete: false });
    await setup(pending);
    expect(field('#title').disabled).toBe(true);
    expect(button('Save draft')).toBeUndefined();
    expect(el.querySelector('#upload')).toBeNull();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    button('Withdraw to edit')!.click();
    http.expectOne(`${API}/account/listings/listing-1/withdraw`).flush(draft({ canDelete: false }));
    await settle();
    expect(field('#title').disabled).toBe(false);
    expect(button('Save draft')).toBeTruthy();
  });

  it('shows the rejection reason on a rejected listing', async () => {
    await setup(draft({ status: 'Rejected', rejectionReason: 'Photos do not show the property.' }));
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Photos do not show the property.');
  });

  it('places the pin from the map and saves it', async () => {
    await setup(draft());
    fixture.componentInstance.placePin({ latitude: 14.6442, longitude: 121.0627 });
    await settle();
    expect(field('#lat').value).toBe('14.6442');
    expect(fixture.componentInstance.pin()).toEqual({ latitude: 14.6442, longitude: 121.0627 });
    saveForm();
    const request = http.expectOne(`${API}/account/listings/listing-1`);
    expect(request.request.body).toMatchObject({ latitude: 14.6442, longitude: 121.0627 });
    request.flush(draft({ latitude: 14.6442, longitude: 121.0627 }));
    await settle();
    type('#lng', '');
    expect(fixture.componentInstance.pin()).toBeNull();
  });
});

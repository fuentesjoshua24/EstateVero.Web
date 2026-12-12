import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { conversation } from '../../../testing/inquiry-fixtures';
import { property } from '../../../testing/public-listing-fixtures';
import { administrator, API, member } from '../../../testing/test-users';
import { ApiUser } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { PublicListing } from '../../core/listings/public-listings.models';
import { Property } from './property';

describe('Property', () => {
  let fixture: ComponentFixture<Property>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const setup = async (listing: PublicListing | null, user: ApiUser | null = null) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'listing-1' }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set(user);
    fixture = TestBed.createComponent(Property);
    el = fixture.nativeElement;
    fixture.detectChanges();
    const request = http.expectOne(`${API}/listings/listing-1`);
    if (listing) request.flush(listing);
    else request.flush({ title: 'This property is not available.' }, { status: 404, statusText: 'Not Found' });
    await settle();
  };
  const save = () => el.querySelector<HTMLButtonElement>('app-save-button button')!;

  afterEach(() => {
    // The advertisement and the view count have their own tests.
    http.match((r) => r.url.includes('/advertisements/') || r.url.endsWith('/view'));
    http.verify();
  });

  it('shows the property to a guest, with sign-in instead of the number', async () => {
    await setup(property());
    expect(TestBed.inject(Title).getTitle()).toBe('House in Teachers Village · EstateVero');
    expect(el.querySelector('.price')?.textContent).toContain('₱8,500,000');
    expect(el.querySelector('.place')?.textContent).toBe('12 Maginhawa Street, Teachers Village East, Quezon City, Metro Manila');
    expect(el.querySelector('a[href^="https://www.google.com/maps"]')?.getAttribute('href')).toBe('https://www.google.com/maps?q=14.6442,121.0627');
    expect(el.textContent).toContain('Listed by the owner');
    expect(el.querySelector('a[href^="tel:"]')).toBeNull();
    expect(el.querySelector('.seller a')?.getAttribute('href')).toBe('/login?returnUrl=%2Fproperties%2Flisting-1');
  });

  describe('photo carousel', () => {
    const photoAlt = () => el.querySelector('.photo img')?.getAttribute('alt');
    const carousel = () => el.querySelector<HTMLElement>('section.carousel')!;
    const pointer = (type: string, clientX: number) =>
      carousel().dispatchEvent(new MouseEvent(type, { bubbles: true, clientX }));

    it('shows one photo at a time instead of a row of thumbnails, and moves with the arrows', async () => {
      await setup(property());
      expect(el.querySelector('.thumbs')).toBeNull();
      expect(el.querySelectorAll('.photo img').length).toBe(1);

      el.querySelector<HTMLButtonElement>('.carousel [aria-label="Next photo"]')!.click();
      fixture.detectChanges();
      expect(el.querySelector('.photo img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/listings/l/2.jpg');
      expect(photoAlt()).toBe('Floor plan, 2 of 2');
      expect(el.querySelector('.photo-hint')?.textContent?.trim()).toBe('2 / 2');

      el.querySelector<HTMLButtonElement>('.carousel [aria-label="Next photo"]')!.click(); // wraps to the first
      fixture.detectChanges();
      expect(photoAlt()).toBe('Photo, 1 of 2');

      el.querySelector<HTMLButtonElement>('.carousel [aria-label="Previous photo"]')!.click(); // wraps to the last
      fixture.detectChanges();
      expect(photoAlt()).toBe('Floor plan, 2 of 2');
    });

    it('moves with the arrow keys and with a swipe, which does not open the viewer', async () => {
      await setup(property());
      carousel().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      fixture.detectChanges();
      expect(photoAlt()).toBe('Floor plan, 2 of 2');

      pointer('pointerdown', 100);
      pointer('pointerup', 200); // swipe right: previous
      el.querySelector<HTMLButtonElement>('button.photo')!.click(); // the click that ends a mouse swipe
      await settle();
      expect(photoAlt()).toBe('Photo, 1 of 2');
      expect(el.querySelector('app-photo-viewer')).toBeNull();
    });

    it('shows no arrows for a single photo', async () => {
      const single = property();
      await setup(property({ images: [single.images[0]] }));
      expect(el.querySelector('.carousel [aria-label="Next photo"]')).toBeNull();
      expect(el.querySelector('.photo-hint')?.textContent?.trim()).toBe('View larger');
    });
  });

  it('opens the photo in a larger viewer instead of another website, and keeps the photo chosen there', async () => {
    await setup(property());
    const photo = el.querySelector<HTMLButtonElement>('button.photo')!;
    expect(el.querySelector('a.photo')).toBeNull();
    expect(photo.getAttribute('aria-label')).toBe('View Photo, 1 of 2 larger');
    expect(photo.querySelector('.photo-hint')?.textContent?.trim()).toBe('1 / 2');

    photo.click();
    await settle();
    expect(el.querySelector('app-photo-viewer dialog')).not.toBeNull();
    expect(el.querySelector('.stage img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/listings/l/1.jpg');

    el.querySelector<HTMLButtonElement>('app-photo-viewer [aria-label="Next photo"]')!.click();
    await settle();
    expect(el.querySelector('.stage img')?.getAttribute('alt')).toBe('Floor plan, 2 of 2');

    el.querySelector<HTMLButtonElement>('[aria-label="Close photos"]')!.click();
    await settle();
    expect(el.querySelector('app-photo-viewer')).toBeNull();
    expect(el.querySelector('.photo img')?.getAttribute('alt')).toBe('Floor plan, 2 of 2');
    document.documentElement.style.overflow = '';
  });

  it('shows agents with their license status and the number to members', async () => {
    const agent = { displayName: 'Jose Reyes', profileType: 'Agent', agentRole: 'LicensedBroker', agencyName: 'Reyes Realty', licenseVerified: false, badge: null, mobileNumber: '+639181234567' } as const;
    await setup(property({ seller: agent, approximateLocation: true, streetAddress: null }));
    expect(el.querySelector('.seller')?.textContent).toContain('Licensed Broker · Reyes Realty');
    expect(el.querySelector('.seller .badge')?.textContent).toBe('PRC license not verified');
    expect(el.querySelector('a[href="tel:+639181234567"]')).not.toBeNull();
    expect(el.textContent).toContain('hides the exact address');
  });

  it('shows the badge of the seller', async () => {
    await setup(property({ seller: { ...property().seller, profileType: 'Agent', agentRole: 'LicensedBroker', licenseVerified: true, badge: 'VerifiedAgency' } }));
    expect(el.querySelector('.seller .badge-success')?.textContent).toContain('Verified agency');
  });

  it('counts a visit', async () => {
    await setup(property());
    const view = http.expectOne(`${API}/listings/listing-1/view`);
    expect(view.request.method).toBe('POST');
    expect(view.request.body).toBeNull();
  });

  it('does not count a visit of the owner', async () => {
    await setup(property({ isOwn: true }));
    http.expectNone(`${API}/listings/listing-1/view`);
  });

  it('gives the owner a link to manage the listing', async () => {
    await setup(property({ isOwn: true }));
    expect(el.querySelector('a[href="/account/listings/listing-1"]')?.textContent).toContain('Manage listing');
  });

  describe('contacting and reporting', () => {
    const buyer: ApiUser = { ...member, emailVerified: true };
    const contactable = (overrides: Partial<PublicListing> = {}) =>
      property({ seller: { ...property().seller, mobileNumber: '+639181234567' }, ...overrides });
    const fill = (selector: string, value: string, event = 'input') => {
      const field = el.querySelector<HTMLTextAreaElement | HTMLSelectElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(event));
    };
    const submit = (host: string) => el.querySelector<HTMLFormElement>(`${host} form`)!.dispatchEvent(new Event('submit'));
    const openReport = async () => {
      vi.spyOn(TestBed.inject(AuthService), 'ensureSession').mockResolvedValue(buyer);
      el.querySelector<HTMLButtonElement>('app-report-listing button')!.click();
      await settle();
    };

    it('sends an inquiry and then links to the conversation', async () => {
      await setup(contactable(), buyer);
      fill('#inquiry', '   ');
      submit('app-contact-seller');
      fixture.detectChanges();
      http.expectNone(`${API}/account/inquiries`);
      expect(el.querySelector('app-contact-seller [role="alert"]')?.textContent).toBe('Write a message.');

      fill('#inquiry', '  Can I visit on Saturday? ');
      submit('app-contact-seller');
      const request = http.expectOne(`${API}/account/inquiries`);
      expect(request.request.body).toEqual({ listingId: 'listing-1', message: 'Can I visit on Saturday?', sharePhone: false });
      request.flush(conversation({ id: 'inquiry-9' }));
      await settle();
      expect(el.querySelector('app-contact-seller [role="status"]')?.textContent).toContain('was sent');
      expect(el.querySelector('a[href="/account/inquiries/inquiry-9"]')).not.toBeNull();
      expect(el.querySelector('#inquiry')).toBeNull();
    });

    it('shows the API message when the inquiry is refused', async () => {
      await setup(contactable(), { ...buyer, phoneNumber: null });
      expect(el.querySelector('app-contact-seller [type="checkbox"]')).toBeNull();
      fill('#inquiry', 'Hello');
      submit('app-contact-seller');
      http.expectOne(`${API}/account/inquiries`).flush({ title: 'You reached the daily limit.' }, { status: 429, statusText: 'Too Many Requests' });
      await settle();
      expect(el.querySelector('app-contact-seller .alert')?.textContent).toContain('daily limit');
      expect(el.querySelector<HTMLTextAreaElement>('#inquiry')!.value).toBe('Hello');
    });

    it('asks unverified members to verify their email and links an existing conversation', async () => {
      await setup(contactable(), member);
      expect(el.querySelector('app-contact-seller')?.textContent).toContain('verify your email');
      expect(el.querySelector('#inquiry')).toBeNull();
      fixture.destroy();
      TestBed.resetTestingModule();
      await setup(contactable({ inquiryId: 'inquiry-1' }), buyer);
      expect(el.querySelector('a[href="/account/inquiries/inquiry-1"]')).not.toBeNull();
      expect(el.querySelector('#inquiry')).toBeNull();
    });

    it('reports a property, with details required for "something else"', async () => {
      await setup(contactable(), buyer);
      await openReport();
      fill('#report-reason', 'Other', 'change');
      fill('#report-details', 'Bad');
      submit('app-report-listing');
      fixture.detectChanges();
      http.expectNone(`${API}/account/reports`);
      expect(el.querySelector('app-report-listing [role="alert"]')?.textContent).toContain('at least 10 characters');

      fill('#report-reason', 'Fraud', 'change');
      fill('#report-details', '');
      submit('app-report-listing');
      const request = http.expectOne(`${API}/account/reports`);
      expect(request.request.body).toEqual({ listingId: 'listing-1', reason: 'Fraud', details: null });
      request.flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      expect(el.querySelector('app-report-listing')?.textContent).toContain('You reported this property');
    });

    it('hides reporting from the owner and administrators, and shows an open report', async () => {
      await setup(contactable({ hasOpenReport: true }), buyer);
      expect(el.querySelector('app-report-listing')?.textContent).toContain('You reported this property');
      for (const [listing, user] of [[property({ isOwn: true }), buyer], [contactable(), administrator]] as const) {
        fixture.destroy();
        TestBed.resetTestingModule();
        await setup(listing, user);
        expect(el.querySelector('app-report-listing')).toBeNull();
      }
    });

    it('sends a guest who reports to sign in', async () => {
      await setup(property());
      vi.spyOn(TestBed.inject(AuthService), 'ensureSession').mockResolvedValue(null);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      el.querySelector<HTMLButtonElement>('app-report-listing button')!.click();
      await settle();
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/properties/listing-1' } });
    });
  });

  it('explains a property that is not available', async () => {
    await setup(null);
    expect(el.querySelector('h1')?.textContent).toContain('not available');
    expect(el.querySelector('a.btn[href="/search"]')).not.toBeNull();
  });

  it('saves and removes for a member', async () => {
    await setup(property());
    vi.spyOn(TestBed.inject(AuthService), 'ensureSession').mockResolvedValue(member);
    save().click();
    await settle();
    const put = http.expectOne(`${API}/account/favorites/listing-1`);
    expect(put.request.method).toBe('PUT');
    put.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(save().getAttribute('aria-pressed')).toBe('true');
    save().click();
    await settle();
    const del = http.expectOne(`${API}/account/favorites/listing-1`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(save().getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('app-save-button [role="alert"]')?.textContent).toContain('Too many requests.');
  });

  it('sends a guest who saves to sign in', async () => {
    await setup(property());
    vi.spyOn(TestBed.inject(AuthService), 'ensureSession').mockResolvedValue(null);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    save().click();
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
    http.expectNone(`${API}/account/favorites/listing-1`);
  });
});

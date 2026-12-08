import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API } from '../../../testing/test-users';
import { AdBanner } from './ad-banner';

describe('AdBanner', () => {
  let fixture: ComponentFixture<AdBanner>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = `${API}/advertisements/Search`;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdBanner);
    fixture.componentRef.setInput('placement', 'Search');
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('labels the advertisement, marks the link as sponsored and counts the click', async () => {
    http.expectOne(url).flush({ id: 'ad-1', advertiserName: 'Sample Bank', headline: 'Home loans', body: '', linkUrl: 'https://bank.example.test/', imageUrl: '/api/media/ads/1.png' });
    await settle();
    expect(el.querySelector('.label')?.textContent).toBe('Advertisement');
    const link = el.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('https://bank.example.test/');
    expect(link.rel).toBe('sponsored noopener noreferrer');
    expect(el.querySelector('img')?.getAttribute('src')).toBe('http://localhost:5100/api/media/ads/1.png');
    link.addEventListener('click', (event) => event.preventDefault()); // jsdom cannot navigate
    link.click();
    http.expectOne(`${API}/advertisements/ad-1/click`).error(new ProgressEvent('error')); // never shown to the visitor
  });

  it('shows nothing when no advertisement is booked', async () => {
    http.expectOne(url).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(el.textContent).toBe('');
  });

  it('shows nothing when it cannot be loaded', async () => {
    http.expectOne(url).flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(el.textContent).toBe('');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { card, pageOf } from '../../../testing/public-listing-fixtures';
import { API } from '../../../testing/test-users';
import { Saved } from './saved';

describe('Saved', () => {
  let fixture: ComponentFixture<Saved>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = `${API}/account/favorites`;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Saved);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lists saved properties and removes one that is no longer available', async () => {
    const saved = { listingId: 'listing-1', savedAt: '2026-12-06T01:00:00Z', listing: card({ isSaved: true }) };
    http.expectOne(`${url}?page=1`).flush(pageOf([saved, { listingId: 'gone', savedAt: '2026-12-01T01:00:00Z', listing: null }]));
    await settle();
    expect(el.querySelector('app-property-card')?.textContent).toContain('House in Teachers Village');
    expect(el.textContent).toContain('This property is no longer available.');

    el.querySelector<HTMLButtonElement>('.empty button')!.click();
    const request = http.expectOne(`${url}/gone`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    http.expectOne(`${url}?page=1`).flush(pageOf([saved]));
    await settle();
    expect(el.textContent).not.toContain('no longer available');
  });

  it('points to the search when nothing is saved', async () => {
    http.expectOne(`${url}?page=1`).flush(pageOf([]));
    await settle();
    expect(el.querySelector('.empty a')?.getAttribute('href')).toBe('/search');
  });

  it('shows an error instead of an empty list when loading fails', async () => {
    http.expectOne(`${url}?page=1`).flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Unable to load your saved properties.');
    expect(el.textContent).not.toContain('not saved a property yet');
  });
});

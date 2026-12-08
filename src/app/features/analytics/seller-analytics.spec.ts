import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API } from '../../../testing/test-users';
import { LeadStages } from '../../core/inquiries/inquiries.models';
import { durationLabel, SellerAnalytics } from '../../core/listings/analytics.models';
import { SellerAnalyticsPage } from './seller-analytics';

const analytics = (overrides: Partial<SellerAnalytics> = {}): SellerAnalytics => ({
  days: 30,
  performance: {
    views: 12, saves: 3, inquiries: 2,
    daily: [{ date: '2026-12-06', views: 8, saves: 1, inquiries: 0 }, { date: '2026-12-07', views: 4, saves: 2, inquiries: 2 }],
    listings: [{ id: 'listing-1', title: 'House in Teachers Village', status: 'Approved', views: 12, saves: 3, inquiries: 2 }],
  },
  leads: { received: 2, answered: 1, medianMinutesToAnswer: 300, stages: [{ stage: LeadStages[0], count: 1 }, { stage: LeadStages[1], count: 2 }] },
  ...overrides,
});

describe('SellerAnalyticsPage', () => {
  let fixture: ComponentFixture<SellerAnalyticsPage>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = (days: number) => `${API}/account/analytics?days=${days}`;
  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SellerAnalyticsPage);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows charts, the same numbers as a table, each listing and the leads', async () => {
    http.expectOne(url(30)).flush(analytics());
    await settle();
    expect(el.querySelector('app-daily-chart [role="img"]')?.getAttribute('aria-label')).toBe('Views: 12 in 2 days, at most 8 in one day');
    expect([...el.querySelectorAll('tbody tr')].map((r) => r.textContent)).toEqual(['Dec 7, 2026422', 'Dec 6, 2026810']);
    expect(el.querySelector('.listings a')?.getAttribute('href')).toBe('/account/listings/listing-1');
    expect(el.querySelector('.tiles')?.textContent).toContain('5 hours');
    expect(el.querySelectorAll<HTMLElement>('.track span')[0].style.width).toBe('50%');
  });

  it('changes the period and ignores the answer for the one that was left', async () => {
    http.expectOne(url(30)).flush(analytics());
    await settle();
    const periods = el.querySelectorAll<HTMLButtonElement>('.periods button');
    periods[2].click();
    const late = http.expectOne(url(90));
    periods[0].click();
    http.expectOne(url(7)).flush(analytics({ days: 7, leads: { ...analytics().leads!, received: 777 } }));
    late.flush(analytics());
    await settle();
    expect(periods[0].getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.tiles')?.textContent).toContain('777');
  });

  it('links to the plans when the plan has no analytics', async () => {
    http.expectOne(url(30)).flush(analytics({ performance: null, leads: null }));
    await settle();
    expect(el.querySelector('.periods')).toBeNull();
    expect(el.querySelector('app-daily-chart')).toBeNull();
    expect(el.querySelector('.upgrade a')?.getAttribute('href')).toBe('/account/subscription');
  });

  it('shows an error', async () => {
    http.expectOne(url(30)).flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Too many requests.');
  });

  it('writes times in a readable unit', () => {
    http.expectOne(url(30));
    expect([null, 0, 1, 35, 60, 300, 2880].map(durationLabel)).toEqual(['—', 'under 1 minute', '1 minute', '35 minutes', '1 hour', '5 hours', '2 days']);
  });
});

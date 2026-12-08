import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { statistics } from '../../../../testing/statistics-fixtures';
import { API } from '../../../../testing/test-users';
import { AdminAnalytics } from './admin-analytics';

describe('AdminAnalytics', () => {
  let fixture: ComponentFixture<AdminAnalytics>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const url = (days: number) => `${API}/admin/statistics?days=${days}`;
  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const period = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('.periods button')].find((b) => b.textContent === text)!;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminAnalytics);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows totals, a chart per measure, the same numbers as a table, and breakdowns', async () => {
    http.expectOne(url(30)).flush(statistics());
    await settle();
    expect(el.querySelector('.tiles')?.textContent).toContain('9 public listings: 6 for sale, 3 for rent');
    const chart = el.querySelector('app-daily-chart')!;
    expect(chart.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('New members: 12 in 2 days, at most 8 in one day');
    expect([...chart.querySelectorAll<HTMLElement>('.bar')].map((b) => b.style.height)).toEqual(['100%', '50%']);
    chart.querySelectorAll('.day')[1].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(chart.querySelector('.value')?.textContent).toContain('4 on Mon, Dec 7');
    expect([...el.querySelectorAll('tbody tr')].map((r) => r.textContent)).toEqual(['Dec 7, 2026408', 'Dec 6, 2026850']);
    expect(el.querySelectorAll<HTMLElement>('.breakdowns .track span')[1].style.width).toBe('50%');
  });

  it('changes the period and ignores the answer for the one that was left', async () => {
    const late = http.expectOne(url(30));
    period('7 days').click();
    http.expectOne(url(7)).flush(statistics({ days: 7, members: 777 }));
    late.flush(statistics());
    await settle();
    expect(period('7 days').getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.tiles')?.textContent).toContain('777');
  });

  it('shows an error instead of old numbers', async () => {
    http.expectOne(url(30)).flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Too many requests.');
    expect(el.querySelector('.tiles')).toBeNull();
  });

  it('draws empty charts when nothing happened', async () => {
    const daily = [{ date: '2026-12-07', newMembers: 0, submittedListings: 0, inquiries: 0 }];
    http.expectOne(url(30)).flush(statistics({ daily, categories: [], cities: [] }));
    await settle();
    expect(el.querySelector<HTMLElement>('.bar')!.style.height).toBe('0%');
    expect(el.textContent).toContain('No public listings yet.');
  });
});

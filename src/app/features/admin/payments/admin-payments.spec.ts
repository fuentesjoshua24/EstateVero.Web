import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { adminPackages, adminPlans } from '../../../../testing/payment-fixtures';
import { API } from '../../../../testing/test-users';
import { AdminPayment } from '../../../core/payments/payments.models';
import { AdminBadges } from './admin-badges';
import { AdminPayments } from './admin-payments';
import { AdminPlans } from './admin-plans';
import { AdminPromotions } from './admin-promotions';

describe('Admin promotions and payments', () => {
  let fixture: ComponentFixture<unknown>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const packagesUrl = `${API}/admin/promotion-packages`;
  const historyUrl = `${API}/admin/pricing-history?page=1`;

  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const create = (component: Type<unknown>) => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(component);
    el = fixture.nativeElement;
    fixture.detectChanges();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text);
  const type = (selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit'));

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  describe('AdminPromotions', () => {
    const loadLists = async () => {
      http.expectOne(packagesUrl).flush(adminPackages);
      http.expectOne(historyUrl).flush({
        items: [{ id: 'c-1', createdAt: '2026-12-07T01:00:00Z', changedByEmail: 'admin@example.test', itemType: 'PromotionPackage', itemName: 'Featured', field: 'Price', oldValue: '149.00', newValue: '199.00' }],
        page: 1, pageSize: 20, totalCount: 1,
      });
      await settle();
    };
    beforeEach(async () => {
      create(AdminPromotions);
      await loadLists();
    });

    it('lists promotions with their history and offers delete only when nobody bought it', () => {
      const [packages, history] = el.querySelectorAll('tbody');
      expect(packages.textContent).toContain('₱99.50');
      expect(el.querySelector('[aria-label="Delete Featured"]')).toBeNull();
      expect(el.querySelector('[aria-label="Delete Old offer"]')).not.toBeNull();
      expect(history.textContent).toContain('149.00');
      expect(history.textContent).toContain('admin@example.test');
    });

    it('saves a new price and reloads the history', async () => {
      el.querySelector<HTMLButtonElement>('[aria-label="Edit Featured"]')!.click();
      fixture.detectChanges();
      type('#package-price', '249.50');
      submit();
      const request = http.expectOne(`${packagesUrl}/pkg-1`);
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toEqual({
        name: 'Featured', description: 'With a label.', price: 249.5, durationDays: 7, placement: 'Search', sortOrder: 0, isActive: true,
      });
      request.flush({ ...adminPackages[0], price: 249.5 });
      await settle();
      await loadLists();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Saved "Featured"');
      expect(el.querySelector('form')).toBeNull();
    });

    it('refuses invalid prices and days before calling the API', () => {
      button('Add promotion')!.click();
      fixture.detectChanges();
      type('#package-name', 'Weekend');
      for (const [price, days] of [['0', '3'], ['10.005', '3'], ['50', '0'], ['50', '1.5'], ['', '']]) {
        type('#package-price', price);
        type('#package-days', days);
        submit();
        fixture.detectChanges();
        expect(el.querySelector('.field-error')).not.toBeNull();
      }
      http.expectNone(packagesUrl);
    });

    it('deletes an unused promotion after confirmation', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      el.querySelector<HTMLButtonElement>('[aria-label="Delete Old offer"]')!.click();
      http.expectOne(`${packagesUrl}/pkg-9`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      await loadLists();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Deleted "Old offer".');
    });
  });

  describe('AdminPlans', () => {
    const plansUrl = `${API}/admin/subscription-plans`;
    const loadLists = async () => {
      http.expectOne(plansUrl).flush(adminPlans);
      http.expectOne(historyUrl).flush({
        items: [{ id: 'c-1', createdAt: '2026-12-07T01:00:00Z', changedByEmail: null, itemType: 'SubscriptionPlan', itemName: 'Starter', field: 'Listing limit', oldValue: '8', newValue: '10' }],
        page: 1, pageSize: 20, totalCount: 1,
      });
      await settle();
    };
    const edit = (name: string) => {
      el.querySelector<HTMLButtonElement>(`[aria-label="Edit ${name}"]`)!.click();
      fixture.detectChanges();
    };
    beforeEach(async () => {
      create(AdminPlans);
      await loadLists();
    });

    it('lists plans with limits and never offers to delete the free or a bought one', () => {
      const [plans, history] = el.querySelectorAll('tbody');
      expect(plans.rows[0].textContent).toContain('Free');
      expect(plans.rows[1].textContent).toContain('₱499');
      expect(plans.rows[2].textContent).toContain('2 × 7 days');
      expect([...el.querySelectorAll('.danger')].map((b) => b.getAttribute('aria-label'))).toEqual(['Delete Old plan']);
      expect(history.textContent).toContain('Listing limit');
    });

    it('saves a changed limit and price', async () => {
      edit('Starter');
      type('#plan-price', '549');
      type('#plan-limit', '12');
      type('#plan-credits', '1');
      submit();
      const request = http.expectOne(`${plansUrl}/plan-1`);
      expect(request.request.body).toEqual({
        name: 'Starter', description: 'Text', monthlyPrice: 549, listingLimit: 12, featuredCredits: 1, featuredCreditDays: 7, sortOrder: 1, isActive: true,
        inquiryLimit: null, leadTools: false, analytics: false, leadAnalytics: false,
      });
      request.flush({ ...adminPlans[1], monthlyPrice: 549 });
      await settle();
      await loadLists();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('New purchases and renewals');
    });

    it('changes only the name, limit and text of the free plan', async () => {
      edit('Free');
      expect(el.querySelector('#plan-price')).toBeNull();
      expect(el.querySelector('#plan-active')).toBeNull();
      type('#plan-limit', '3');
      submit();
      const request = http.expectOne(`${plansUrl}/plan-0`);
      expect(request.request.body).toMatchObject({ monthlyPrice: 0, listingLimit: 3, featuredCredits: 0, isActive: true });
      request.flush({ ...adminPlans[0], listingLimit: 3 });
      await settle();
      await loadLists();
      edit('Starter');
      expect(el.querySelector<HTMLInputElement>('#plan-price')!.disabled).toBe(false);
    });

    it('refuses invalid values before calling the API', () => {
      button('Add plan')!.click();
      fixture.detectChanges();
      type('#plan-name', 'Team');
      for (const [price, limit] of [['0', '5'], ['10.005', '5'], ['50', '0'], ['50', '1.5'], ['', '']]) {
        type('#plan-price', price);
        type('#plan-limit', limit);
        submit();
        fixture.detectChanges();
        expect(el.querySelector('.field-error')).not.toBeNull();
      }
      http.expectNone(plansUrl);
    });

    it('deletes an unused plan after confirmation', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      el.querySelector<HTMLButtonElement>('[aria-label="Delete Old plan"]')!.click();
      http.expectOne(`${plansUrl}/plan-9`).flush(null, { status: 204, statusText: 'No Content' });
      await settle();
      await loadLists();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Deleted "Old plan".');
    });
  });

  it('changes the price of a badge and reloads the history', async () => {
    const url = `${API}/admin/verification-services`;
    const service = { id: 'svc-1', kind: 'VerifiedAgent', name: 'Verified agent badge', description: 'Text', yearlyPrice: 499, isActive: true, purchaseCount: 2, shownCount: 1 };
    const load = async () => {
      http.expectOne(url).flush([service]);
      http.expectOne(historyUrl).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
      await settle();
    };
    create(AdminBadges);
    await load();
    expect(el.querySelector('tbody')?.textContent).toContain('₱499');
    expect(el.querySelector('.danger')).toBeNull();
    el.querySelector<HTMLButtonElement>('[aria-label="Edit Verified agent badge"]')!.click();
    fixture.detectChanges();
    type('#badge-price', '0');
    submit();
    fixture.detectChanges();
    expect(el.querySelector('.field-error')).not.toBeNull();
    type('#badge-price', '599');
    submit();
    const request = http.expectOne(`${url}/svc-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Verified agent badge', description: 'Text', yearlyPrice: 599, isActive: true });
    request.flush({ ...service, yearlyPrice: 599 });
    await settle();
    await load();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Saved "Verified agent badge"');
  });

  it('shows payments with the paid total, filters and searches', async () => {
    const row: AdminPayment = {
      id: 'pay-1', reference: 'EV-ABCDEFGH23', description: 'Featured promotion, 7 days', amount: 199, status: 'Paid', gateway: 'PayMongo',
      gatewayPaymentId: 'pay_x', method: 'paymaya', createdAt: '2026-12-07T01:00:00Z', paidAt: '2026-12-07T01:05:00Z', userId: 'u-1',
      userEmail: 'maria@example.test', listingId: 'listing-1', listingTitle: 'House in Teachers Village',
    };
    create(AdminPayments);
    http.expectOne(`${API}/admin/payments?page=1`).flush({ items: [row], page: 1, pageSize: 20, totalCount: 1, paidAmount: 12199 });
    await settle();
    expect(el.querySelector('.total')?.textContent).toContain('₱12,199');
    expect(el.querySelector('.payment')?.textContent).toContain('with Maya · PayMongo pay_x');
    expect(el.querySelector('a[href="/admin/listings/listing-1"]')).not.toBeNull();

    type('#payment-search', ' EV-ABCDEFGH23 ');
    button('Waiting')!.click();
    http.expectOne(`${API}/admin/payments?page=1&status=Pending&q=EV-ABCDEFGH23`).flush({ items: [], page: 1, pageSize: 20, totalCount: 0, paidAmount: 0 });
    await settle();
    expect(el.textContent).toContain('No payments found.');
  });
});

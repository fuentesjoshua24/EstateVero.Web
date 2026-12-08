import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { myBadges, mySubscription, offer, payment } from '../../../testing/payment-fixtures';
import { API } from '../../../testing/test-users';
import { MySubscription, Payment, PromotionOffer } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { BadgePage } from './badge';
import { MyPayments } from './my-payments';
import { PaymentPage } from './payment';
import { Promote } from './promote';
import { SubscriptionPage } from './subscription';

describe('Promotions and payments', () => {
  let fixture: ComponentFixture<unknown>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const create = (component: Type<unknown>, id: string) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(component);
    el = fixture.nativeElement;
    fixture.detectChanges();
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  describe('SubscriptionPage', () => {
    const url = `${API}/account/subscription`;
    const setup = async (value: MySubscription) => {
      create(SubscriptionPage, '');
      http.expectOne(url).flush(value);
      await settle();
    };
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit'));

    it('shows the limit, offers only paid plans and opens the checkout without sending a price', async () => {
      await setup(mySubscription());
      const open = vi.spyOn(TestBed.inject(PaymentsService), 'openCheckout').mockImplementation(() => undefined);
      expect(el.querySelector('.facts')?.textContent).toContain('1 of 2');
      const plans = el.querySelectorAll('.package');
      expect(plans).toHaveLength(2);
      expect(plans[0].textContent).not.toContain('credit');
      expect(plans[1].textContent).toContain('₱999');
      expect(plans[1].textContent).toContain('2 featured credits, 7 days each');
      expect(el.querySelector('.notes')?.textContent).toContain('2 active listings for free');

      submit();
      await settle();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Choose a plan first.');
      el.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
      submit();
      submit(); // double click
      const request = http.expectOne(url);
      expect(request.request.body).toEqual({ planId: 'plan-2', idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) });
      request.flush({ paymentId: 'pay-1', checkoutUrl: 'https://checkout.example.test/cs_1' });
      await settle();
      expect(open).toHaveBeenCalledWith('https://checkout.example.test/cs_1');
    });

    it('shows running and later months, paused listings and when a renewal starts', async () => {
      const month = { paymentId: 'pay-1', planName: 'Starter', price: 499, listingLimit: 10, featuredCredits: 2, creditsUsed: 1, featuredCreditDays: 7 };
      const value = mySubscription({
        planName: 'Starter', listingLimit: 10, pausedListings: 1,
        subscriptions: [
          { ...month, id: 's-1', startsAt: '2026-12-07T01:00:00Z', endsAt: '2027-01-07T01:00:00Z', isRunning: true },
          { ...month, id: 's-2', startsAt: '2027-01-07T01:00:00Z', endsAt: '2027-02-07T01:00:00Z', isRunning: false },
        ],
      });
      value.plans[1].startsAt = '2027-02-07T01:00:00Z';
      await setup(value);
      const rows = el.querySelectorAll('.months li');
      expect(rows[0].textContent).toContain('Dec 7, 2026 to Jan 7, 2027');
      expect(rows[0].textContent).toContain('1 of 2 featured credits used');
      expect(rows[0].textContent).toContain('Running');
      expect(rows[1].textContent).toContain('Starts later');
      expect(el.querySelector('.alert-warning')?.textContent).toContain('1 listing is paused');
      expect(el.querySelector('.package')?.textContent).toContain('Starts on Feb 7, 2027');
    });

    it('shows why nothing can be bought', async () => {
      await setup(mySubscription({ needsSellerProfile: true, problem: 'Complete your seller profile before you choose a paid plan.' }));
      expect(el.querySelector('.alert-warning a')?.getAttribute('href')).toBe('/sell');
      expect(button('Continue to payment')!.disabled).toBe(true);
    });
  });

  describe('BadgePage', () => {
    const url = `${API}/account/badges`;
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit'));

    it('offers only badges whose checks passed and opens the checkout without sending a price', async () => {
      create(BadgePage, '');
      http.expectOne(url).flush(myBadges());
      await settle();
      const open = vi.spyOn(TestBed.inject(PaymentsService), 'openCheckout').mockImplementation(() => undefined);
      const radios = el.querySelectorAll<HTMLInputElement>('input[type="radio"]');
      expect([...radios].map((r) => r.disabled)).toEqual([false, true]);
      expect(el.querySelectorAll('.package')[1].textContent).toContain('has not verified your agency yet');
      submit();
      await settle();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Choose a badge first.');
      radios[0].click();
      submit();
      submit(); // double click
      const request = http.expectOne(url);
      expect(request.request.body).toEqual({ serviceId: 'svc-1', idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) });
      request.flush({ paymentId: 'pay-1', checkoutUrl: 'https://checkout.example.test/cs_1' });
      await settle();
      expect(open).toHaveBeenCalledWith('https://checkout.example.test/cs_1');
    });

    it('asks for the same purchase after a lost answer and for a new one after a refusal', async () => {
      create(BadgePage, '');
      http.expectOne(url).flush(myBadges());
      await settle();
      el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
      const keys: string[] = [];
      for (const status of [0, 502, 502]) {
        submit();
        const request = http.expectOne(url);
        keys.push((request.request.body as { idempotencyKey: string }).idempotencyKey);
        if (status) request.flush({ title: 'Not available.' }, { status, statusText: 'Bad Gateway' });
        else request.error(new ProgressEvent('error'));
        await settle();
      }
      expect(keys[1]).toBe(keys[0]);
      expect(keys[2]).not.toBe(keys[1]);
    });

    it('says what buyers see and why a paid badge is hidden', async () => {
      create(BadgePage, '');
      http.expectOne(url).flush(myBadges({
        badges: [{
          id: 'b-1', paymentId: 'pay-1', kind: 'VerifiedAgent', name: 'Verified agent badge', price: 499, startsAt: '2026-12-07T01:00:00Z',
          endsAt: '2027-12-07T01:00:00Z', isRunning: true, hiddenReason: 'Your PRC license has expired.',
        }],
      }));
      await settle();
      expect(el.textContent).toContain('Buyers see no badge on your listings.');
      expect(el.querySelector('.months')?.textContent).toContain('Your PRC license has expired.');
      expect(el.querySelector('.months .badge')?.textContent).toBe('Hidden');
      expect(el.querySelector('a[href="/account/payments/pay-1"]')).not.toBeNull();
    });
  });

  describe('Promote', () => {
    const url = `${API}/account/listings/listing-1/promotion`;
    const setup = async (value: PromotionOffer) => {
      create(Promote, 'listing-1');
      http.expectOne(url).flush(value);
      await settle();
    };
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit'));

    it('sends the chosen package without a price and opens the checkout', async () => {
      await setup(offer());
      const open = vi.spyOn(TestBed.inject(PaymentsService), 'openCheckout').mockImplementation(() => undefined);
      expect(el.querySelectorAll('.package')[0].textContent).toContain('₱199');
      expect(el.querySelectorAll('.package')[1].textContent).toContain('30 days');
      el.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
      submit();
      submit(); // double click
      const request = http.expectOne(url);
      expect(request.request.body).toEqual({ packageId: 'pkg-3', idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) });
      request.flush({ paymentId: 'pay-1', checkoutUrl: 'https://checkout.example.test/cs_1' });
      await settle();
      expect(open).toHaveBeenCalledWith('https://checkout.example.test/cs_1');
    });

    it('uses a credit of the plan, also while nothing is for sale', async () => {
      const credits = { left: 2, days: 7, planName: 'Professional', expiresAt: '2027-01-07T01:00:00Z' };
      await setup(offer({ problem: 'Online payment is not available right now.', credits }));
      expect(el.querySelector('.credit')?.textContent).toContain('You have 2 featured credits left');
      button('Use 1 credit')!.click();
      button('Use 1 credit')!.click(); // double click
      const request = http.expectOne(`${url}/credit`);
      expect(request.request.body).toEqual({ creditsLeft: 2 });
      request.flush(offer({ featuredUntil: '2026-12-14T01:00:00Z', credits: { ...credits, left: 1 } }));
      await settle();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('1 credit was used');
      expect(el.querySelector('.credit')?.textContent).toContain('You have 1 featured credit left');
    });

    it('repeats the same purchase after a lost connection and starts a new one after a refusal', async () => {
      await setup(offer());
      const keys: string[] = [];
      const attempt = async (status: number) => {
        submit();
        const request = http.expectOne(url);
        keys.push((request.request.body as { idempotencyKey: string }).idempotencyKey);
        if (status) request.flush({ title: 'The payment page could not be opened.' }, { status, statusText: 'Error' });
        else request.error(new ProgressEvent('error'));
        await settle();
        expect(el.querySelector('[role="alert"]')).not.toBeNull();
      };
      await attempt(0);
      await attempt(503);
      await attempt(503);
      expect(keys[1]).toBe(keys[0]);
      expect(keys[2]).not.toBe(keys[1]);
    });

    it('says why nothing can be bought', async () => {
      await setup(offer({ problem: 'Only published listings can be promoted.' }));
      expect(el.textContent).toContain('Only published listings can be promoted.');
      expect(el.querySelector('form')).toBeNull();
    });

    it('shows a running promotion', async () => {
      await setup(offer({ featuredUntil: '2026-12-14T01:00:00Z', homepageUntil: '2026-12-10T01:00:00Z' }));
      expect(el.textContent).toContain('Featured until Dec 14, 2026, 9:00 AM, on the home page until Dec 10, 2026, 9:00 AM.');
    });
  });

  describe('PaymentPage', () => {
    const url = `${API}/account/payments/pay-1`;
    const setup = async (value: Payment) => {
      create(PaymentPage, 'pay-1');
      http.expectOne(url).flush(value);
      await settle();
    };

    it('checks a pending payment on return and confirms it', async () => {
      await setup(payment());
      expect(el.textContent).toContain('Checking your payment');
      http.expectOne(`${url}/refresh`).flush(payment({ status: 'Paid', method: 'gcash', paidAt: '2026-12-07T01:05:00Z', checkoutUrl: null }));
      await settle();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Payment received');
      expect(el.textContent).toContain('GCash');
      expect(el.textContent).toContain('not an official invoice');
      expect(button('Check again')).toBeUndefined();
    });

    it('never claims success while nothing is confirmed, and lets the member continue', async () => {
      await setup(payment());
      http.expectOne(`${url}/refresh`).flush(payment());
      await settle();
      expect(el.textContent).toContain('No payment has been confirmed yet');
      expect(el.textContent).not.toContain('Payment received');
      expect(el.querySelector('a.btn-primary')?.getAttribute('href')).toBe('https://checkout.example.test/cs_1');
      button('Check again')!.click();
      http.expectOne(`${url}/refresh`).flush({ title: 'The payment could not be checked right now.' }, { status: 503, statusText: 'Unavailable' });
      await settle();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('could not be checked');
    });

    it('offers a new try after an unpaid checkout was closed', async () => {
      await setup(payment({ status: 'Expired', checkoutUrl: null }));
      expect(el.textContent).toContain('You were not charged');
      expect(el.querySelector('a[href="/account/listings/listing-1/promote"]')?.textContent).toContain('Try again');
    });
  });

  it('lists the payments of the member', async () => {
    create(MyPayments, '');
    http.expectOne(`${API}/account/payments?page=1`).flush({ items: [payment({ status: 'Paid' })], page: 1, pageSize: 20, totalCount: 21 });
    await settle();
    expect(el.querySelector('a[href="/account/payments/pay-1"]')?.textContent).toContain('EV-ABCDEFGH23');
    expect(el.querySelector('.payment-side')?.textContent).toContain('₱199');
    button('Next')!.click();
    http.expectOne(`${API}/account/payments?page=2`).flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });
    await settle();
    expect(el.textContent).toContain('No payments yet');
  });

  it('shows a paid plan with its dates instead of a promotion', async () => {
    create(PaymentPage, 'pay-1');
    http.expectOne(`${API}/account/payments/pay-1`).flush(payment({
      status: 'Paid', description: 'Starter plan, 1 month', amount: 499, paidAt: '2026-12-07T01:05:00Z', checkoutUrl: null, listingId: null, listingTitle: null,
      packageName: null, durationDays: null, placement: null,
      plan: { name: 'Starter', listingLimit: 10, startsAt: '2026-12-07T01:05:00Z', endsAt: '2027-01-07T01:05:00Z' },
    }));
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Your plan is confirmed.');
    expect(el.querySelector('.facts')?.textContent).toContain('Jan 7, 2027');
    expect(el.querySelector('.actions a')?.getAttribute('href')).toBe('/account/subscription');
  });
});

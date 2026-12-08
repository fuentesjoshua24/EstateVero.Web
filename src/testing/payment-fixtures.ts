import { AdminPromotionPackage, AdminSubscriptionPlan, MyBadges, MySubscription, Payment, PlanFeatures, PromotionOffer, SubscriptionPlan } from '../app/core/payments/payments.models';

/** Shared fixtures for promotion and payment tests (not shown in the app). */
export function offer(overrides: Partial<PromotionOffer> = {}): PromotionOffer {
  return {
    listingId: 'listing-1', listingTitle: 'House in Teachers Village', problem: null, featuredUntil: null, homepageUntil: null,
    packages: [
      { id: 'pkg-1', name: 'Featured', description: 'With a label.', price: 199, durationDays: 7, placement: 'Search' },
      { id: 'pkg-3', name: 'Spotlight', description: '', price: 699, durationDays: 30, placement: 'Homepage' },
    ],
    credits: null,
    ...overrides,
  };
}

export function payment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'pay-1', reference: 'EV-ABCDEFGH23', description: 'Featured promotion, 7 days', amount: 199, status: 'Pending', method: null,
    createdAt: '2026-12-07T01:00:00Z', paidAt: null, checkoutUrl: 'https://checkout.example.test/cs_1', listingId: 'listing-1',
    listingTitle: 'House in Teachers Village', packageName: 'Featured', durationDays: 7, placement: 'Search', plan: null, badge: null, ...overrides,
  };
}

export const adminPackages: AdminPromotionPackage[] = [
  { id: 'pkg-1', name: 'Featured', description: 'With a label.', price: 199, durationDays: 7, placement: 'Search', sortOrder: 0, isActive: true, purchaseCount: 3 },
  { id: 'pkg-9', name: 'Old offer', description: '', price: 99.5, durationDays: 1, placement: 'Homepage', sortOrder: 4, isActive: false, purchaseCount: 0 },
];

const noFeatures: PlanFeatures = { inquiryLimit: null, leadTools: false, analytics: false, leadAnalytics: false };

const plan = (overrides: Partial<SubscriptionPlan>): SubscriptionPlan => ({
  id: 'plan-1', name: 'Starter', description: '', monthlyPrice: 499, listingLimit: 10, featuredCredits: 0, featuredCreditDays: 7, isFree: false,
  startsAt: null, features: noFeatures, ...overrides,
});

export function mySubscription(overrides: Partial<MySubscription> = {}): MySubscription {
  return {
    planName: 'Free', listingLimit: 2, activeListings: 1, pausedListings: 0, creditsLeft: 0, features: noFeatures, openInquiries: 0, lockedInquiries: 0, graceDays: 7, needsSellerProfile: false, problem: null, subscriptions: [],
    plans: [
      plan({ id: 'plan-0', name: 'Free', monthlyPrice: 0, listingLimit: 2, isFree: true }),
      plan({}),
      plan({ id: 'plan-2', name: 'Professional', description: 'For full-time agents.', monthlyPrice: 999, listingLimit: 30, featuredCredits: 2, features: { ...noFeatures, leadTools: true, analytics: true } }),
    ],
    ...overrides,
  };
}

export const adminPlans: AdminSubscriptionPlan[] = [
  { id: 'plan-0', name: 'Free', description: '', monthlyPrice: 0, listingLimit: 2, featuredCredits: 0, featuredCreditDays: 7, isFree: true, sortOrder: 0, isActive: true, purchaseCount: 0, subscriberCount: 0, ...noFeatures },
  { id: 'plan-1', name: 'Starter', description: 'Text', monthlyPrice: 499, listingLimit: 10, featuredCredits: 0, featuredCreditDays: 7, isFree: false, sortOrder: 1, isActive: true, purchaseCount: 4, subscriberCount: 3, ...noFeatures },
  { id: 'plan-9', name: 'Old plan', description: '', monthlyPrice: 99, listingLimit: 5, featuredCredits: 2, featuredCreditDays: 7, isFree: false, sortOrder: 5, isActive: false, purchaseCount: 0, subscriberCount: 0, ...noFeatures },
];

export function myBadges(overrides: Partial<MyBadges> = {}): MyBadges {
  return {
    shown: null, problem: null, badges: [],
    offers: [
      { id: 'svc-1', kind: 'VerifiedAgent', name: 'Verified agent badge', description: 'On all your listings.', yearlyPrice: 499, problem: null, startsAt: null },
      { id: 'svc-2', kind: 'VerifiedAgency', name: 'Verified agency account', description: '', yearlyPrice: 1499, problem: 'Our team has not verified your agency yet.', startsAt: null },
    ],
    ...overrides,
  };
}

import { BadgeKind } from '../listings/listings.models';

export type PromotionPlacement = 'Search' | 'Homepage';
export type PaymentStatus = 'Pending' | 'Paid' | 'Expired' | 'Failed';

export const PLACEMENT_LABELS: Record<PromotionPlacement, string> = {
  Search: 'Top of search results',
  Homepage: 'Home page and top of search results',
};
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  Pending: 'Waiting for payment',
  Paid: 'Paid',
  Expired: 'Not paid in time',
  Failed: 'Could not be started',
};
export const PAYMENT_STATUS_BADGES: Record<PaymentStatus, string> = {
  Pending: 'badge badge-warning',
  Paid: 'badge badge-success',
  Expired: 'badge',
  Failed: 'badge badge-danger',
};

const METHOD_LABELS: Record<string, string> = { gcash: 'GCash', paymaya: 'Maya', card: 'Card' };
/** The payment provider's name of a method, made readable. */
export const methodLabel = (method: string | null): string => (method ? (METHOD_LABELS[method] ?? method) : '—');

export const daysLabel = (days: number): string => (days === 1 ? '1 day' : `${days} days`);

export const creditsLabel = (credits: number): string => (credits === 1 ? '1 featured credit' : `${credits} featured credits`);

export interface PromotionPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  durationDays: number;
  placement: PromotionPlacement;
}

export interface PromotionOffer {
  listingId: string;
  listingTitle: string;
  /** Why nothing can be bought now. */
  problem: string | null;
  featuredUntil: string | null;
  homepageUntil: string | null;
  packages: PromotionPackage[];
  /** Promotions included in the member's plan, while the listing can be promoted and some are left. */
  credits: { left: number; days: number; planName: string; expiresAt: string } | null;
}

/** What a plan includes beside the number of listings. */
export interface PlanFeatures {
  /** New inquiries per month the seller can open; null = unlimited. */
  inquiryLimit: number | null;
  leadTools: boolean;
  analytics: boolean;
  leadAnalytics: boolean;
}

export const inquiriesLabel = (limit: number | null): string =>
  limit === null ? 'Unlimited inquiries' : limit === 1 ? '1 new inquiry per month' : `${limit} new inquiries per month`;

/** `showLimit`: an inquiry limit is worth mentioning only when some plan has one. */
export function featureLabels(f: PlanFeatures, showLimit: boolean): string[] {
  return [
    showLimit ? inquiriesLabel(f.inquiryLimit) : '',
    f.leadTools ? 'Lead tools: stages, notes and follow-up dates' : '',
    f.analytics ? 'Analytics: views, saves and inquiries per listing' : '',
    f.leadAnalytics ? 'Lead analytics: how fast you answer and where leads stand' : '',
  ].filter(Boolean);
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  listingLimit: number;
  featuredCredits: number;
  featuredCreditDays: number;
  isFree: boolean;
  /** When it would start if bought now; null = as soon as it is paid. */
  startsAt: string | null;
  features: PlanFeatures;
}

/** A bought month that runs now or starts later. */
export interface Subscription {
  id: string;
  paymentId: string;
  planName: string;
  price: number;
  listingLimit: number;
  featuredCredits: number;
  creditsUsed: number;
  featuredCreditDays: number;
  startsAt: string;
  endsAt: string;
  isRunning: boolean;
}

export interface MySubscription {
  planName: string;
  listingLimit: number;
  /** Waiting for review or published. */
  activeListings: number;
  pausedListings: number;
  creditsLeft: number;
  features: PlanFeatures;
  /** Inquiries of this month that the seller can open. */
  openInquiries: number;
  /** Inquiries above the limit, waiting for a bigger plan. */
  lockedInquiries: number;
  graceDays: number;
  needsSellerProfile: boolean;
  /** Why nothing can be bought now. */
  problem: string | null;
  subscriptions: Subscription[];
  plans: SubscriptionPlan[];
}

export interface BadgeOffer {
  id: string;
  kind: BadgeKind;
  name: string;
  description: string;
  yearlyPrice: number;
  /** The check that is still missing. */
  problem: string | null;
  /** When it would start if bought now; null = as soon as it is paid. */
  startsAt: string | null;
}

/** A bought year that runs now or starts later. */
export interface SellerBadge {
  id: string;
  paymentId: string;
  kind: BadgeKind;
  name: string;
  price: number;
  startsAt: string;
  endsAt: string;
  isRunning: boolean;
  /** Why buyers do not see a running badge. */
  hiddenReason: string | null;
}

export interface MyBadges {
  /** What buyers see now. */
  shown: BadgeKind | null;
  /** Why nothing can be bought now. */
  problem: string | null;
  badges: SellerBadge[];
  offers: BadgeOffer[];
}

export interface Checkout {
  paymentId: string;
  checkoutUrl: string;
}

export interface Payment {
  id: string;
  reference: string;
  description: string;
  amount: number;
  status: PaymentStatus;
  method: string | null;
  createdAt: string;
  paidAt: string | null;
  /** Only while the payment is pending. */
  checkoutUrl: string | null;
  listingId: string | null;
  listingTitle: string | null;
  packageName: string | null;
  durationDays: number | null;
  placement: PromotionPlacement | null;
  /** Set when a month of a plan was bought instead of a promotion. The dates follow once it is paid. */
  plan: { name: string; listingLimit: number; startsAt: string | null; endsAt: string | null } | null;
  /** Set when a year of a badge was bought. */
  badge: { name: string; startsAt: string | null; endsAt: string | null } | null;
}

export interface PagedItems<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

// ---- Administrators ----

export interface SavePromotionPackage {
  name: string;
  description: string;
  price: number;
  durationDays: number;
  placement: PromotionPlacement;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminPromotionPackage extends SavePromotionPackage {
  id: string;
  purchaseCount: number;
}

export type SaveSubscriptionPlan = Omit<SubscriptionPlan, 'id' | 'isFree' | 'startsAt' | 'features'> & PlanFeatures & { sortOrder: number; isActive: boolean };

export interface AdminSubscriptionPlan extends SaveSubscriptionPlan {
  id: string;
  isFree: boolean;
  purchaseCount: number;
  /** Members whose subscription to this plan runs now. */
  subscriberCount: number;
}

export interface SaveVerificationService {
  name: string;
  description: string;
  yearlyPrice: number;
  isActive: boolean;
}

export interface AdminVerificationService extends SaveVerificationService {
  id: string;
  kind: BadgeKind;
  purchaseCount: number;
  /** Sellers whose badge buyers see now. */
  shownCount: number;
}

export const PRICED_ITEM_LABELS: Record<string, string> = {
  PromotionPackage: 'Promotion', SubscriptionPlan: 'Plan', VerificationService: 'Badge', AdvertisementSlot: 'Advertising slot',
};

export interface PricingChange {
  id: string;
  createdAt: string;
  changedByEmail: string | null;
  itemType: string;
  itemName: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface AdminPayment {
  id: string;
  reference: string;
  description: string;
  amount: number;
  status: PaymentStatus;
  gateway: string;
  gatewayPaymentId: string | null;
  method: string | null;
  createdAt: string;
  paidAt: string | null;
  userId: string;
  userEmail: string;
  listingId: string | null;
  listingTitle: string | null;
}

export interface AdminPaymentPage extends PagedItems<AdminPayment> {
  /** Sum of the paid payments that match the filter, on every page. */
  paidAmount: number;
}

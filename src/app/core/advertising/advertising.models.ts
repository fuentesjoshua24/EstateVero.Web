export const AD_PLACEMENT_LABELS = { Homepage: 'Home page', Search: 'Search results', Property: 'Property pages' } as const;
export type AdPlacement = keyof typeof AD_PLACEMENT_LABELS;
export const AdPlacements = Object.keys(AD_PLACEMENT_LABELS) as AdPlacement[];

export const AD_STATE_LABELS = { Unpaid: 'Not paid', Scheduled: 'Starts later', Running: 'Running', Paused: 'Paused', Ended: 'Ended' } as const;
export type AdState = keyof typeof AD_STATE_LABELS;
export const AdStates = Object.keys(AD_STATE_LABELS) as AdState[];
export const AD_STATE_BADGES: Record<AdState, string> = {
  Unpaid: 'badge badge-warning', Scheduled: 'badge', Running: 'badge badge-success', Paused: 'badge badge-warning', Ended: 'badge',
};

/** What visitors see, always labelled "Advertisement". */
export interface PublicAdvertisement {
  id: string;
  advertiserName: string;
  headline: string;
  body: string;
  linkUrl: string;
  imageUrl: string | null;
}

// ---- Administrators ----

export interface SaveAdSlot {
  name: string;
  placement: AdPlacement;
  price: number;
  durationDays: number;
  sortOrder: number;
  isActive: boolean;
}

export interface AdSlot extends SaveAdSlot {
  id: string;
  campaignCount: number;
}

export interface SaveAdvertisement {
  slotId: string;
  advertiserName: string;
  contactEmail: string | null;
  headline: string;
  body: string;
  linkUrl: string;
  /** Philippine calendar day, yyyy-MM-dd. */
  startsOn: string;
  isPaused: boolean;
}

export interface AdminAdvertisement extends SaveAdvertisement {
  id: string;
  slotName: string;
  placement: AdPlacement;
  price: number;
  durationDays: number;
  imageUrl: string | null;
  startsAt: string;
  endsAt: string;
  state: AdState;
  paidAt: string | null;
  paymentReference: string | null;
  views: number;
  clicks: number;
}

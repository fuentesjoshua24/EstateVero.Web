import { environment } from '../../../environments/environment';

// ---- Seller verification (REQUIREMENTS §6.1) ----

export const SellerProfileTypes = ['Owner', 'Agent'] as const;
export type SellerProfileType = (typeof SellerProfileTypes)[number];

export const AgentRoles = ['LicensedBroker', 'AccreditedSalesperson'] as const;
export type AgentRole = (typeof AgentRoles)[number];

export type LicenseStatus = 'Unverified' | 'Verified' | 'Rejected';

export const AGENT_ROLE_LABELS: Record<AgentRole, string> = {
  LicensedBroker: 'Licensed Broker',
  AccreditedSalesperson: 'Accredited Salesperson',
};

export const PROFILE_TYPE_LABELS: Record<SellerProfileType, string> = {
  Owner: 'Individual / Owner',
  Agent: 'Agent / Broker',
};

/** Stable codes from the API's SellerRules. */
export const MissingCodes = {
  emailVerification: 'email-verification',
  sellerProfile: 'seller-profile',
  agentLicense: 'agent-license',
  agentLicenseExpired: 'agent-license-expired',
  agentLicenseRejected: 'agent-license-rejected',
  prcId: 'prc-id',
} as const;

export interface MissingItem {
  code: string;
  message: string;
}

export interface SellerProfile {
  legalName: string;
  displayName: string;
  mobileNumber: string;
  profileType: SellerProfileType;
  city: string;
  province: string;
  sellerTermsAcceptedAt: string;
  privacyConsentAt: string;
}

export interface AgentLicense {
  role: AgentRole;
  licenseNumber: string;
  expiresOn: string;
  supervisingBrokerName: string | null;
  supervisingBrokerLicenseNumber: string | null;
  agencyName: string | null;
  status: LicenseStatus;
  rejectionReason: string | null;
  /** The agency's own check, for the Verified agency badge. */
  agencyStatus: LicenseStatus;
  agencyRejectionReason: string | null;
}

/** A bought badge. The API returns it only while the checks behind it hold. */
export type BadgeKind = 'VerifiedAgent' | 'VerifiedAgency';
export const BADGE_LABELS: Record<BadgeKind, string> = { VerifiedAgent: 'Verified agent', VerifiedAgency: 'Verified agency' };

export interface SellerStatus {
  emailVerified: boolean;
  profile: SellerProfile | null;
  license: AgentLicense | null;
  prcIdUploaded: boolean;
  agencyRegistrationUploaded: boolean;
  missing: MissingItem[];
  canPost: boolean;
}

export interface SaveSellerProfileRequest {
  legalName: string;
  displayName: string;
  mobileNumber: string;
  profileType: SellerProfileType;
  city: string;
  province: string;
  acceptSellerTerms: boolean;
  acceptPrivacy: boolean;
  agentRole: AgentRole | null;
  licenseNumber: string | null;
  licenseExpiresOn: string | null;
  supervisingBrokerName: string | null;
  supervisingBrokerLicenseNumber: string | null;
  agencyName: string | null;
}

// ---- Reference data ----

export interface Category {
  id: string;
  name: string;
  slug: string;
  requiresBedrooms: boolean;
  requiresBathrooms: boolean;
  requiresFloorArea: boolean;
  requiresLotArea: boolean;
}

export interface Amenity {
  id: string;
  name: string;
}

// ---- Listings ----

export const ListingStatuses = ['Draft', 'Pending', 'Approved', 'Paused', 'Rejected', 'Archived'] as const;
export type ListingStatus = (typeof ListingStatuses)[number];

export const STATUS_LABELS: Record<ListingStatus, string> = {
  Draft: 'Draft',
  Pending: 'Pending review',
  Approved: 'Published',
  Paused: 'Paused',
  Rejected: 'Rejected',
  Archived: 'Archived',
};

export const STATUS_BADGES: Record<ListingStatus, string> = {
  Draft: 'badge',
  Pending: 'badge badge-warning',
  Approved: 'badge badge-success',
  Paused: 'badge badge-warning',
  Rejected: 'badge badge-danger',
  Archived: 'badge',
};

export type ListingType = 'ForSale' | 'ForRent';
export const LISTING_TYPE_LABELS: Record<ListingType, string> = { ForSale: 'For sale', ForRent: 'For rent' };

export const Furnishings = ['Unfurnished', 'SemiFurnished', 'FullyFurnished'] as const;
export type Furnishing = (typeof Furnishings)[number];
export const FURNISHING_LABELS: Record<Furnishing, string> = {
  Unfurnished: 'Unfurnished',
  SemiFurnished: 'Semi-furnished',
  FullyFurnished: 'Fully furnished',
};

export const TitleStatuses = ['CleanTitle', 'MotherTitle', 'RightsOnly', 'ContractToSell'] as const;
export type TitleStatus = (typeof TitleStatuses)[number];
export const TITLE_STATUS_LABELS: Record<TitleStatus, string> = {
  CleanTitle: 'Clean title',
  MotherTitle: 'Mother title',
  RightsOnly: 'Rights only',
  ContractToSell: 'Contract to Sell',
};

export type ListingImageKind = 'Photo' | 'FloorPlan';

export interface ListingImage {
  id: string;
  url: string;
  kind: ListingImageKind;
  isCover: boolean;
  sortOrder: number;
}

export interface ListingStatusChange {
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus;
  reason: string | null;
  createdAt: string;
}

/** Fields the seller edits (SaveListingRequest on the API). */
export interface ListingFields {
  title: string;
  description: string | null;
  categoryId: string;
  listingType: ListingType;
  price: number | null;
  priceNegotiable: boolean;
  securityDepositMonths: number | null;
  advancePaymentMonths: number | null;
  minimumLeaseMonths: number | null;
  associationDuesMonthly: number | null;
  streetAddress: string | null;
  barangay: string | null;
  city: string | null;
  province: string | null;
  subdivisionName: string | null;
  hideExactAddress: boolean;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floorAreaSqm: number | null;
  lotAreaSqm: number | null;
  parkingSpaces: number | null;
  floorLevel: string | null;
  furnishing: Furnishing | null;
  yearBuilt: number | null;
  availableFrom: string | null;
  titleStatus: TitleStatus | null;
  videoUrl: string | null;
  amenityIds: string[];
}

export interface ListingDetail extends ListingFields {
  id: string;
  status: ListingStatus;
  description: string;
  categoryName: string;
  images: ListingImage[];
  rejectionReason: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  submissionIssues: string[];
  history: ListingStatusChange[];
  canEdit: boolean;
  canSubmit: boolean;
  canWithdraw: boolean;
  canArchive: boolean;
  canRestore: boolean;
  canResume: boolean;
  canDelete: boolean;
  maxImages: number;
  maxImageMegabytes: number;
}

export interface ListingSummary {
  id: string;
  status: ListingStatus;
  title: string;
  categoryName: string;
  listingType: ListingType;
  price: number | null;
  city: string | null;
  province: string | null;
  coverImageUrl: string | null;
  updatedAt: string;
  submittedAt: string | null;
  rejectionReason: string | null;
  /** End of the paid promotion, while it runs. */
  featuredUntil: string | null;
}

export interface ListingPage {
  items: ListingSummary[];
  page: number;
  pageSize: number;
  totalCount: number;
}

/** The API returns media paths (/api/media/...); in development the API is on another origin. */
export function mediaUrl(path: string): string {
  return `${environment.apiUrl.replace(/\/$/, '')}${path}`;
}

/** ₱ with thousands separators, no centavos when whole. */
export function formatPeso(amount: number | null): string {
  if (amount === null) return '—';
  return '₱' + amount.toLocaleString('en-PH', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 });
}

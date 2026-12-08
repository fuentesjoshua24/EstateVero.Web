import { AccountStatus } from '../auth/auth.models';
import {
  AgentRole,
  LicenseStatus,
  ListingDetail,
  ListingStatus,
  ListingType,
  MissingItem,
  SellerProfileType,
} from '../listings/listings.models';

/** Mirrors the API's ModerationRules: a reason is 10 to 500 characters. */
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

export interface ModerationSummary {
  pendingListings: number;
  unverifiedLicenses: number;
  openReports: number;
  unverifiedAgencies: number;
}

// ---- Listings ----

export interface AdminListingSummary {
  id: string;
  status: ListingStatus;
  title: string;
  categoryName: string;
  listingType: ListingType;
  price: number | null;
  city: string | null;
  province: string | null;
  coverUrl: string | null;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  sellerProfileType: SellerProfileType | null;
  licenseStatus: LicenseStatus | null;
  submittedAt: string | null;
  updatedAt: string;
}

export interface AdminLicenseSummary {
  id: string;
  role: AgentRole;
  licenseNumber: string;
  expiresOn: string;
  expired: boolean;
  status: LicenseStatus;
  hasPrcId: boolean;
}

export interface AdminSeller {
  userId: string;
  email: string;
  accountName: string;
  accountStatus: AccountStatus;
  canSignIn: boolean;
  legalName: string | null;
  displayName: string | null;
  mobileNumber: string | null;
  profileType: SellerProfileType | null;
  city: string | null;
  province: string | null;
  license: AdminLicenseSummary | null;
  approvedListings: number;
  missing: MissingItem[];
}

export interface AdminListing {
  listing: ListingDetail;
  /** The version reviewed; decisions send it back so a changed listing is refused (409). */
  version: string;
  seller: AdminSeller;
  amenityNames: string[];
  canApprove: boolean;
  canReject: boolean;
  canRemove: boolean;
  approveProblem: string | null;
  approvedAt: string | null;
  openReports: number;
}

// ---- Agent licenses ----

export interface AdminAgentLicenseSummary {
  id: string;
  userId: string;
  legalName: string;
  displayName: string;
  email: string;
  role: AgentRole;
  licenseNumber: string;
  expiresOn: string;
  expired: boolean;
  status: LicenseStatus;
  hasPrcId: boolean;
  pendingListings: number;
  updatedAt: string;
}

export interface AdminSellerListing {
  id: string;
  title: string;
  status: ListingStatus;
  submittedAt: string | null;
}

export interface AdminAgentLicense {
  id: string;
  version: string;
  userId: string;
  email: string;
  legalName: string;
  displayName: string;
  mobileNumber: string;
  city: string;
  province: string;
  role: AgentRole;
  licenseNumber: string;
  expiresOn: string;
  expired: boolean;
  supervisingBrokerName: string | null;
  supervisingBrokerLicenseNumber: string | null;
  agencyName: string | null;
  status: LicenseStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  prcIdUploadedAt: string | null;
  canVerify: boolean;
  verifyProblem: string | null;
  canReject: boolean;
  listings: AdminSellerListing[];
  agency: AdminAgency;
}

/** The agency's own review, for the Verified agency badge. */
export interface AdminAgency {
  status: LicenseStatus;
  rejectionReason: string | null;
  registrationUploadedAt: string | null;
  canVerify: boolean;
  verifyProblem: string | null;
  canReject: boolean;
}

export const LICENSE_STATUS_LABELS: Record<LicenseStatus, string> = {
  Unverified: 'Waiting for review',
  Verified: 'Verified',
  Rejected: 'Rejected',
};

export const LICENSE_STATUS_BADGES: Record<LicenseStatus, string> = {
  Unverified: 'badge badge-warning',
  Verified: 'badge badge-success',
  Rejected: 'badge badge-danger',
};

// ---- Categories and amenities ----

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  requiresBedrooms: boolean;
  requiresBathrooms: boolean;
  requiresFloorArea: boolean;
  requiresLotArea: boolean;
  listingCount: number;
}

export interface SaveCategoryRequest {
  name: string;
  slug: string | null;
  sortOrder: number;
  isActive: boolean;
  requiresBedrooms: boolean;
  requiresBathrooms: boolean;
  requiresFloorArea: boolean;
  requiresLotArea: boolean;
}

export interface AdminAmenity {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  listingCount: number;
}

export interface SaveAmenityRequest {
  name: string;
  sortOrder: number;
  isActive: boolean;
}

import {
  AdminAgentLicense,
  AdminCategory,
  AdminListing,
  AdminListingSummary,
} from '../app/core/admin/moderation.models';
import { draft } from './listing-fixtures';

/** Shared fixtures for admin moderation tests (not shown in the app). */
export function pendingReview(overrides: Partial<AdminListing> = {}): AdminListing {
  return {
    listing: draft({
      status: 'Pending',
      title: 'Two-storey house in Teachers Village',
      description: 'Well-kept house near schools.',
      price: 8500000,
      city: 'Quezon City',
      province: 'Metro Manila',
      latitude: 14.644,
      longitude: 121.062,
      submittedAt: '2026-12-05T02:00:00Z',
      images: [{ id: 'img-1', url: '/api/media/listings/l/1.jpg', kind: 'Photo', isCover: true, sortOrder: 0 }],
      history: [{ fromStatus: 'Draft', toStatus: 'Pending', reason: null, createdAt: '2026-12-05T02:00:00Z' }],
      canEdit: false,
      canSubmit: false,
      submissionIssues: [],
    }),
    version: 'AAAAAAAAB9E=',
    seller: {
      userId: 'seller-1',
      email: 'maria@example.test',
      accountName: 'Maria Santos',
      accountStatus: 'Active',
      canSignIn: true,
      legalName: 'Maria Clara Santos',
      displayName: 'Maria Santos',
      mobileNumber: '+639171234567',
      profileType: 'Owner',
      city: 'Quezon City',
      province: 'Metro Manila',
      license: null,
      approvedListings: 2,
      missing: [],
    },
    amenityNames: ['Swimming pool'],
    canApprove: true,
    canReject: true,
    canRemove: true,
    approveProblem: null,
    approvedAt: null,
    openReports: 0,
    ...overrides,
  };
}

export const queueRow: AdminListingSummary = {
  id: 'listing-1',
  status: 'Pending',
  title: 'Two-storey house in Teachers Village',
  categoryName: 'House & Lot',
  listingType: 'ForSale',
  price: 8500000,
  city: 'Quezon City',
  province: 'Metro Manila',
  coverUrl: '/api/media/listings/l/1.jpg',
  sellerId: 'seller-1',
  sellerName: 'Maria Santos',
  sellerEmail: 'maria@example.test',
  sellerProfileType: 'Agent',
  licenseStatus: 'Unverified',
  submittedAt: '2026-12-05T02:00:00Z',
  updatedAt: '2026-12-05T02:00:00Z',
};

export function licenseReview(overrides: Partial<AdminAgentLicense> = {}): AdminAgentLicense {
  return {
    id: 'license-1',
    version: 'AAAAAAAAB9I=',
    userId: 'agent-1',
    email: 'jose@example.test',
    legalName: 'Jose Rizal Reyes',
    displayName: 'Jose Reyes',
    mobileNumber: '+639181234567',
    city: 'Makati',
    province: 'Metro Manila',
    role: 'LicensedBroker',
    licenseNumber: '0012345',
    expiresOn: '2028-12-06',
    expired: false,
    supervisingBrokerName: null,
    supervisingBrokerLicenseNumber: null,
    agencyName: 'Reyes Realty',
    status: 'Unverified',
    rejectionReason: null,
    reviewedAt: null,
    prcIdUploadedAt: '2026-12-05T03:00:00Z',
    canVerify: true,
    verifyProblem: null,
    canReject: true,
    listings: [{ id: 'listing-1', title: 'Condo in Makati', status: 'Pending', submittedAt: '2026-12-05T04:00:00Z' }],
    agency: {
      status: 'Unverified', rejectionReason: null, registrationUploadedAt: null, canVerify: false,
      verifyProblem: "The agent has not uploaded the agency's registration yet.", canReject: false,
    },
    ...overrides,
  };
}

export const adminCategories: AdminCategory[] = [
  {
    id: 'cat-house', name: 'House & Lot', slug: 'house-and-lot', sortOrder: 10, isActive: true,
    requiresBedrooms: true, requiresBathrooms: true, requiresFloorArea: true, requiresLotArea: true, listingCount: 4,
  },
  {
    id: 'cat-farm', name: 'Farm Lot', slug: 'farm-lot', sortOrder: 80, isActive: false,
    requiresBedrooms: false, requiresBathrooms: false, requiresFloorArea: false, requiresLotArea: true, listingCount: 0,
  },
];

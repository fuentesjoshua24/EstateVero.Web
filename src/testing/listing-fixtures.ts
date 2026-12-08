import { Amenity, Category, ListingDetail, SellerStatus } from '../app/core/listings/listings.models';

/** Shared fixtures for listing tests (not shown in the app). */
export const categories: Category[] = [
  { id: 'cat-house', name: 'House & Lot', slug: 'house-and-lot', requiresBedrooms: true, requiresBathrooms: true, requiresFloorArea: true, requiresLotArea: true },
  { id: 'cat-lot', name: 'Lot', slug: 'lot', requiresBedrooms: false, requiresBathrooms: false, requiresFloorArea: false, requiresLotArea: true },
];

export const amenities: Amenity[] = [
  { id: 'am-pool', name: 'Swimming pool' },
  { id: 'am-gym', name: 'Gym' },
];

export const incompleteStatus: SellerStatus = {
  emailVerified: true,
  profile: null,
  license: null,
  prcIdUploaded: false,
  agencyRegistrationUploaded: false,
  missing: [{ code: 'seller-profile', message: 'Complete your seller profile.' }],
  canPost: false,
};

export const ownerStatus: SellerStatus = {
  emailVerified: true,
  profile: {
    legalName: 'Maria Clara Santos',
    displayName: 'Maria Santos',
    mobileNumber: '+639171234567',
    profileType: 'Owner',
    city: 'Quezon City',
    province: 'Metro Manila',
    sellerTermsAcceptedAt: '2026-12-01T00:00:00Z',
    privacyConsentAt: '2026-12-01T00:00:00Z',
  },
  license: null,
  prcIdUploaded: false,
  agencyRegistrationUploaded: false,
  missing: [],
  canPost: true,
};

export function draft(overrides: Partial<ListingDetail> = {}): ListingDetail {
  return {
    id: 'listing-1',
    status: 'Draft',
    title: 'Two-storey house',
    description: '',
    categoryId: 'cat-house',
    categoryName: 'House & Lot',
    listingType: 'ForSale',
    price: null,
    priceNegotiable: false,
    securityDepositMonths: null,
    advancePaymentMonths: null,
    minimumLeaseMonths: null,
    associationDuesMonthly: null,
    streetAddress: null,
    barangay: null,
    city: null,
    province: null,
    subdivisionName: null,
    hideExactAddress: false,
    latitude: null,
    longitude: null,
    bedrooms: null,
    bathrooms: null,
    floorAreaSqm: null,
    lotAreaSqm: null,
    parkingSpaces: null,
    floorLevel: null,
    furnishing: null,
    yearBuilt: null,
    availableFrom: null,
    titleStatus: null,
    videoUrl: null,
    amenityIds: [],
    images: [],
    rejectionReason: null,
    submittedAt: null,
    createdAt: '2026-12-06T01:00:00Z',
    updatedAt: '2026-12-06T01:00:00Z',
    submissionIssues: ['Add a description.', 'Upload at least one photo.'],
    history: [{ fromStatus: null, toStatus: 'Draft', reason: null, createdAt: '2026-12-06T01:00:00Z' }],
    canEdit: true,
    canSubmit: true,
    canWithdraw: false,
    canArchive: true,
    canRestore: false,
    canResume: false,
    canDelete: true,
    maxImages: 20,
    maxImageMegabytes: 5,
    ...overrides,
  };
}

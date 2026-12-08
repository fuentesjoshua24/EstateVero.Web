import { vi } from 'vitest';
import { MapPin, PublicListing, PublicListingSummary } from '../app/core/listings/public-listings.models';

/** Shared fixtures for public listing tests (not shown in the app). */
export function card(overrides: Partial<PublicListingSummary> = {}): PublicListingSummary {
  return {
    id: 'listing-1', title: 'House in Teachers Village', categoryName: 'House & Lot', listingType: 'ForSale', price: 8500000, priceNegotiable: true,
    barangay: 'Teachers Village East', city: 'Quezon City', province: 'Metro Manila', bedrooms: 3, bathrooms: 2, floorAreaSqm: 140, lotAreaSqm: 1200,
    coverUrl: '/api/media/listings/l/1.jpg', publishedAt: '2026-12-06T01:00:00Z', isSaved: false, isFeatured: false, sellerBadge: null, ...overrides,
  };
}

export const pageOf = <T>(items: T[], page = 1, totalCount = items.length) => ({ items, page, pageSize: 24, totalCount });

export function property(overrides: Partial<PublicListing> = {}): PublicListing {
  return {
    id: 'listing-1', title: 'House in Teachers Village', description: 'Well-kept house near schools.', categoryName: 'House & Lot', categorySlug: 'house-and-lot',
    listingType: 'ForSale', price: 8500000, priceNegotiable: true, securityDepositMonths: null, advancePaymentMonths: null, minimumLeaseMonths: null,
    associationDuesMonthly: null, streetAddress: '12 Maginhawa Street', subdivisionName: null, barangay: 'Teachers Village East', city: 'Quezon City',
    province: 'Metro Manila', approximateLocation: false, latitude: 14.6442, longitude: 121.0627, bedrooms: 3, bathrooms: 2, floorAreaSqm: 140, lotAreaSqm: 120,
    parkingSpaces: null, floorLevel: null, furnishing: null, yearBuilt: null, availableFrom: null, titleStatus: 'CleanTitle', videoUrl: null,
    amenities: ['Swimming pool'],
    images: [
      { id: 'img-1', url: '/api/media/listings/l/1.jpg', kind: 'Photo', isCover: true, sortOrder: 0 },
      { id: 'img-2', url: '/api/media/listings/l/2.jpg', kind: 'FloorPlan', isCover: false, sortOrder: 1 },
    ],
    seller: { displayName: 'Maria Santos', profileType: 'Owner', agentRole: null, agencyName: null, licenseVerified: false, badge: null, mobileNumber: null },
    publishedAt: '2026-12-06T01:00:00Z', isSaved: false, isOwn: false, inquiryId: null, hasOpenReport: false, ...overrides,
  };
}

export function pin(overrides: Partial<MapPin> = {}): MapPin {
  return {
    id: 'listing-1', title: 'House in Teachers Village', listingType: 'ForSale', price: 8500000, city: 'Quezon City',
    coverUrl: '/api/media/listings/l/1.jpg', latitude: 14.6442, longitude: 121.0627, approximate: false, ...overrides,
  };
}

/** jsdom has no layout: give elements a size so the map has a visible area. Returns the undo. */
export function stubMapSize(): () => void {
  const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  return () => {
    width.mockRestore();
    height.mockRestore();
  };
}

import { ParamMap, Params } from '@angular/router';
import { AgentRole, BadgeKind, Furnishing, ListingImage, ListingType, SellerProfileType, TitleStatus } from './listings.models';

export interface PublicListingSummary {
  id: string;
  title: string;
  categoryName: string;
  listingType: ListingType;
  price: number | null;
  priceNegotiable: boolean;
  barangay: string | null;
  city: string | null;
  province: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floorAreaSqm: number | null;
  lotAreaSqm: number | null;
  coverUrl: string | null;
  publishedAt: string | null;
  isSaved: boolean;
  /** A paid promotion, always labelled. */
  isFeatured: boolean;
  sellerBadge: BadgeKind | null;
}

export interface PublicListingPage {
  items: PublicListingSummary[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PublicSeller {
  displayName: string;
  profileType: SellerProfileType;
  agentRole: AgentRole | null;
  agencyName: string | null;
  licenseVerified: boolean;
  badge: BadgeKind | null;
  /** Null for guests: the API returns it to signed-in members only. */
  mobileNumber: string | null;
}

export interface PublicListing {
  id: string;
  title: string;
  description: string;
  categoryName: string;
  categorySlug: string;
  listingType: ListingType;
  price: number | null;
  priceNegotiable: boolean;
  securityDepositMonths: number | null;
  advancePaymentMonths: number | null;
  minimumLeaseMonths: number | null;
  associationDuesMonthly: number | null;
  streetAddress: string | null;
  subdivisionName: string | null;
  barangay: string | null;
  city: string | null;
  province: string | null;
  approximateLocation: boolean;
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
  amenities: string[];
  images: ListingImage[];
  seller: PublicSeller;
  publishedAt: string | null;
  isSaved: boolean;
  isOwn: boolean;
  inquiryId: string | null;
  hasOpenReport: boolean;
}

export interface ListingLocation {
  province: string;
  city: string;
  count: number;
}

/** A pin on the search map. An approximate one marks an area, because the seller hides the address. */
export interface MapPin {
  id: string;
  title: string;
  listingType: ListingType;
  price: number | null;
  city: string | null;
  coverUrl: string | null;
  latitude: number;
  longitude: number;
  approximate: boolean;
}

export interface ListingMap {
  pins: MapPin[];
  totalCount: number;
}

export interface MapArea {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface Favorite {
  listingId: string;
  savedAt: string;
  /** Null once the property is no longer public. */
  listing: PublicListingSummary | null;
}

export interface FavoritePage {
  items: Favorite[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const SORT_LABELS = { Featured: 'Featured first', Newest: 'Newest', PriceLow: 'Price: low to high', PriceHigh: 'Price: high to low' } as const;
export type ListingSort = keyof typeof SORT_LABELS;
export const DEFAULT_SORT: ListingSort = 'Featured';
export const ListingSorts = Object.keys(SORT_LABELS) as ListingSort[];

/** Search filters in the page URL; the API uses the same names. Anything else in the URL is ignored. */
export const SEARCH_PARAMS = [
  'q', 'listingType', 'category', 'province', 'city', 'minPrice', 'maxPrice', 'bedrooms', 'bathrooms',
  'minFloorArea', 'minLotArea', 'furnishing', 'amenityIds', 'sort', 'page',
] as const;

export function searchParams(url: ParamMap): Params {
  const params: Params = {};
  for (const name of SEARCH_PARAMS) {
    const values = url.getAll(name).filter((v) => v.trim());
    if (values.length) params[name] = name === 'amenityIds' ? values : values[0];
  }
  return params;
}

/** "Teachers Village East, Quezon City, Metro Manila" without the missing parts. */
export function placeLabel(...parts: (string | null)[]): string {
  return parts.filter(Boolean).join(', ');
}

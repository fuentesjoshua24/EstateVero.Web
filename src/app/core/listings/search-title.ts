/** What a search page is about. Also used by the Cloudflare Worker (seo.ts), so no Angular imports here. */
export interface SearchTopic {
  listingType?: string | null;
  categoryName?: string | null;
  province?: string | null;
  city?: string | null;
}

/** "Condominium for rent in Makati, Metro Manila", or "Properties for sale and rent" without filters. */
export function searchTitle({ listingType, categoryName, province, city }: SearchTopic): string {
  const offer = listingType === 'ForSale' ? 'for sale' : listingType === 'ForRent' ? 'for rent' : 'for sale and rent';
  const place = [city, province].filter(Boolean).join(', ');
  return `${categoryName || 'Properties'} ${offer}${place ? ` in ${place}` : ''}`;
}

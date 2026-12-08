import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Params } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FavoritePage, ListingLocation, ListingMap, MapArea, PublicListing, PublicListingPage, PublicListingSummary } from './public-listings.models';

/** Public property search and details (no account needed), and the member's saved properties. */
@Injectable({ providedIn: 'root' })
export class PublicListingsService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  private readonly favoritesUrl = `${this.api}/account/favorites`;

  search(params: Params = {}): Promise<PublicListingPage> {
    return firstValueFrom(this.http.get<PublicListingPage>(`${this.api}/listings`, { params }));
  }

  /** Properties promoted to the home page, in random order. */
  featured(): Promise<PublicListingSummary[]> {
    return firstValueFrom(this.http.get<PublicListingSummary[]>(`${this.api}/listings/featured`));
  }

  get(id: string): Promise<PublicListing> {
    return firstValueFrom(this.http.get<PublicListing>(`${this.api}/listings/${encodeURIComponent(id)}`));
  }

  /** Counts this visit for the seller. Not worth an error when it fails. */
  countView(id: string): void {
    this.http.post<void>(`${this.api}/listings/${id}/view`, null).subscribe({ error: () => undefined });
  }

  map(params: Params, area: MapArea): Promise<ListingMap> {
    return firstValueFrom(this.http.get<ListingMap>(`${this.api}/listings/map`, { params: { ...params, ...area } }));
  }

  locations(): Promise<ListingLocation[]> {
    return firstValueFrom(this.http.get<ListingLocation[]>(`${this.api}/listings/locations`));
  }

  favorites(page: number): Promise<FavoritePage> {
    return firstValueFrom(this.http.get<FavoritePage>(this.favoritesUrl, { params: { page } }));
  }

  setSaved(id: string, saved: boolean): Promise<void> {
    const url = `${this.favoritesUrl}/${id}`;
    return firstValueFrom(saved ? this.http.put<void>(url, null) : this.http.delete<void>(url));
  }
}

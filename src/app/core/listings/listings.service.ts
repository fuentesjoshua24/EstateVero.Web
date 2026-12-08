import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SellerAnalytics } from './analytics.models';
import {
  Amenity,
  Category,
  ListingDetail,
  ListingFields,
  ListingImageKind,
  ListingPage,
  ListingStatus,
  MissingItem,
  SaveSellerProfileRequest,
  SellerStatus,
} from './listings.models';

/** The member's seller profile and own listings. The API checks ownership and the seller gate on every call. */
@Injectable({ providedIn: 'root' })
export class ListingsService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  private readonly mine = `${this.api}/account/listings`;

  categories(): Promise<Category[]> {
    return firstValueFrom(this.http.get<Category[]>(`${this.api}/categories`));
  }

  amenities(): Promise<Amenity[]> {
    return firstValueFrom(this.http.get<Amenity[]>(`${this.api}/amenities`));
  }

  sellerStatus(): Promise<SellerStatus> {
    return firstValueFrom(this.http.get<SellerStatus>(`${this.api}/account/seller-profile`));
  }

  saveSellerProfile(request: SaveSellerProfileRequest): Promise<SellerStatus> {
    return firstValueFrom(this.http.put<SellerStatus>(`${this.api}/account/seller-profile`, request));
  }

  uploadPrcId(file: File): Promise<SellerStatus> {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<SellerStatus>(`${this.api}/account/seller-profile/prc-id`, form));
  }

  uploadAgencyRegistration(file: File): Promise<SellerStatus> {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<SellerStatus>(`${this.api}/account/seller-profile/agency-registration`, form));
  }

  /** How the member's listings and inquiries do. Parts that are not in their plan are null. */
  analytics(days: number): Promise<SellerAnalytics> {
    return firstValueFrom(this.http.get<SellerAnalytics>(`${this.api}/account/analytics`, { params: { days } }));
  }

  list(page: number, status: ListingStatus | null = null): Promise<ListingPage> {
    let params = new HttpParams().set('page', page);
    if (status) params = params.set('status', status);
    return firstValueFrom(this.http.get<ListingPage>(this.mine, { params }));
  }

  get(id: string): Promise<ListingDetail> {
    return firstValueFrom(this.http.get<ListingDetail>(`${this.mine}/${id}`));
  }

  create(fields: ListingFields): Promise<ListingDetail> {
    return firstValueFrom(this.http.post<ListingDetail>(this.mine, fields));
  }

  update(id: string, fields: ListingFields): Promise<ListingDetail> {
    return firstValueFrom(this.http.put<ListingDetail>(`${this.mine}/${id}`, fields));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.mine}/${id}`));
  }

  uploadImage(id: string, file: File, kind: ListingImageKind): Promise<ListingDetail> {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    return firstValueFrom(this.http.post<ListingDetail>(`${this.mine}/${id}/images`, form));
  }

  setCover(id: string, imageId: string): Promise<ListingDetail> {
    return firstValueFrom(this.http.put<ListingDetail>(`${this.mine}/${id}/images/${imageId}/cover`, null));
  }

  reorderImages(id: string, imageIds: string[]): Promise<ListingDetail> {
    return firstValueFrom(this.http.put<ListingDetail>(`${this.mine}/${id}/images/order`, { imageIds }));
  }

  deleteImage(id: string, imageId: string): Promise<ListingDetail> {
    return firstValueFrom(this.http.delete<ListingDetail>(`${this.mine}/${id}/images/${imageId}`));
  }

  submit(id: string, declareOwnership: boolean): Promise<ListingDetail> {
    return firstValueFrom(this.http.post<ListingDetail>(`${this.mine}/${id}/submit`, { declareOwnership }));
  }

  transition(id: string, action: 'withdraw' | 'archive' | 'restore' | 'resume'): Promise<ListingDetail> {
    return firstValueFrom(this.http.post<ListingDetail>(`${this.mine}/${id}/${action}`, null));
  }
}

/** True for the 409 that says that the seller's plan has no free place for another active listing. */
export function listingLimitReached(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 409 && (error.error as { code?: string } | null)?.code === 'LISTING_LIMIT';
}

/** The missing items of a 403 PROFILE_INCOMPLETE response, or null for any other error. */
export function profileIncomplete(error: unknown): MissingItem[] | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 403) return null;
  const body = error.error as { code?: string; missing?: MissingItem[] } | null;
  return body?.code === 'PROFILE_INCOMPLETE' ? (body.missing ?? []) : null;
}

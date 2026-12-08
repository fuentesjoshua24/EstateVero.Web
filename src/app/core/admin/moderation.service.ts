import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../auth/auth.models';
import { LicenseStatus, ListingStatus } from '../listings/listings.models';
import {
  AdminAgentLicense,
  AdminAgentLicenseSummary,
  AdminAmenity,
  AdminCategory,
  AdminListing,
  AdminListingSummary,
  ModerationSummary,
  SaveAmenityRequest,
  SaveCategoryRequest,
} from './moderation.models';

/**
 * Listing moderation, agent license review, and categories/amenities (admin only). The API decides what is
 * allowed; decisions send back the reviewed `version` so a listing or license changed since is refused with 409.
 */
@Injectable({ providedIn: 'root' })
export class ModerationService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api/admin`;

  summary(): Promise<ModerationSummary> {
    return firstValueFrom(this.http.get<ModerationSummary>(`${this.api}/moderation-summary`));
  }

  // ---- Listings ----

  listings(page: number, status: ListingStatus | null, q = ''): Promise<PagedResult<AdminListingSummary>> {
    return firstValueFrom(this.http.get<PagedResult<AdminListingSummary>>(`${this.api}/listings`, { params: query(page, status, q) }));
  }

  listing(id: string): Promise<AdminListing> {
    return firstValueFrom(this.http.get<AdminListing>(`${this.api}/listings/${id}`));
  }

  approve(id: string, version: string): Promise<AdminListing> {
    return firstValueFrom(this.http.post<AdminListing>(`${this.api}/listings/${id}/approve`, { version }));
  }

  /** `reject` returns it to the seller for changes; `remove` archives an inappropriate listing. */
  decide(id: string, action: 'reject' | 'remove', version: string, reason: string): Promise<AdminListing> {
    return firstValueFrom(this.http.post<AdminListing>(`${this.api}/listings/${id}/${action}`, { version, reason }));
  }

  // ---- Agent licenses ----

  licenses(page: number, status: LicenseStatus | null, q = '', agencyWaiting = false): Promise<PagedResult<AdminAgentLicenseSummary>> {
    const params = query(page, status, q);
    return firstValueFrom(
      this.http.get<PagedResult<AdminAgentLicenseSummary>>(`${this.api}/agent-licenses`, { params: agencyWaiting ? params.set('agencyWaiting', true) : params }),
    );
  }

  license(id: string): Promise<AdminAgentLicense> {
    return firstValueFrom(this.http.get<AdminAgentLicense>(`${this.api}/agent-licenses/${id}`));
  }

  /** The private PRC ID photo, fetched with the session cookie (never a public URL). */
  prcId(id: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`${this.api}/agent-licenses/${id}/prc-id`, { responseType: 'blob' }));
  }

  verifyLicense(id: string, version: string): Promise<AdminAgentLicense> {
    return firstValueFrom(this.http.post<AdminAgentLicense>(`${this.api}/agent-licenses/${id}/verify`, { version }));
  }

  rejectLicense(id: string, version: string, reason: string): Promise<AdminAgentLicense> {
    return firstValueFrom(this.http.post<AdminAgentLicense>(`${this.api}/agent-licenses/${id}/reject`, { version, reason }));
  }

  /** The agency's private registration document, handled like the PRC ID. */
  agencyRegistration(id: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`${this.api}/agent-licenses/${id}/agency-registration`, { responseType: 'blob' }));
  }

  verifyAgency(id: string, version: string): Promise<AdminAgentLicense> {
    return firstValueFrom(this.http.post<AdminAgentLicense>(`${this.api}/agent-licenses/${id}/agency/verify`, { version }));
  }

  rejectAgency(id: string, version: string, reason: string): Promise<AdminAgentLicense> {
    return firstValueFrom(this.http.post<AdminAgentLicense>(`${this.api}/agent-licenses/${id}/agency/reject`, { version, reason }));
  }

  // ---- Categories and amenities ----

  categories(): Promise<AdminCategory[]> {
    return firstValueFrom(this.http.get<AdminCategory[]>(`${this.api}/categories`));
  }

  saveCategory(id: string | null, request: SaveCategoryRequest): Promise<AdminCategory> {
    return firstValueFrom(
      id
        ? this.http.put<AdminCategory>(`${this.api}/categories/${id}`, request)
        : this.http.post<AdminCategory>(`${this.api}/categories`, request),
    );
  }

  deleteCategory(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.api}/categories/${id}`));
  }

  amenities(): Promise<AdminAmenity[]> {
    return firstValueFrom(this.http.get<AdminAmenity[]>(`${this.api}/amenities`));
  }

  saveAmenity(id: string | null, request: SaveAmenityRequest): Promise<AdminAmenity> {
    return firstValueFrom(
      id
        ? this.http.put<AdminAmenity>(`${this.api}/amenities/${id}`, request)
        : this.http.post<AdminAmenity>(`${this.api}/amenities`, request),
    );
  }

  deleteAmenity(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.api}/amenities/${id}`));
  }
}

function query(page: number, status: string | null, q: string): HttpParams {
  let params = new HttpParams().set('page', page);
  if (status) params = params.set('status', status);
  if (q.trim()) params = params.set('q', q.trim());
  return params;
}

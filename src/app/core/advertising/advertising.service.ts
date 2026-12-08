import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../auth/auth.models';
import { AdminAdvertisement, AdPlacement, AdSlot, AdState, PublicAdvertisement, SaveAdSlot, SaveAdvertisement } from './advertising.models';

/** The advertisement a public page shows, and the administrators' slots and campaigns. */
@Injectable({ providedIn: 'root' })
export class AdvertisingService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  private readonly slotsUrl = `${this.api}/admin/ad-slots`;
  private readonly adsUrl = `${this.api}/admin/advertisements`;

  /** Null when nothing is booked for the place. Every answer counts as a view. */
  show(placement: AdPlacement): Promise<PublicAdvertisement | null> {
    return firstValueFrom(this.http.get<PublicAdvertisement | null>(`${this.api}/advertisements/${placement}`));
  }

  click(id: string): void {
    this.http.post<void>(`${this.api}/advertisements/${id}/click`, null).subscribe({ error: () => undefined });
  }

  // ---- Administrators ----

  slots(): Promise<AdSlot[]> {
    return firstValueFrom(this.http.get<AdSlot[]>(this.slotsUrl));
  }

  saveSlot(id: string | null, body: SaveAdSlot): Promise<AdSlot> {
    return firstValueFrom(id ? this.http.put<AdSlot>(`${this.slotsUrl}/${id}`, body) : this.http.post<AdSlot>(this.slotsUrl, body));
  }

  deleteSlot(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.slotsUrl}/${id}`));
  }

  list(page: number, state: AdState | null): Promise<PagedResult<AdminAdvertisement>> {
    let params = new HttpParams().set('page', page);
    if (state) params = params.set('state', state);
    return firstValueFrom(this.http.get<PagedResult<AdminAdvertisement>>(this.adsUrl, { params }));
  }

  save(id: string | null, body: SaveAdvertisement): Promise<AdminAdvertisement> {
    return firstValueFrom(
      id ? this.http.put<AdminAdvertisement>(`${this.adsUrl}/${id}`, body) : this.http.post<AdminAdvertisement>(this.adsUrl, body),
    );
  }

  recordPayment(id: string, reference: string): Promise<AdminAdvertisement> {
    return firstValueFrom(this.http.post<AdminAdvertisement>(`${this.adsUrl}/${id}/payment`, { reference }));
  }

  setImage(id: string, file: File): Promise<AdminAdvertisement> {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<AdminAdvertisement>(`${this.adsUrl}/${id}/image`, form));
  }

  removeImage(id: string): Promise<AdminAdvertisement> {
    return firstValueFrom(this.http.delete<AdminAdvertisement>(`${this.adsUrl}/${id}/image`));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.adsUrl}/${id}`));
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../auth/auth.models';
import { AdminReport, Dashboard, Inquiry, InquiryPage, InquirySide, LeadFilter, ReportReason, ReportStatus, SaveLead } from './inquiries.models';

/** Conversations between buyers and sellers, the member dashboard, and property reports. */
@Injectable({ providedIn: 'root' })
export class InquiriesService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  private readonly inquiries = `${this.api}/account/inquiries`;

  dashboard(): Promise<Dashboard> {
    return firstValueFrom(this.http.get<Dashboard>(`${this.api}/account/dashboard`));
  }

  list(side: InquirySide, page: number, filter: LeadFilter | null = null): Promise<InquiryPage> {
    let params = new HttpParams().set('side', side).set('page', page);
    if (filter?.stage) params = params.set('stage', filter.stage);
    if (filter?.followUpDue) params = params.set('followUpDue', true);
    if (filter?.q.trim()) params = params.set('q', filter.q.trim());
    return firstValueFrom(this.http.get<InquiryPage>(this.inquiries, { params }));
  }

  get(id: string): Promise<Inquiry> {
    return firstValueFrom(this.http.get<Inquiry>(`${this.inquiries}/${encodeURIComponent(id)}`));
  }

  send(listingId: string, message: string, sharePhone: boolean): Promise<Inquiry> {
    return firstValueFrom(this.http.post<Inquiry>(this.inquiries, { listingId, message, sharePhone }));
  }

  reply(id: string, message: string): Promise<Inquiry> {
    return firstValueFrom(this.http.post<Inquiry>(`${this.inquiries}/${id}/messages`, { message }));
  }

  saveLead(id: string, lead: SaveLead): Promise<Inquiry> {
    return firstValueFrom(this.http.put<Inquiry>(`${this.inquiries}/${id}/lead`, lead));
  }

  markRead(id: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.inquiries}/${id}/read`, null));
  }

  report(listingId: string, reason: ReportReason, details: string | null): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.api}/account/reports`, { listingId, reason, details }));
  }

  // ---- Admin ----

  reports(page: number, status: ReportStatus | null, listingId: string | null): Promise<PagedResult<AdminReport>> {
    let params = new HttpParams().set('page', page);
    if (status) params = params.set('status', status);
    if (listingId) params = params.set('listingId', listingId);
    return firstValueFrom(this.http.get<PagedResult<AdminReport>>(`${this.api}/admin/reports`, { params }));
  }

  reviewReport(report: AdminReport, outcome: 'ActionTaken' | 'Dismissed', note: string | null): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.api}/admin/reports/${report.id}/review`, { version: report.version, outcome, note }));
  }
}

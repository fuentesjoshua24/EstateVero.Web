import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { PagedResult } from '../auth/auth.models';
import { AuditLogEntry, StoreSetting } from './admin.models';

export interface AuditLogFilter {
  action?: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
}

/** Audit log and site settings endpoints (Admin role only). */
@Injectable({ providedIn: 'root' })
export class AdminAccessService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl.replace(/\/$/, '')}/api/admin`;

  auditLog(page: number, pageSize: number, filter: AuditLogFilter = {}) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === 'string' && value.trim()) params = params.set(key, value.trim());
    }
    return this.http.get<PagedResult<AuditLogEntry>>(`${this.baseUrl}/audit-log`, { params });
  }

  settings() {
    return this.http.get<StoreSetting[]>(`${this.baseUrl}/settings`);
  }

  updateSetting(key: string, value: string) {
    return this.http.put<StoreSetting>(`${this.baseUrl}/settings/${encodeURIComponent(key)}`, { value });
  }

}

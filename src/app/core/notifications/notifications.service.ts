import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NotificationPage } from './notifications.models';

/**
 * The signed-in member's notifications. The unread count backs the header bell; it is refreshed when the signed-in
 * user changes and after the page marks notifications read (no polling).
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl.replace(/\/$/, '')}/api/account/notifications`;

  readonly unreadCount = signal(0);

  async refreshCount(): Promise<void> {
    this.unreadCount.set((await firstValueFrom(this.http.get<{ unreadCount: number }>(`${this.base}/unread-count`))).unreadCount);
  }

  clear(): void {
    this.unreadCount.set(0);
  }

  async list(page: number): Promise<NotificationPage> {
    const result = await firstValueFrom(this.http.get<NotificationPage>(this.base, { params: new HttpParams().set('page', page) }));
    this.unreadCount.set(result.unreadCount);
    return result;
  }

  async markRead(id: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${this.base}/${id}/read`, null));
    this.unreadCount.update((n) => Math.max(0, n - 1));
  }

  async markAllRead(): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${this.base}/read-all`, null));
    this.unreadCount.set(0);
  }
}

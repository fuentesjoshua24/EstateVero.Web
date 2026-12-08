import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { isAdmin } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../core/notifications/notifications.service';

/**
 * Public site layout: header (wordmark, account, notifications bell, admin link for administrators) and footer.
 * Guests browse without signing in; the notification count reloads whenever the signed-in user changes.
 */
@Component({
  selector: 'app-store-layout',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './store-layout.html',
  styleUrl: './store-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoreLayout implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationsService);

  readonly user = this.auth.currentUser;
  readonly sessionError = this.auth.sessionError;
  readonly showAdminLink = computed(() => isAdmin(this.user()));
  readonly logoutError = signal('');
  readonly year = new Date().getFullYear();
  readonly unread = this.notifications.unreadCount;
  readonly notificationsLabel = computed(() => (this.unread() ? `Notifications, ${this.unread()} unread` : 'Notifications'));
  private readonly userId = computed(() => this.user()?.id ?? null);

  constructor() {
    effect(() => {
      const userId = this.userId();
      untracked(() => {
        if (userId) this.notifications.refreshCount().catch(() => undefined);
        else this.notifications.clear();
      });
    });
  }

  ngOnInit(): void {
    // Guests browse freely; restore an existing session so the header shows the account. Failure to reach
    // the API is surfaced through sessionError, not by blocking the page.
    this.auth.ensureSession().catch(() => undefined);
  }

  async logout(): Promise<void> {
    this.logoutError.set('');
    try {
      await firstValueFrom(this.auth.logout());
      this.auth.clearSession();
      await this.router.navigate(['/'], { replaceUrl: true });
    } catch {
      this.logoutError.set('Unable to sign out. Please check your connection and try again.');
    }
  }
}

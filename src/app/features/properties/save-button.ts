import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { PublicListingsService } from '../../core/listings/public-listings.service';

/** Saves or removes a property. Guests go to sign-in and come back to the same page. */
@Component({
  selector: 'app-save-button',
  template: `
    <button type="button" [class.saved]="isSaved()" [attr.aria-pressed]="isSaved()" [attr.aria-label]="'Save ' + title()"
      [disabled]="busy()" (click)="toggle()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.9a5 5 0 0 1 7.1-7l.7.7.7-.7a5 5 0 0 1 7.1 7Z" /></svg>
      <span>{{ isSaved() ? 'Saved' : 'Save' }}</span>
    </button>
    @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    :host { display: inline-grid; justify-items: end; gap: 4px; }
    button { min-height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 0 12px; border: 1px solid var(--color-border);
      border-radius: 999px; color: var(--color-ink); background: var(--color-surface); font-size: 13px; font-weight: 600; cursor: pointer; }
    button:hover { border-color: var(--color-ink); }
    button:disabled { opacity: 0.6; }
    svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 2; }
    .saved svg { fill: currentColor; }
    .field-error { padding: 4px 8px; border-radius: var(--radius); background: var(--color-danger-soft); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaveButton {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly listings = inject(PublicListingsService);

  readonly listingId = input.required<string>();
  readonly title = input.required<string>();
  readonly saved = input(false);
  readonly savedChange = output<boolean>();

  readonly isSaved = linkedSignal(() => this.saved());
  readonly busy = signal(false);
  readonly error = signal('');

  async toggle(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      if (!(await this.auth.ensureSession())) {
        await this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
        return;
      }
      const next = !this.isSaved();
      await this.listings.setSaved(this.listingId(), next);
      this.isSaved.set(next);
      this.savedChange.emit(next);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to update your saved properties.'));
    } finally {
      this.busy.set(false);
    }
  }
}

import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import {
  AdminAgentLicense,
  LICENSE_STATUS_BADGES,
  LICENSE_STATUS_LABELS,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
} from '../../../core/admin/moderation.models';
import { ModerationService } from '../../../core/admin/moderation.service';
import { apiErrorMessage } from '../../../core/http/api-error';

/** The agency's own check (REQUIREMENTS §10.5): its name against the private registration document. It never blocks posting. */
@Component({
  selector: 'app-agency-review',
  imports: [DatePipe, ReactiveFormsModule],
  template: `
    @let a = license().agency;
    <article class="panel" aria-labelledby="agency-title">
      <div class="panel-header">
        <div>
          <h2 id="agency-title">Agency: {{ license().agencyName }}</h2>
          <p class="hint">For the Verified agency badge. Private document, visible to administrators only.</p>
        </div>
        @if (a.registrationUploadedAt || a.status !== 'Unverified') { <span [class]="badges[a.status]">{{ labels[a.status] }}</span> }
      </div>
      <div class="panel-body">
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        @if (message()) { <p class="alert alert-success" role="status">{{ message() }}</p> }
        @if (a.status === 'Rejected' && a.rejectionReason) { <p class="alert">Rejected: {{ a.rejectionReason }}</p> }
        @if (a.registrationUploadedAt) {
          @if (photo(); as src) {
            <img [src]="src" alt="Agency registration uploaded by the agent" />
            <p class="hint">Uploaded {{ a.registrationUploadedAt | date: 'MMM d, y, h:mm a' : '+0800' }}</p>
          } @else if (photoError()) {
            <p class="alert" role="alert">{{ photoError() }}</p>
          } @else {
            <p class="hint" role="status">Loading document…</p>
          }
        }
        @if (a.verifyProblem) { <p>{{ a.verifyProblem }}</p> }
        @else if (a.canVerify) { <p>Verify only when the registration is valid, names this agency and belongs to this broker.</p> }
        @if (a.canVerify || a.canReject) {
          <div class="actions">
            @if (a.canVerify) { <button class="btn btn-primary" type="button" [disabled]="busy()" (click)="decide(false)">Verify agency</button> }
            @if (a.canReject && !rejecting()) {
              <button class="btn btn-secondary" type="button" [disabled]="busy()" (click)="openReject()">{{ a.status === 'Verified' ? 'Revoke agency…' : 'Reject agency…' }}</button>
            }
          </div>
        }
        @if (rejecting()) {
          <form (submit)="$event.preventDefault(); reject()" novalidate>
            <div class="form-field">
              <label for="agency-reason">Reason (shown to the agent)</label>
              <textarea id="agency-reason" rows="3" [formControl]="reason" [attr.maxlength]="reasonMax"></textarea>
              @if (reason.touched && reason.invalid) { <p class="field-error">Write a reason of 10 to 500 characters.</p> }
            </div>
            <div class="actions">
              <button class="btn btn-danger" type="submit" [disabled]="busy()">{{ a.status === 'Verified' ? 'Revoke agency' : 'Reject agency' }}</button>
              <button class="btn btn-secondary" type="button" (click)="rejecting.set(false)">Cancel</button>
            </div>
          </form>
        }
      </div>
    </article>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    h2 { overflow-wrap: anywhere; }
    .badge { white-space: nowrap; }
    .panel-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; font-size: 14px; }
    .panel-body p { margin: 0; }
    img { max-width: 100%; max-height: 480px; border: 1px solid var(--color-border); border-radius: var(--radius); }
    form { display: grid; gap: 12px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgencyReview {
  private readonly moderation = inject(ModerationService);
  private readonly sanitizer = inject(DomSanitizer);
  private objectUrl: string | null = null;

  readonly license = input.required<AdminAgentLicense>();
  readonly updated = output<AdminAgentLicense>();

  readonly labels = LICENSE_STATUS_LABELS;
  readonly badges = LICENSE_STATUS_BADGES;
  readonly reasonMax = REASON_MAX_LENGTH;
  readonly photo = signal<SafeUrl | null>(null);
  readonly photoError = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly rejecting = signal(false);
  readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(REASON_MIN_LENGTH), Validators.maxLength(REASON_MAX_LENGTH)],
  });
  private readonly uploadedAt = computed(() => this.license().agency.registrationUploadedAt);
  private readonly id = computed(() => this.license().id);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releasePhoto());
    // Loads again only when the agent uploaded another document.
    effect(() => {
      if (this.uploadedAt()) void this.loadPhoto(this.id());
    });
  }

  openReject(): void {
    this.reason.reset('');
    this.error.set('');
    this.message.set('');
    this.rejecting.set(true);
  }

  async reject(): Promise<void> {
    this.reason.markAsTouched();
    if (this.reason.valid) await this.decide(true);
  }

  async decide(reject: boolean): Promise<void> {
    const { id, version, agency } = this.license();
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      this.updated.emit(reject ? await this.moderation.rejectAgency(id, version, this.reason.value.trim()) : await this.moderation.verifyAgency(id, version));
      this.rejecting.set(false);
      this.message.set(`${reject ? (agency.status === 'Verified' ? 'Agency verification revoked' : 'Agency rejected') : 'Agency verified'}. The agent was notified.`);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The decision could not be saved.'));
      // The agent may have changed something meanwhile: show what is current.
      if (error instanceof HttpErrorResponse && error.status === 409) {
        await this.moderation.license(id).then((fresh) => this.updated.emit(fresh), () => undefined);
      }
    } finally {
      this.busy.set(false);
    }
  }

  private async loadPhoto(id: string): Promise<void> {
    this.photoError.set('');
    this.releasePhoto();
    try {
      this.objectUrl = URL.createObjectURL(await this.moderation.agencyRegistration(id));
      // Object URL created here from our own API response, not from user input.
      this.photo.set(this.sanitizer.bypassSecurityTrustUrl(this.objectUrl));
    } catch (error: unknown) {
      this.photoError.set(apiErrorMessage(error, 'The document could not be loaded.'));
    }
  }

  private releasePhoto(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.photo.set(null);
  }
}

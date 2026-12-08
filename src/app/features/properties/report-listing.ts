import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { REPORT_DETAILS_MAX_LENGTH, REPORT_OTHER_MIN_LENGTH, REPORT_REASON_LABELS, ReportReason, ReportReasons } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { PublicListing } from '../../core/listings/public-listings.models';

/** "Report this property": a small form for members; guests sign in first. */
@Component({
  selector: 'app-report-listing',
  imports: [ReactiveFormsModule],
  template: `
    @if (reported()) {
      <p class="hint" role="status">You reported this property. Our team will review it.</p>
    } @else if (!open()) {
      <button class="link-button" type="button" (click)="start()">Report this property</button>
    } @else {
      <form class="panel panel-body" [formGroup]="form" (ngSubmit)="send()" novalidate>
        <h2>Report this property</h2>
        <div class="form-field">
          <label for="report-reason">What is wrong?</label>
          <select id="report-reason" formControlName="reason">
            <option value="" disabled>Choose a reason</option>
            @for (r of reasons; track r) { <option [value]="r">{{ labels[r] }}</option> }
          </select>
        </div>
        <div class="form-field">
          <label for="report-details">Details @if (form.controls.reason.value !== 'Other') { <span class="optional">(optional)</span> }</label>
          <textarea id="report-details" formControlName="details" [attr.maxlength]="maxLength"></textarea>
        </div>
        @if (error()) { <p class="field-error" role="alert">{{ error() }}</p> }
        <div class="actions">
          <button class="btn btn-primary btn-sm" type="submit" [disabled]="busy()">Send report</button>
          <button class="btn btn-secondary btn-sm" type="button" (click)="open.set(false)">Cancel</button>
        </div>
        <p class="hint">The seller is not told who sent the report.</p>
      </form>
    }
  `,
  styles: `
    :host { display: block; margin-top: 16px; font-size: 13px; }
    form { display: grid; gap: 12px; }
    h2 { margin: 0; color: var(--color-heading); font-size: 15px; }
    p { margin: 0; }
    textarea { min-height: 90px; }
    .actions { display: flex; gap: 8px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportListing {
  private readonly inquiries = inject(InquiriesService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly listing = input.required<PublicListing>();
  readonly reasons = ReportReasons;
  readonly labels = REPORT_REASON_LABELS;
  readonly maxLength = REPORT_DETAILS_MAX_LENGTH;
  readonly reported = linkedSignal(() => this.listing().hasOpenReport);
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  readonly form = new FormGroup({
    reason: new FormControl<ReportReason | ''>('', { nonNullable: true, validators: [Validators.required] }),
    details: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(REPORT_DETAILS_MAX_LENGTH)] }),
  });

  async start(): Promise<void> {
    if (await this.auth.ensureSession()) this.open.set(true);
    else void this.router.navigate(['/login'], { queryParams: { returnUrl: `/properties/${this.listing().id}` } });
  }

  async send(): Promise<void> {
    const { reason, details } = this.form.getRawValue();
    if (!reason) return this.error.set('Choose a reason.');
    if (reason === 'Other' && details.trim().length < REPORT_OTHER_MIN_LENGTH)
      return this.error.set(`Describe the problem in at least ${REPORT_OTHER_MIN_LENGTH} characters.`);
    this.busy.set(true);
    this.error.set('');
    try {
      await this.inquiries.report(this.listing().id, reason, details.trim() || null);
      this.reported.set(true);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to send your report.'));
    } finally {
      this.busy.set(false);
    }
  }
}

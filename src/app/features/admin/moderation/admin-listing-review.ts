import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ModerationService } from '../../../core/admin/moderation.service';
import {
  AdminListing,
  LICENSE_STATUS_BADGES,
  LICENSE_STATUS_LABELS,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
} from '../../../core/admin/moderation.models';
import { apiErrorMessage } from '../../../core/http/api-error';
import {
  AGENT_ROLE_LABELS,
  formatPeso,
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  mediaUrl,
  PROFILE_TYPE_LABELS,
  STATUS_BADGES,
  STATUS_LABELS,
  TITLE_STATUS_LABELS,
} from '../../../core/listings/listings.models';

type Decision = 'approve' | 'reject' | 'remove';

/**
 * Review one listing (REQUIREMENTS §6 steps 10–12): everything the seller entered, the photos, the seller's
 * verification and license, then approve, reject with a reason, or remove (archive) with a reason. The API refuses
 * a decision on a listing changed since this page loaded (409); the page then reloads it.
 */
@Component({
  selector: 'app-admin-listing-review',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-listing-review.html',
  styleUrl: './moderation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminListingReview implements OnInit {
  private readonly moderation = inject(ModerationService);
  private readonly route = inject(ActivatedRoute);

  readonly statusLabels = STATUS_LABELS;
  readonly statusBadges = STATUS_BADGES;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly furnishingLabels = FURNISHING_LABELS;
  readonly titleStatusLabels = TITLE_STATUS_LABELS;
  readonly roleLabels = AGENT_ROLE_LABELS;
  readonly profileLabels = PROFILE_TYPE_LABELS;
  readonly licenseLabels = LICENSE_STATUS_LABELS;
  readonly licenseBadges = LICENSE_STATUS_BADGES;
  readonly media = mediaUrl;
  readonly peso = formatPeso;
  readonly reasonMax = REASON_MAX_LENGTH;

  readonly review = signal<AdminListing | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  /** Which reasoned decision the form is for (reject or remove), or null when the form is closed. */
  readonly reasonFor = signal<'reject' | 'remove' | null>(null);
  readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(REASON_MIN_LENGTH), Validators.maxLength(REASON_MAX_LENGTH)],
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loading.set(true);
    try {
      this.review.set(await this.moderation.listing(id));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the listing.', { 404: 'Listing not found.' }));
    } finally {
      this.loading.set(false);
    }
  }

  mapLink(lat: number, lng: number): string {
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }

  openReason(kind: 'reject' | 'remove'): void {
    this.reasonFor.set(kind);
    this.reason.reset('');
    this.error.set('');
    this.message.set('');
  }

  async approve(): Promise<void> {
    await this.decide('approve');
  }

  async submitReason(): Promise<void> {
    const kind = this.reasonFor();
    if (!kind) return;
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    await this.decide(kind);
  }

  private async decide(decision: Decision): Promise<void> {
    const current = this.review();
    if (!current || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const { id } = current.listing;
      const updated =
        decision === 'approve'
          ? await this.moderation.approve(id, current.version)
          : await this.moderation.decide(id, decision, current.version, this.reason.value.trim());
      this.review.set(updated);
      this.reasonFor.set(null);
      this.message.set(
        decision === 'approve'
          ? 'Approved. The listing is published and the seller was notified.'
          : decision === 'reject'
            ? 'Rejected. The seller was notified with your reason and can edit and resubmit.'
            : 'Removed. The listing is archived and the seller was notified with your reason.',
      );
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The decision could not be saved.'));
      // A 409 usually means the listing changed: show the current version so the next decision is informed.
      if (error instanceof HttpErrorResponse && error.status === 409) {
        try {
          this.review.set(await this.moderation.listing(current.listing.id));
        } catch {
          // keep the error above
        }
      }
    } finally {
      this.busy.set(false);
    }
  }
}

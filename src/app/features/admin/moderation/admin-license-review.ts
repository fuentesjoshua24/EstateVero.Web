import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ModerationService } from '../../../core/admin/moderation.service';
import {
  AdminAgentLicense,
  LICENSE_STATUS_BADGES,
  LICENSE_STATUS_LABELS,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH,
} from '../../../core/admin/moderation.models';
import { apiErrorMessage } from '../../../core/http/api-error';
import { AGENT_ROLE_LABELS, STATUS_BADGES, STATUS_LABELS } from '../../../core/listings/listings.models';
import { AgencyReview } from './agency-review';

/**
 * Review one agent license (REQUIREMENTS §6.1 Level 2). The PRC ID photo is private: it is fetched with the
 * administrator's session and shown from an in-memory object URL, never from a public link.
 */
@Component({
  selector: 'app-admin-license-review',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, AgencyReview],
  templateUrl: './admin-license-review.html',
  styleUrl: './moderation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLicenseReview implements OnInit {
  private readonly moderation = inject(ModerationService);
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);
  private objectUrl: string | null = null;

  readonly roleLabels = AGENT_ROLE_LABELS;
  readonly licenseLabels = LICENSE_STATUS_LABELS;
  readonly licenseBadges = LICENSE_STATUS_BADGES;
  readonly statusLabels = STATUS_LABELS;
  readonly statusBadges = STATUS_BADGES;
  readonly reasonMax = REASON_MAX_LENGTH;

  readonly license = signal<AdminAgentLicense | null>(null);
  readonly photo = signal<SafeUrl | null>(null);
  readonly photoError = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly rejecting = signal(false);
  readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(REASON_MIN_LENGTH), Validators.maxLength(REASON_MAX_LENGTH)],
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releasePhoto());
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loading.set(true);
    try {
      const license = await this.moderation.license(id);
      this.license.set(license);
      if (license.prcIdUploadedAt) void this.loadPhoto(license.id);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the license.', { 404: 'License not found.' }));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadPhoto(id: string): Promise<void> {
    this.photoError.set('');
    try {
      const blob = await this.moderation.prcId(id);
      this.releasePhoto();
      this.objectUrl = URL.createObjectURL(blob);
      // Object URL created here from our own API response, not from user input.
      this.photo.set(this.sanitizer.bypassSecurityTrustUrl(this.objectUrl));
    } catch (error: unknown) {
      this.photoError.set(apiErrorMessage(error, 'The PRC ID photo could not be loaded.'));
    }
  }

  private releasePhoto(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.photo.set(null);
  }

  openReject(): void {
    this.rejecting.set(true);
    this.reason.reset('');
    this.error.set('');
    this.message.set('');
  }

  async verify(): Promise<void> {
    await this.decide(false);
  }

  async reject(): Promise<void> {
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    await this.decide(true);
  }

  private async decide(reject: boolean): Promise<void> {
    const current = this.license();
    if (!current || this.busy()) return;
    const wasVerified = current.status === 'Verified';
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const updated = reject
        ? await this.moderation.rejectLicense(current.id, current.version, this.reason.value.trim())
        : await this.moderation.verifyLicense(current.id, current.version);
      this.license.set(updated);
      this.rejecting.set(false);
      this.message.set(
        reject
          ? `${wasVerified ? 'Verification revoked' : 'License rejected'}. The agent was notified and cannot post until it is corrected.`
          : 'License verified. The agent was notified.',
      );
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The decision could not be saved.'));
      if (error instanceof HttpErrorResponse && error.status === 409) {
        // The agent may have changed the license or uploaded a new ID: show what is current.
        try {
          const fresh = await this.moderation.license(current.id);
          this.license.set(fresh);
          if (fresh.prcIdUploadedAt) void this.loadPhoto(fresh.id);
        } catch {
          // keep the error above
        }
      }
    } finally {
      this.busy.set(false);
    }
  }
}

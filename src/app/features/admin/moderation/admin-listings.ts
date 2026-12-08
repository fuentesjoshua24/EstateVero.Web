import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ModerationService } from '../../../core/admin/moderation.service';
import { AdminListingSummary, LICENSE_STATUS_BADGES, LICENSE_STATUS_LABELS } from '../../../core/admin/moderation.models';
import { apiErrorMessage } from '../../../core/http/api-error';
import {
  formatPeso,
  LISTING_TYPE_LABELS,
  ListingStatus,
  mediaUrl,
  STATUS_BADGES,
  STATUS_LABELS,
} from '../../../core/listings/listings.models';

const PAGE_SIZE = 20;

/**
 * Pending approvals and property management (REQUIREMENTS §8): the review queue (oldest submission first) and every
 * listing by status, searchable by title, city, seller name or email.
 */
@Component({
  selector: 'app-admin-listings',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-listings.html',
  styleUrl: './moderation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminListings implements OnInit {
  private readonly moderation = inject(ModerationService);

  readonly tabs: { label: string; status: ListingStatus | null }[] = [
    { label: 'Pending review', status: 'Pending' },
    { label: 'Published', status: 'Approved' },
    { label: 'Paused', status: 'Paused' },
    { label: 'Rejected', status: 'Rejected' },
    { label: 'Archived', status: 'Archived' },
    { label: 'Drafts', status: 'Draft' },
    { label: 'All', status: null },
  ];
  readonly statusLabels = STATUS_LABELS;
  readonly statusBadges = STATUS_BADGES;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly licenseLabels = LICENSE_STATUS_LABELS;
  readonly licenseBadges = LICENSE_STATUS_BADGES;
  readonly media = mediaUrl;
  readonly peso = formatPeso;

  readonly search = new FormControl('', { nonNullable: true });
  readonly status = signal<ListingStatus | null>('Pending');
  readonly items = signal<AdminListingSummary[]>([]);
  readonly page = signal(1);
  readonly totalCount = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)));

  ngOnInit(): void {
    void this.load(1);
  }

  filter(status: ListingStatus | null): void {
    this.status.set(status);
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.moderation.listings(page, this.status(), this.search.value);
      this.items.set(result.items);
      this.page.set(result.page);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load listings.'));
    } finally {
      this.loading.set(false);
    }
  }
}

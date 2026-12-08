import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import {
  formatPeso,
  LISTING_TYPE_LABELS,
  ListingStatus,
  ListingStatuses,
  ListingSummary,
  mediaUrl,
  STATUS_BADGES,
  STATUS_LABELS,
} from '../../core/listings/listings.models';
import { ListingsService } from '../../core/listings/listings.service';
import { MySubscription } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** The member's own listings with their review status, newest change first. */
@Component({
  selector: 'app-my-listings',
  imports: [DatePipe, RouterLink, AccountNav],
  templateUrl: './my-listings.html',
  styleUrl: './listings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyListings implements OnInit {
  private readonly listings = inject(ListingsService);
  private readonly payments = inject(PaymentsService);

  readonly statuses = ListingStatuses;
  readonly statusLabels = STATUS_LABELS;
  readonly statusBadges = STATUS_BADGES;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly peso = formatPeso;
  readonly media = mediaUrl;

  readonly items = signal<ListingSummary[]>([]);
  readonly filter = signal<ListingStatus | null>(null);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly loading = signal(true);
  readonly error = signal('');
  readonly plan = signal<MySubscription | null>(null);

  ngOnInit(): void {
    void this.load(1);
    // Extra information: the page works without it.
    this.payments.subscription().then((plan) => this.plan.set(plan), () => undefined);
  }

  setFilter(status: ListingStatus | null): void {
    this.filter.set(status);
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.listings.list(page, this.filter());
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your listings.'));
    } finally {
      this.loading.set(false);
    }
  }
}

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../core/http/api-error';
import {
  AdminReport,
  REPORT_NOTE_MAX_LENGTH,
  REPORT_REASON_LABELS,
  REPORT_STATUS_BADGES,
  REPORT_STATUS_LABELS,
  ReportStatus,
} from '../../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../../core/inquiries/inquiries.service';
import { STATUS_LABELS } from '../../../core/listings/listings.models';

/** Reported properties, oldest open report first. Removing the listing (listing review) closes its reports. */
@Component({
  selector: 'app-admin-reports',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-reports.html',
  styleUrl: '../moderation/moderation.scss',
  styles: `
    .report { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 16px 20px; }
    .report h2 { margin: 0; font-size: 15px; overflow-wrap: anywhere; }
    .report p { margin: 0; font-size: 14px; overflow-wrap: anywhere; }
    .report small { color: var(--color-muted); overflow-wrap: anywhere; }
    .review-form { display: grid; gap: 10px; max-width: 560px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminReports implements OnInit {
  private readonly inquiries = inject(InquiriesService);
  /** Set when opened from a listing's review page. */
  readonly listingId = inject(ActivatedRoute).snapshot.queryParamMap.get('listingId');

  readonly tabs: { label: string; status: ReportStatus | null }[] = [
    { label: 'Open', status: 'Open' },
    { label: 'Action taken', status: 'ActionTaken' },
    { label: 'Dismissed', status: 'Dismissed' },
    { label: 'All', status: null },
  ];
  readonly reasonLabels = REPORT_REASON_LABELS;
  readonly statusLabels = REPORT_STATUS_LABELS;
  readonly statusBadges = REPORT_STATUS_BADGES;
  readonly listingStatusLabels = STATUS_LABELS;
  readonly noteMaxLength = REPORT_NOTE_MAX_LENGTH;

  readonly status = signal<ReportStatus | null>('Open');
  readonly items = signal<AdminReport[]>([]);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  /** The report whose review form is open. */
  readonly reviewing = signal<string | null>(null);
  readonly note = new FormControl('', { nonNullable: true });

  ngOnInit(): void {
    void this.load(1);
  }

  filter(status: ReportStatus | null): void {
    this.status.set(status);
    this.message.set('');
    this.error.set('');
    void this.load(1);
  }

  startReview(report: AdminReport): void {
    this.note.reset();
    this.reviewing.set(report.id);
  }

  async review(report: AdminReport, outcome: 'ActionTaken' | 'Dismissed'): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await this.inquiries.reviewReport(report, outcome, this.note.value.trim() || null);
      this.message.set('Report closed. The member who sent it was notified.');
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to close this report.'));
    }
    this.busy.set(false);
    await this.load(this.page());
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.reviewing.set(null);
    try {
      let result = await this.inquiries.reports(page, this.status(), this.listingId);
      if (!result.items.length && page > 1) result = await this.inquiries.reports(page - 1, this.status(), this.listingId);
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.items.set([]);
      this.error.set(apiErrorMessage(error, 'Unable to load reports.'));
    } finally {
      this.loading.set(false);
    }
  }
}

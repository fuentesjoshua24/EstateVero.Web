import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { STATISTICS_DAYS, StatisticsDays } from '../../core/admin/statistics.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { LEAD_STAGE_LABELS } from '../../core/inquiries/inquiries.models';
import { durationLabel, SellerAnalytics } from '../../core/listings/analytics.models';
import { STATUS_LABELS } from '../../core/listings/listings.models';
import { ListingsService } from '../../core/listings/listings.service';
import { DailyChart } from '../../shared/charts/daily-chart';
import { AccountNav } from '../account/account-nav';

/** How the seller's listings and inquiries do (REQUIREMENTS §10.3, §10.6). The plan decides which parts the API returns. */
@Component({
  selector: 'app-seller-analytics',
  imports: [DatePipe, RouterLink, AccountNav, DailyChart],
  templateUrl: './seller-analytics.html',
  styleUrls: ['../../shared/charts/analytics.scss', './seller-analytics.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SellerAnalyticsPage implements OnInit {
  private readonly listings = inject(ListingsService);

  readonly options = STATISTICS_DAYS;
  readonly statusLabels = STATUS_LABELS;
  readonly stageLabels = LEAD_STAGE_LABELS;
  readonly duration = durationLabel;
  readonly days = signal<StatisticsDays>(30);
  readonly stats = signal<SellerAnalytics | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly charts = computed(() => {
    const daily = this.stats()?.performance?.daily ?? [];
    return [
      { title: 'Views', points: daily.map((d) => ({ date: d.date, count: d.views })) },
      { title: 'Saves', points: daily.map((d) => ({ date: d.date, count: d.saves })) },
      { title: 'Inquiries', points: daily.map((d) => ({ date: d.date, count: d.inquiries })) },
    ];
  });
  readonly newestFirst = computed(() => [...(this.stats()?.performance?.daily ?? [])].reverse());
  readonly mostInStage = computed(() => Math.max(1, ...(this.stats()?.leads?.stages ?? []).map((s) => s.count)));

  ngOnInit(): void {
    void this.load(30);
  }

  async load(days: StatisticsDays): Promise<void> {
    this.days.set(days);
    this.loading.set(true);
    this.error.set('');
    try {
      const stats = await this.listings.analytics(days);
      if (days !== this.days()) return; // another period was chosen meanwhile
      this.stats.set(stats);
    } catch (error: unknown) {
      if (days !== this.days()) return;
      this.stats.set(null);
      this.error.set(apiErrorMessage(error, 'Unable to load your analytics.'));
    }
    this.loading.set(false);
  }
}

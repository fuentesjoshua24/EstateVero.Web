import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Statistics, STATISTICS_DAYS, StatisticsDays } from '../../../core/admin/statistics.models';
import { StatisticsService } from '../../../core/admin/statistics.service';
import { apiErrorMessage } from '../../../core/http/api-error';
import { DailyChart } from '../../../shared/charts/daily-chart';

/** Platform analytics (REQUIREMENTS §8): totals now, activity per day, and where the public listings are. */
@Component({
  selector: 'app-admin-analytics',
  imports: [DatePipe, DailyChart],
  templateUrl: './admin-analytics.html',
  styleUrl: '../../../shared/charts/analytics.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAnalytics implements OnInit {
  private readonly statistics = inject(StatisticsService);

  readonly options = STATISTICS_DAYS;
  readonly days = signal<StatisticsDays>(30);
  readonly stats = signal<Statistics | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly charts = computed(() => {
    const daily = this.stats()?.daily ?? [];
    return [
      { title: 'New members', points: daily.map((d) => ({ date: d.date, count: d.newMembers })) },
      { title: 'Listings submitted', points: daily.map((d) => ({ date: d.date, count: d.submittedListings })) },
      { title: 'Inquiries sent', points: daily.map((d) => ({ date: d.date, count: d.inquiries })) },
    ];
  });
  readonly newestFirst = computed(() => [...(this.stats()?.daily ?? [])].reverse());
  readonly breakdowns = computed(() => {
    const s = this.stats();
    return s ? [{ title: 'Public listings by type', rows: s.categories }, { title: 'Cities with the most public listings', rows: s.cities }] : [];
  });

  ngOnInit(): void {
    void this.load(30);
  }

  async load(days: StatisticsDays): Promise<void> {
    this.days.set(days);
    this.loading.set(true);
    this.error.set('');
    try {
      const stats = await this.statistics.get(days);
      if (days !== this.days()) return; // another period was chosen meanwhile
      this.stats.set(stats);
    } catch (error: unknown) {
      if (days !== this.days()) return;
      this.stats.set(null);
      this.error.set(apiErrorMessage(error, 'Unable to load the statistics.'));
    }
    this.loading.set(false);
  }
}

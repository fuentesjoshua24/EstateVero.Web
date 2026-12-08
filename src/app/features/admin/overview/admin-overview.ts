import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ModerationSummary } from '../../../core/admin/moderation.models';
import { Statistics } from '../../../core/admin/statistics.models';
import { StatisticsService } from '../../../core/admin/statistics.service';
import { ModerationService } from '../../../core/admin/moderation.service';
import { fullName } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { apiErrorMessage } from '../../../core/http/api-error';
import { ADMIN_NAV_ITEMS } from '../../../layout/navigation';

/** Admin landing page: who is signed in, what is waiting for review, and the admin pages. */
@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink],
  templateUrl: './admin-overview.html',
  styleUrl: './admin-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOverview implements OnInit {
  private readonly moderation = inject(ModerationService);
  private readonly statistics = inject(StatisticsService);

  readonly user = inject(AuthService).currentUser;
  readonly fullName = fullName;
  readonly pages = ADMIN_NAV_ITEMS.filter((item) => !item.exact);
  readonly summary = signal<ModerationSummary | null>(null);
  readonly summaryError = signal('');
  readonly stats = signal<Statistics | null>(null);
  readonly statsError = signal('');

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadSummary(), this.loadStatistics()]);
  }

  private async loadStatistics(): Promise<void> {
    try {
      this.stats.set(await this.statistics.get(30));
    } catch (error: unknown) {
      this.statsError.set(apiErrorMessage(error, 'Unable to load the statistics.'));
    }
  }

  private async loadSummary(): Promise<void> {
    try {
      this.summary.set(await this.moderation.summary());
    } catch (error: unknown) {
      this.summaryError.set(apiErrorMessage(error, 'Unable to load the review queue.'));
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ModerationService } from '../../../core/admin/moderation.service';
import { AdminAgentLicenseSummary, LICENSE_STATUS_BADGES, LICENSE_STATUS_LABELS } from '../../../core/admin/moderation.models';
import { apiErrorMessage } from '../../../core/http/api-error';
import { AGENT_ROLE_LABELS, LicenseStatus } from '../../../core/listings/listings.models';

const PAGE_SIZE = 20;

/** Agent verifications (REQUIREMENTS §6.1 Level 2, §8): licenses waiting for review first, oldest first. */
@Component({
  selector: 'app-admin-licenses',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-licenses.html',
  styleUrl: './moderation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLicenses implements OnInit {
  private readonly moderation = inject(ModerationService);

  readonly tabs: { label: string; status: LicenseStatus | null; agency?: boolean }[] = [
    { label: 'Waiting for review', status: 'Unverified' },
    { label: 'Agencies to verify', status: null, agency: true },
    { label: 'Verified', status: 'Verified' },
    { label: 'Rejected', status: 'Rejected' },
    { label: 'All', status: null },
  ];
  readonly roleLabels = AGENT_ROLE_LABELS;
  readonly licenseLabels = LICENSE_STATUS_LABELS;
  readonly licenseBadges = LICENSE_STATUS_BADGES;

  readonly search = new FormControl('', { nonNullable: true });
  readonly tab = signal(this.tabs[0]);
  readonly items = signal<AdminAgentLicenseSummary[]>([]);
  readonly page = signal(1);
  readonly totalCount = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)));

  ngOnInit(): void {
    void this.load(1);
  }

  filter(tab: AdminLicenses['tabs'][number]): void {
    this.tab.set(tab);
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.moderation.licenses(page, this.tab().status, this.search.value, this.tab().agency);
      this.items.set(result.items);
      this.page.set(result.page);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load agent licenses.'));
    } finally {
      this.loading.set(false);
    }
  }
}

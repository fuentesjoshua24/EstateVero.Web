import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { InquirySide, InquirySummary, LEAD_STAGE_LABELS, LeadStage, LeadStages } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { AccountNav } from '../account/account-nav';
import { InquiryList } from './inquiry-list';

/** Property inquiries (received) and My inquiries (sent); the URL holds which one (?side=Sent). */
@Component({
  selector: 'app-inquiries',
  imports: [ReactiveFormsModule, RouterLink, AccountNav, InquiryList],
  template: `
    <div class="account-page">
      <header class="page-header">
        <p class="eyebrow">My account</p>
        <h1>Inquiries</h1>
        <p>Messages about your listings, and the ones you sent to sellers.</p>
      </header>
      <app-account-nav />
      <nav class="filter-tabs" aria-label="Inquiries">
        <a class="btn btn-sm" routerLink="/account/inquiries" [class.btn-primary]="side() === 'Received'" [class.btn-secondary]="side() !== 'Received'"
          [attr.aria-current]="side() === 'Received' ? 'page' : null">Received</a>
        <a class="btn btn-sm" routerLink="/account/inquiries" [queryParams]="{ side: 'Sent' }" [class.btn-primary]="side() === 'Sent'"
          [class.btn-secondary]="side() !== 'Sent'" [attr.aria-current]="side() === 'Sent' ? 'page' : null">Sent</a>
      </nav>
      @if (side() === 'Received') {
        @if (lockedCount()) {
          <p class="alert alert-warning">
            {{ lockedCount() === 1 ? '1 inquiry is' : lockedCount() + ' inquiries are' }} above the {{ inquiryLimit() }} per month your plan includes.
            <a routerLink="/account/subscription">See the plans</a>
          </p>
        }
        @if (leadTools()) {
          <form class="lead-filter" role="search" [formGroup]="filter" (submit)="$event.preventDefault(); load(1)">
            <div class="form-field">
              <label for="lead-stage">Stage</label>
              <select id="lead-stage" formControlName="stage" (change)="load(1)">
                <option value="">Any</option>
                @for (s of stages; track s) { <option [value]="s">{{ stageLabels[s] }}</option> }
              </select>
            </div>
            <div class="form-field grow">
              <label for="lead-q">Buyer or listing</label>
              <input id="lead-q" type="search" formControlName="q" maxlength="100" />
            </div>
            <button class="btn btn-secondary" type="submit">Search</button>
            <label class="checkbox-field"><input type="checkbox" formControlName="followUpDue" (change)="load(1)" /> Follow-up due</label>
          </form>
        }
      }
      @if (error()) {
        <p class="alert" role="alert">{{ error() }}</p>
      } @else if (loading()) {
        <p class="hint" role="status">Loading…</p>
      } @else if (!items().length) {
        <p>{{ filtered() ? 'No inquiries match.' : side() === 'Sent' ? 'You have not contacted a seller yet.' : 'No one has sent an inquiry about your listings yet.' }}</p>
      } @else {
        <app-inquiry-list [items]="items()" />
        @if (totalPages() > 1) {
          <nav class="pager" aria-label="Pagination">
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() <= 1" (click)="load(page() - 1)">Newer</button>
            <span>Page {{ page() }} of {{ totalPages() }}</span>
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() >= totalPages()" (click)="load(page() + 1)">Older</button>
          </nav>
        }
      }
    </div>
  `,
  styleUrl: '../listings/listings.scss',
  styles: `
    .lead-filter { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 12px; margin: 0 0 16px; }
    .lead-filter .form-field { flex: 0 1 160px; min-width: 0; }
    .lead-filter .grow { flex: 1 1 200px; }
    .lead-filter .checkbox-field { flex: 1 0 100%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inquiries implements OnInit {
  private readonly inquiries = inject(InquiriesService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly side = signal<InquirySide>('Received');
  readonly items = signal<InquirySummary[]>([]);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly leadTools = signal(false);
  readonly inquiryLimit = signal<number | null>(null);
  readonly lockedCount = signal(0);
  /** The list on screen was filtered. */
  readonly filtered = signal(false);
  readonly stages = LeadStages;
  readonly stageLabels = LEAD_STAGE_LABELS;
  readonly filter = new FormGroup({
    stage: new FormControl<LeadStage | ''>('', { nonNullable: true }),
    q: new FormControl('', { nonNullable: true }),
    followUpDue: new FormControl(false, { nonNullable: true }),
  });
  private request = 0;
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.side.set(params.get('side') === 'Sent' ? 'Sent' : 'Received');
      void this.load(1);
    });
  }

  async load(page: number): Promise<void> {
    const side = this.side();
    const request = ++this.request; // only the newest answer counts
    const { stage, q, followUpDue } = this.filter.getRawValue();
    const filter = side === 'Received' ? { stage: stage || null, q, followUpDue } : null;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.inquiries.list(side, page, filter);
      if (request !== this.request) return;
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
      this.leadTools.set(result.leadTools);
      this.inquiryLimit.set(result.inquiryLimit);
      this.lockedCount.set(result.lockedCount);
      this.filtered.set(!!filter && (!!filter.stage || !!filter.q.trim() || filter.followUpDue));
    } catch (error: unknown) {
      if (request !== this.request) return;
      this.error.set(apiErrorMessage(error, 'Unable to load your inquiries.'));
    }
    this.loading.set(false);
  }
}

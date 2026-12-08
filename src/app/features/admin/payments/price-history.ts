import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { apiErrorMessage } from '../../../core/http/api-error';
import { PRICED_ITEM_LABELS, PricingChange } from '../../../core/payments/payments.models';
import { PaymentsService } from '../../../core/payments/payments.service';

/** Every change to something that is sold, newest first (REQUIREMENTS §10.9). The page calls `load(1)` after a change. */
@Component({
  selector: 'app-price-history',
  imports: [DatePipe],
  template: `
    <article class="panel" aria-labelledby="history-title">
      <div class="panel-header"><div><h2 id="history-title">Price history</h2><p>Every change to a promotion, plan, badge or advertising slot, newest first.</p></div></div>
      @if (error()) {
        <p class="alert table-alert" role="alert">{{ error() }}</p>
      } @else if (!items().length) {
        <p class="empty">No changes yet.</p>
      } @else {
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">Change</th><th scope="col">From</th><th scope="col">To</th><th scope="col">By</th></tr></thead>
            <tbody>
              @for (c of items(); track c.id) {
                <tr>
                  <td data-label="When">{{ c.createdAt | date: 'MMM d, y, h:mm a' : '+0800' }}</td>
                  <td data-label="What"><span class="name"><strong>{{ c.itemName }}</strong><small>{{ types[c.itemType] ?? c.itemType }}</small></span></td>
                  <td data-label="Change">{{ c.field }}</td>
                  <td data-label="From">{{ c.oldValue || '—' }}</td>
                  <td data-label="To">{{ c.newValue || '—' }}</td>
                  <td data-label="By">{{ c.changedByEmail || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (pages() > 1) {
          <nav class="pager" aria-label="Price history pages">
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() <= 1" (click)="load(page() - 1)">Previous</button>
            <span>Page {{ page() }} of {{ pages() }}</span>
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() >= pages()" (click)="load(page() + 1)">Next</button>
          </nav>
        }
      }
    </article>
  `,
  styleUrl: '../catalog/admin-catalog.scss',
  styles: `
    :host { display: block; margin-top: 20px; }
    .pager { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px; border-top: 1px solid var(--color-border); color: var(--color-muted); font-size: 13px; }
    .empty { margin: 0; padding: 20px; color: var(--color-muted); }
    td { overflow-wrap: anywhere; }
    .name small { white-space: nowrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriceHistory implements OnInit {
  private readonly payments = inject(PaymentsService);

  readonly types: Record<string, string | undefined> = PRICED_ITEM_LABELS;
  readonly items = signal<PricingChange[]>([]);
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly error = signal('');

  ngOnInit(): void {
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.error.set('');
    try {
      const result = await this.payments.pricingHistory(page);
      this.items.set(result.items);
      this.page.set(result.page);
      this.pages.set(Math.max(1, Math.ceil(result.totalCount / result.pageSize)));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the price history.'));
    }
  }
}

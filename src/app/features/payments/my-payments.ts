import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { formatPeso } from '../../core/listings/listings.models';
import { Payment, PAYMENT_STATUS_BADGES, PAYMENT_STATUS_LABELS } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** Billing history: the member's payments, newest first. */
@Component({
  selector: 'app-my-payments',
  imports: [DatePipe, RouterLink, AccountNav],
  template: `
    <div class="account-page">
      <header class="page-header">
        <p class="eyebrow">My account</p>
        <h1>Payments</h1>
        <p>What you paid for on EstateVero.</p>
      </header>
      <app-account-nav />

      @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
      @if (loading()) {
        <p class="hint" role="status">Loading…</p>
      } @else if (items().length) {
        <ul class="payment-list">
          @for (p of items(); track p.id) {
            <li class="panel">
              <a class="payment-row" [routerLink]="['/account/payments', p.id]">
                <span class="payment-main">
                  <strong>{{ p.description }}</strong>
                  @if (p.listingTitle) { <small>{{ p.listingTitle }}</small> }
                  <small>{{ p.createdAt | date: 'MMM d, y, h:mm a' : '+0800' }} · {{ p.reference }}</small>
                </span>
                <span class="payment-side"><strong>{{ peso(p.amount) }}</strong><span [class]="badges[p.status]">{{ labels[p.status] }}</span></span>
              </a>
            </li>
          }
        </ul>
        @if (totalPages() > 1) {
          <nav class="pager" aria-label="Pagination">
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() <= 1" (click)="load(page() - 1)">Previous</button>
            <span>Page {{ page() }} of {{ totalPages() }}</span>
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() >= totalPages()" (click)="load(page() + 1)">Next</button>
          </nav>
        }
      } @else if (!error()) {
        <p>No payments yet. Posting a property is free; you can promote a published one from <a routerLink="/account/listings">My listings</a> or get more places with a <a routerLink="/account/subscription">plan</a>.</p>
      }
    </div>
  `,
  styleUrl: './payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyPayments implements OnInit {
  private readonly payments = inject(PaymentsService);

  readonly peso = formatPeso;
  readonly labels = PAYMENT_STATUS_LABELS;
  readonly badges = PAYMENT_STATUS_BADGES;
  readonly items = signal<Payment[]>([]);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.payments.list(page);
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your payments.'));
    } finally {
      this.loading.set(false);
    }
  }
}

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../../core/http/api-error';
import { formatPeso } from '../../../core/listings/listings.models';
import { AdminPayment, methodLabel, PAYMENT_STATUS_BADGES, PAYMENT_STATUS_LABELS, PaymentStatus } from '../../../core/payments/payments.models';
import { PaymentsService } from '../../../core/payments/payments.service';

/** All payments, newest first. Read-only: the payment provider decides what is paid, and refunds are made in its dashboard. */
@Component({
  selector: 'app-admin-payments',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-payments.html',
  styleUrl: '../moderation/moderation.scss',
  styles: `
    .payment { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 14px 20px; }
    .total { margin: 0; padding: 12px 20px; border-bottom: 1px solid var(--color-border); font-size: 14px; }
    @media (max-width: 599px) {
      .payment { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 14px 16px; }
      .payment .row-side { grid-column: 1; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPayments implements OnInit {
  private readonly payments = inject(PaymentsService);

  readonly tabs: { label: string; status: PaymentStatus | null }[] = [
    { label: 'All', status: null },
    { label: 'Paid', status: 'Paid' },
    { label: 'Waiting', status: 'Pending' },
    { label: 'Not paid', status: 'Expired' },
    { label: 'Failed', status: 'Failed' },
  ];
  readonly peso = formatPeso;
  readonly method = methodLabel;
  readonly labels = PAYMENT_STATUS_LABELS;
  readonly badges = PAYMENT_STATUS_BADGES;

  readonly search = new FormControl('', { nonNullable: true });
  readonly status = signal<PaymentStatus | null>(null);
  readonly items = signal<AdminPayment[]>([]);
  readonly paidAmount = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(20);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    void this.load(1);
  }

  filter(status: PaymentStatus | null): void {
    this.status.set(status);
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.payments.adminPayments(page, this.status(), this.search.value.trim());
      this.items.set(result.items);
      this.paidAmount.set(result.paidAmount);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.items.set([]);
      this.error.set(apiErrorMessage(error, 'Unable to load the payments.'));
    } finally {
      this.loading.set(false);
    }
  }
}

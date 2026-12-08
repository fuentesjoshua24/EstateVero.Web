import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { formatPeso } from '../../core/listings/listings.models';
import { daysLabel, methodLabel, Payment, PAYMENT_STATUS_BADGES, PAYMENT_STATUS_LABELS, PLACEMENT_LABELS } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** One payment. The payment provider sends the member back here, paid or not, so a pending payment is checked right away. */
@Component({
  selector: 'app-payment',
  imports: [DatePipe, RouterLink, AccountNav],
  templateUrl: './payment.html',
  styleUrl: './payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentPage implements OnInit {
  private readonly payments = inject(PaymentsService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly method = methodLabel;
  readonly labels = PAYMENT_STATUS_LABELS;
  readonly badges = PAYMENT_STATUS_BADGES;
  readonly placements = PLACEMENT_LABELS;
  readonly payment = signal<Payment | null>(null);
  readonly loading = signal(true);
  readonly checking = signal(false);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    try {
      this.payment.set(await this.payments.get(this.id));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load this payment.', { 404: 'This payment was not found.' }));
    } finally {
      this.loading.set(false);
    }
    if (this.payment()?.status === 'Pending') await this.check();
  }

  async check(): Promise<void> {
    this.checking.set(true);
    this.error.set('');
    try {
      this.payment.set(await this.payments.refresh(this.id));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The payment could not be checked right now.'));
    } finally {
      this.checking.set(false);
    }
  }
}

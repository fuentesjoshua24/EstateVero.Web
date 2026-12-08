import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { formatPeso } from '../../core/listings/listings.models';
import { creditsLabel, daysLabel, featureLabels, MySubscription } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** The member's plan, what it allows, and buying a month of a plan (REQUIREMENTS §10.3). */
@Component({
  selector: 'app-subscription',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, AccountNav],
  templateUrl: './subscription.html',
  styleUrl: './payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionPage implements OnInit {
  private readonly payments = inject(PaymentsService);
  /** One per purchase, so a double click or a retry never opens a second checkout. */
  private idempotencyKey = crypto.randomUUID();

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly credits = creditsLabel;
  readonly mine = signal<MySubscription | null>(null);
  readonly free = computed(() => this.mine()?.plans.find((p) => p.isFree));
  readonly paid = computed(() => this.mine()?.plans.filter((p) => !p.isFree) ?? []);
  /** An inquiry limit is worth mentioning only when some plan has one. */
  readonly limited = computed(() => this.mine()?.plans.some((p) => p.features.inquiryLimit !== null) ?? false);
  readonly included = featureLabels;
  readonly choice = new FormControl('', { nonNullable: true });
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    this.choice.valueChanges.subscribe(() => (this.idempotencyKey = crypto.randomUUID()));
    try {
      this.mine.set(await this.payments.subscription());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your plan.'));
    } finally {
      this.loading.set(false);
    }
  }

  async buy(): Promise<void> {
    if (this.busy()) return;
    if (!this.choice.value) {
      this.error.set('Choose a plan first.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const checkout = await this.payments.subscribe(this.choice.value, this.idempotencyKey);
      this.payments.openCheckout(checkout.checkoutUrl);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The payment page could not be opened. You were not charged.'));
      // The API answered, so the next try is a new purchase. Without an answer it may have started: ask for the same one.
      if (error instanceof HttpErrorResponse && error.status !== 0) this.idempotencyKey = crypto.randomUUID();
    } finally {
      this.busy.set(false);
    }
  }
}

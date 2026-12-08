import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { formatPeso } from '../../core/listings/listings.models';
import { creditsLabel, daysLabel, PLACEMENT_LABELS, PromotionOffer } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** Choose a promotion for one listing, then pay on the payment provider's page (REQUIREMENTS §10.2). */
@Component({
  selector: 'app-promote',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, AccountNav],
  templateUrl: './promote.html',
  styleUrl: './payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Promote implements OnInit {
  private readonly payments = inject(PaymentsService);
  readonly listingId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  /** One per purchase, so a double click or a retry never opens a second checkout. */
  private idempotencyKey = crypto.randomUUID();

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly credits = creditsLabel;
  readonly placements = PLACEMENT_LABELS;
  readonly offer = signal<PromotionOffer | null>(null);
  readonly choice = new FormControl('', { nonNullable: true });
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  async ngOnInit(): Promise<void> {
    this.choice.valueChanges.subscribe(() => (this.idempotencyKey = crypto.randomUUID()));
    try {
      const offer = await this.payments.offer(this.listingId);
      this.offer.set(offer);
      this.choice.setValue(offer.packages[0]?.id ?? '');
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the promotions.', { 404: 'This listing was not found.' }));
    } finally {
      this.loading.set(false);
    }
  }

  async useCredit(creditsLeft: number): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      this.offer.set(await this.payments.useCredit(this.listingId, creditsLeft));
      this.message.set('Your listing is promoted. 1 credit was used.');
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The credit could not be used.'));
    } finally {
      this.busy.set(false);
    }
  }

  async buy(): Promise<void> {
    if (!this.choice.value || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const checkout = await this.payments.buy(this.listingId, this.choice.value, this.idempotencyKey);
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

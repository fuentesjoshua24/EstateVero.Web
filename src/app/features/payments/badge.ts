import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { BADGE_LABELS, formatPeso } from '../../core/listings/listings.models';
import { MyBadges } from '../../core/payments/payments.models';
import { PaymentsService } from '../../core/payments/payments.service';
import { AccountNav } from '../account/account-nav';

/** The seller's verified badge and buying a year of one (REQUIREMENTS §10.5). Only sellers who passed the checks can pay. */
@Component({
  selector: 'app-badge',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, AccountNav],
  template: `
    <div class="account-page">
      <p class="back"><a routerLink="/account/seller-profile">← Seller profile</a></p>
      <header class="page-header">
        <p class="eyebrow">My account</p>
        <h1>Verified badge</h1>
        <p>Shown on your listings and in the search results. Our team checks first; the payment alone never gives a badge.</p>
      </header>
      <app-account-nav />

      @if (loading()) {
        <p class="hint" role="status">Loading…</p>
      } @else if (mine(); as m) {
        <article class="panel" aria-labelledby="badge-title">
          <div class="panel-header"><div><h2 id="badge-title">Your badge now</h2></div></div>
          <div class="panel-body">
            @if (m.shown) {
              <p>Buyers see <span class="badge badge-success">✓ {{ labels[m.shown] }}</span></p>
            } @else {
              <p>Buyers see no badge on your listings.</p>
            }
            @if (m.badges.length) {
              <ul class="months">
                @for (b of m.badges; track b.id) {
                  <li>
                    <span class="payment-main">
                      <strong>{{ b.name }}</strong>
                      <small>{{ b.startsAt | date: 'MMM d, y' : '+0800' }} to {{ b.endsAt | date: 'MMM d, y' : '+0800' }}</small>
                      @if (b.hiddenReason) { <small>Not shown: {{ b.hiddenReason }}</small> }
                    </span>
                    <span class="payment-side">
                      <span [class]="b.hiddenReason ? 'badge badge-warning' : b.isRunning ? 'badge badge-success' : 'badge'">{{ b.hiddenReason ? 'Hidden' : b.isRunning ? 'Running' : 'Starts later' }}</span>
                      <a [routerLink]="['/account/payments', b.paymentId]" [attr.aria-label]="'Payment for ' + b.name + ' from ' + (b.startsAt | date: 'MMM d, y' : '+0800')">{{ peso(b.price) }}</a>
                    </span>
                  </li>
                }
              </ul>
            }
          </div>
        </article>

        @if (m.problem) { <p class="alert alert-warning">{{ m.problem }}</p> }
        @if (!m.offers.length) {
          <p>No badges are offered right now.</p>
        } @else {
          <form (submit)="$event.preventDefault(); buy()">
            <fieldset class="packages">
              <legend>Choose a badge</legend>
              @for (o of m.offers; track o.id) {
                <label class="package">
                  <input type="radio" name="badge" [value]="o.id" [formControl]="choice" [attr.disabled]="o.problem ? '' : null" />
                  <span class="package-main">
                    <strong>{{ o.name }}</strong>
                    @if (o.description) { <small>{{ o.description }}</small> }
                    @if (o.problem) { <span>{{ o.problem }}</span> }
                    @else if (o.startsAt) { <small>Starts on {{ o.startsAt | date: 'MMM d, y' : '+0800' }}, after the year you already paid for</small> }
                  </span>
                  <span class="package-price"><strong>{{ peso(o.yearlyPrice) }}</strong><small>1 year</small></span>
                </label>
              }
            </fieldset>
            <ul class="notes">
              <li>You pay for one year. Nothing renews automatically; we remind you before it ends.</li>
              <li>The badge is hidden while your license or agency is not verified, for example after it expires or you change its details. The paid year keeps running.</li>
              <li>If you have both badges, buyers see Verified agency.</li>
            </ul>
            @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
            <button class="btn btn-primary" type="submit" [disabled]="busy() || !!m.problem || !available()">{{ busy() ? 'Opening the payment page…' : 'Continue to payment' }}</button>
            <p class="hint">You pay on the secure page of PayMongo, our payment provider. EstateVero never sees your card or wallet details.</p>
          </form>
        }
      } @else {
        <p class="alert" role="alert">{{ error() }}</p>
      }
    </div>
  `,
  styleUrl: './payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgePage implements OnInit {
  private readonly payments = inject(PaymentsService);
  /** One per purchase, so a double click or a retry never opens a second checkout. */
  private idempotencyKey = crypto.randomUUID();

  readonly peso = formatPeso;
  readonly labels = BADGE_LABELS;
  readonly mine = signal<MyBadges | null>(null);
  readonly available = () => this.mine()?.offers.some((o) => !o.problem) ?? false;
  readonly choice = new FormControl('', { nonNullable: true });
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    this.choice.valueChanges.subscribe(() => (this.idempotencyKey = crypto.randomUUID()));
    try {
      this.mine.set(await this.payments.badges());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the badges.'));
    } finally {
      this.loading.set(false);
    }
  }

  async buy(): Promise<void> {
    if (this.busy()) return;
    if (!this.choice.value) {
      this.error.set('Choose a badge first.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const checkout = await this.payments.buyBadge(this.choice.value, this.idempotencyKey);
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

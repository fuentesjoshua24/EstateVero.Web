import { ChangeDetectionStrategy, Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { apiErrorMessage } from '../../../core/http/api-error';
import { BADGE_LABELS, formatPeso } from '../../../core/listings/listings.models';
import { AdminVerificationService } from '../../../core/payments/payments.models';
import { PaymentsService } from '../../../core/payments/payments.service';
import { PriceHistory } from './price-history';

/** Text, yearly price and sale of the two verified badges (REQUIREMENTS §10.5, §10.9). Each has its own checks, so none is added or deleted. */
@Component({
  selector: 'app-admin-badges',
  imports: [ReactiveFormsModule, PriceHistory],
  template: `
    <header class="page-header">
      <p class="eyebrow">Administration</p>
      <h1>Badges</h1>
      <p>Yearly badges for agents and agencies that passed the check in Agent verifications. Changes apply to new purchases and renewals.</p>
    </header>

    <article class="panel" aria-labelledby="badges-title">
      <div class="panel-header"><div><h2 id="badges-title">Badges and prices</h2><p>An inactive badge cannot be bought; years already paid for keep running.</p></div></div>
      @if (error()) { <p class="alert table-alert" role="alert">{{ error() }}</p> }
      @if (message()) { <p class="alert alert-success table-alert" role="status">{{ message() }}</p> }

      @if (editing(); as item) {
        <form class="editor" [formGroup]="form" (submit)="$event.preventDefault(); save(item.id)" novalidate>
          <h3>Edit “{{ labels[item.kind] }}”</h3>
          <div class="editor-row">
            <div class="form-field">
              <label for="badge-name">Name</label>
              <input id="badge-name" type="text" formControlName="name" maxlength="60" />
              @if (form.controls.name.touched && form.controls.name.invalid) { <p class="field-error">Enter 2 to 60 characters.</p> }
            </div>
            <div class="form-field">
              <label for="badge-price">Price per year (₱)</label>
              <input id="badge-price" type="number" formControlName="yearlyPrice" min="1" max="1000000" step="0.01" inputmode="decimal" />
              @if (form.controls.yearlyPrice.touched && form.controls.yearlyPrice.invalid) { <p class="field-error">Enter ₱1 to ₱1,000,000 with at most 2 decimals.</p> }
            </div>
          </div>
          <div class="form-field">
            <label for="badge-description">Description (optional)</label>
            <textarea id="badge-description" formControlName="description" maxlength="300" rows="2"></textarea>
          </div>
          <label class="checkbox-field"><input id="badge-active" type="checkbox" formControlName="isActive" /> Active (sellers can buy it)</label>
          <div class="actions">
            <button class="btn btn-primary" type="submit" [disabled]="busy()">Save badge</button>
            <button class="btn btn-secondary" type="button" (click)="editing.set(null)">Cancel</button>
          </div>
        </form>
      }

      @if (loading()) {
        <p class="empty" role="status">Loading…</p>
      } @else if (items().length) {
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Badge</th><th scope="col">Per year</th><th scope="col">Shown now</th><th scope="col">Paid years</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              @for (s of items(); track s.id) {
                <tr>
                  <td data-label="Badge"><span class="name"><strong>{{ s.name }}</strong><small>shows “{{ labels[s.kind] }}”</small></span></td>
                  <td data-label="Per year">{{ peso(s.yearlyPrice) }}</td>
                  <td data-label="Shown now">{{ s.shownCount }}</td>
                  <td data-label="Paid years">{{ s.purchaseCount }}</td>
                  <td data-label="Status">@if (s.isActive) { <span class="badge badge-success">Active</span> } @else { <span class="badge">Inactive</span> }</td>
                  <td class="actions-cell"><button class="link-button" type="button" (click)="edit(s)" [attr.aria-label]="'Edit ' + s.name">Edit</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </article>

    <app-price-history />
  `,
  styleUrl: '../catalog/admin-catalog.scss',
  styles: `
    .empty { margin: 0; padding: 20px; color: var(--color-muted); }
    .badge { white-space: nowrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBadges implements OnInit {
  private readonly payments = inject(PaymentsService);
  private readonly history = viewChild.required(PriceHistory);

  readonly peso = formatPeso;
  readonly labels = BADGE_LABELS;
  readonly items = signal<AdminVerificationService[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly editing = signal<AdminVerificationService | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/\S/)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }),
    yearlyPrice: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(1_000_000), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    await this.load();
    this.loading.set(false);
  }

  private async load(): Promise<void> {
    try {
      this.items.set(await this.payments.verificationServices());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the badges.'));
    }
  }

  edit(item: AdminVerificationService): void {
    this.error.set('');
    this.message.set('');
    this.form.reset({ ...item });
    this.editing.set(item);
  }

  async save(id: string): Promise<void> {
    const { yearlyPrice, name, description, isActive } = this.form.getRawValue();
    if (this.form.invalid || yearlyPrice === null) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.payments.saveVerificationService(id, { name: name.trim(), description: description.trim(), yearlyPrice, isActive });
      this.editing.set(null);
      this.message.set(`Saved "${saved.name}". New purchases and renewals use it from now on.`);
      await Promise.all([this.load(), this.history().load(1)]);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The badge could not be saved.'));
    } finally {
      this.busy.set(false);
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { apiErrorMessage } from '../../../core/http/api-error';
import { formatPeso } from '../../../core/listings/listings.models';
import { AdminSubscriptionPlan, daysLabel } from '../../../core/payments/payments.models';
import { PaymentsService } from '../../../core/payments/payments.service';
import { PriceHistory } from './price-history';

const whole = (min: number, max: number) => [Validators.required, Validators.min(min), Validators.max(max), Validators.pattern(/^\d+$/)];

/**
 * Subscription plans, their prices and limits (REQUIREMENTS §10.9). A change applies to new purchases and renewals only.
 * A plan somebody bought can only be deactivated, and the free plan always stays.
 */
@Component({
  selector: 'app-admin-plans',
  imports: [ReactiveFormsModule, PriceHistory],
  templateUrl: './admin-plans.html',
  styleUrl: '../catalog/admin-catalog.scss',
  styles: `
    .empty { margin: 0; padding: 20px; color: var(--color-muted); }
    td, .name, .name strong { overflow-wrap: break-word; }
    .badge { white-space: nowrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPlans implements OnInit {
  private readonly payments = inject(PaymentsService);
  private readonly history = viewChild.required(PriceHistory);

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly plans = signal<AdminSubscriptionPlan[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly busy = signal(false);
  readonly editing = signal<string | 'new' | null>(null);
  readonly editingFree = computed(() => this.plans().some((p) => p.isFree && p.id === this.editing()));
  readonly tools = (p: AdminSubscriptionPlan) =>
    [p.leadTools ? 'Lead tools' : '', p.analytics ? 'Analytics' : '', p.leadAnalytics ? 'Lead analytics' : ''].filter(Boolean).join(', ') || '—';
  readonly nextOrder = computed(() => (this.plans().at(-1)?.sortOrder ?? -1) + 1);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/\S/)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }),
    monthlyPrice: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(1_000_000), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    listingLimit: new FormControl<number | null>(null, whole(1, 10_000)),
    featuredCredits: new FormControl<number | null>(0, whole(0, 1_000)),
    featuredCreditDays: new FormControl<number | null>(7, whole(1, 365)),
    inquiryLimit: new FormControl<number | null>(null, [Validators.min(1), Validators.max(100_000), Validators.pattern(/^\d+$/)]),
    leadTools: new FormControl(false, { nonNullable: true }),
    analytics: new FormControl(false, { nonNullable: true }),
    leadAnalytics: new FormControl(false, { nonNullable: true }),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    await this.load();
    this.loading.set(false);
  }

  private async load(): Promise<void> {
    try {
      this.plans.set(await this.payments.plans());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the plans.'));
    }
  }

  edit(item: AdminSubscriptionPlan | null): void {
    this.error.set('');
    this.message.set('');
    this.editing.set(item?.id ?? 'new');
    this.form.reset(item ? { ...item } : { sortOrder: this.nextOrder(), isActive: true, featuredCredits: 0, featuredCreditDays: 7 });
    // The free plan has no price, credits or status to change: its fields are hidden and keep their values.
    const { monthlyPrice, featuredCredits, featuredCreditDays, isActive } = this.form.controls;
    for (const control of [monthlyPrice, featuredCredits, featuredCreditDays, isActive]) {
      if (item?.isFree) control.disable();
      else control.enable();
    }
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const editing = this.editing();
    const { monthlyPrice, listingLimit, featuredCredits, featuredCreditDays, ...rest } = this.form.getRawValue();
    if (monthlyPrice === null || listingLimit === null || featuredCredits === null || featuredCreditDays === null) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.payments.savePlan(editing === 'new' ? null : editing, {
        ...rest, monthlyPrice, listingLimit, featuredCredits, featuredCreditDays, name: rest.name.trim(), description: rest.description.trim(),
      });
      this.editing.set(null);
      this.message.set(saved.isFree
        ? `Saved "${saved.name}". It applies to every member without a bigger plan from now on.`
        : `Saved "${saved.name}". New purchases and renewals use it from now on.`);
      await Promise.all([this.load(), this.history().load(1)]);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The plan could not be saved.'));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(item: AdminSubscriptionPlan): Promise<void> {
    if (!confirm(`Delete the unused plan "${item.name}"? This cannot be undone.`)) return;
    this.error.set('');
    this.message.set('');
    try {
      await this.payments.deletePlan(item.id);
      if (this.editing() === item.id) this.editing.set(null);
      this.message.set(`Deleted "${item.name}".`);
      await Promise.all([this.load(), this.history().load(1)]);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The plan could not be deleted.'));
    }
  }
}

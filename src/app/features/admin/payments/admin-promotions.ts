import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { apiErrorMessage } from '../../../core/http/api-error';
import { formatPeso } from '../../../core/listings/listings.models';
import { AdminPromotionPackage, daysLabel, PLACEMENT_LABELS, PromotionPlacement } from '../../../core/payments/payments.models';
import { PaymentsService } from '../../../core/payments/payments.service';
import { PriceHistory } from './price-history';

/**
 * Promotion packages and their prices (REQUIREMENTS §10.9). A change applies to new purchases only. A package
 * somebody bought can only be deactivated.
 */
@Component({
  selector: 'app-admin-promotions',
  imports: [ReactiveFormsModule, PriceHistory],
  templateUrl: './admin-promotions.html',
  styleUrl: '../catalog/admin-catalog.scss',
  styles: `
    .empty { margin: 0; padding: 20px; color: var(--color-muted); }
    td { overflow-wrap: anywhere; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPromotions implements OnInit {
  private readonly payments = inject(PaymentsService);
  private readonly history = viewChild.required(PriceHistory);

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly placements = PLACEMENT_LABELS;
  readonly placementOptions = Object.keys(PLACEMENT_LABELS) as PromotionPlacement[];

  readonly packages = signal<AdminPromotionPackage[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly busy = signal(false);
  readonly editing = signal<string | 'new' | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/\S/)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }),
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(1_000_000), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    durationDays: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(365), Validators.pattern(/^\d+$/)]),
    placement: new FormControl<PromotionPlacement>('Search', { nonNullable: true }),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  readonly nextOrder = computed(() => (this.packages().at(-1)?.sortOrder ?? -1) + 1);

  async ngOnInit(): Promise<void> {
    await this.loadPackages();
    this.loading.set(false);
  }

  private async loadPackages(): Promise<void> {
    try {
      this.packages.set(await this.payments.packages());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the promotions.'));
    }
  }

  edit(item: AdminPromotionPackage | null): void {
    this.error.set('');
    this.message.set('');
    this.editing.set(item?.id ?? 'new');
    this.form.reset(item ? { ...item } : { sortOrder: this.nextOrder(), isActive: true });
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const editing = this.editing();
    const { price, durationDays, ...rest } = this.form.getRawValue();
    if (price === null || durationDays === null) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.payments.savePackage(editing === 'new' ? null : editing, {
        ...rest, price, durationDays, name: rest.name.trim(), description: rest.description.trim(),
      });
      this.editing.set(null);
      this.message.set(`Saved "${saved.name}". New purchases use it from now on.`);
      await Promise.all([this.loadPackages(), this.history().load(1)]);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The promotion could not be saved.'));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(item: AdminPromotionPackage): Promise<void> {
    if (!confirm(`Delete the unused promotion "${item.name}"? This cannot be undone.`)) return;
    this.error.set('');
    this.message.set('');
    try {
      await this.payments.deletePackage(item.id);
      if (this.editing() === item.id) this.editing.set(null);
      this.message.set(`Deleted "${item.name}".`);
      await Promise.all([this.loadPackages(), this.history().load(1)]);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The promotion could not be deleted.'));
    }
  }
}

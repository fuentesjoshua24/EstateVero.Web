import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AD_PLACEMENT_LABELS, AdPlacement, AdPlacements, AdSlot } from '../../../core/advertising/advertising.models';
import { AdvertisingService } from '../../../core/advertising/advertising.service';
import { apiErrorMessage } from '../../../core/http/api-error';
import { formatPeso } from '../../../core/listings/listings.models';
import { daysLabel } from '../../../core/payments/payments.models';

/** Advertising slots and their prices (REQUIREMENTS §10.9). Campaigns keep the price and days they were entered with. */
@Component({
  selector: 'app-ad-slots',
  imports: [ReactiveFormsModule],
  template: `
    <article class="panel" aria-labelledby="slots-title">
      <div class="panel-header">
        <div><h2 id="slots-title">Slots and prices</h2><p>A change applies to new campaigns. A slot with campaigns cannot be deleted; deactivate it instead.</p></div>
        <button class="btn btn-secondary btn-sm" type="button" (click)="edit(null)">Add slot</button>
      </div>
      @if (error()) { <p class="alert table-alert" role="alert">{{ error() }}</p> }
      @if (message()) { <p class="alert alert-success table-alert" role="status">{{ message() }}</p> }

      @if (editing(); as id) {
        <form class="editor" [formGroup]="form" (submit)="$event.preventDefault(); save()" novalidate>
          <h3>{{ id === 'new' ? 'New slot' : 'Edit slot' }}</h3>
          <div class="editor-row">
            <div class="form-field">
              <label for="slot-name">Name</label>
              <input id="slot-name" type="text" formControlName="name" maxlength="60" />
              @if (form.controls.name.touched && form.controls.name.invalid) { <p class="field-error">Enter 2 to 60 characters.</p> }
            </div>
            <div class="form-field">
              <label for="slot-placement">Place</label>
              <select id="slot-placement" formControlName="placement">@for (p of placements; track p) { <option [value]="p">{{ labels[p] }}</option> }</select>
            </div>
          </div>
          <div class="editor-row">
            <div class="form-field">
              <label for="slot-price">Price (₱)</label>
              <input id="slot-price" type="number" formControlName="price" min="1" max="1000000" step="0.01" inputmode="decimal" />
              @if (form.controls.price.touched && form.controls.price.invalid) { <p class="field-error">Enter ₱1 to ₱1,000,000 with at most 2 decimals.</p> }
            </div>
            <div class="form-field">
              <label for="slot-days">Days</label>
              <input id="slot-days" type="number" formControlName="durationDays" min="1" max="365" inputmode="numeric" />
              @if (form.controls.durationDays.touched && form.controls.durationDays.invalid) { <p class="field-error">Enter 1 to 365 whole days.</p> }
            </div>
            <div class="form-field narrow">
              <label for="slot-order">Order</label>
              <input id="slot-order" type="number" formControlName="sortOrder" min="0" max="10000" />
            </div>
          </div>
          <label class="checkbox-field"><input id="slot-active" type="checkbox" formControlName="isActive" /> Active (can be chosen for new campaigns)</label>
          <div class="actions">
            <button class="btn btn-primary" type="submit" [disabled]="busy()">Save slot</button>
            <button class="btn btn-secondary" type="button" (click)="editing.set(null)">Cancel</button>
          </div>
        </form>
      }

      @if (slots().length) {
        <div class="table-wrap">
          <table>
            <thead><tr><th scope="col">Name</th><th scope="col">Place</th><th scope="col">Price</th><th scope="col">Length</th><th scope="col">Campaigns</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              @for (s of slots(); track s.id) {
                <tr>
                  <td data-label="Name"><span class="name"><strong>{{ s.name }}</strong><small>order {{ s.sortOrder }}</small></span></td>
                  <td data-label="Place">{{ labels[s.placement] }}</td>
                  <td data-label="Price">{{ peso(s.price) }}</td>
                  <td data-label="Length">{{ days(s.durationDays) }}</td>
                  <td data-label="Campaigns">{{ s.campaignCount }}</td>
                  <td data-label="Status">@if (s.isActive) { <span class="badge badge-success">Active</span> } @else { <span class="badge">Inactive</span> }</td>
                  <td class="actions-cell">
                    <button class="link-button" type="button" (click)="edit(s)" [attr.aria-label]="'Edit slot ' + s.name">Edit</button>
                    @if (!s.campaignCount) { <button class="link-button danger" type="button" (click)="remove(s)" [attr.aria-label]="'Delete slot ' + s.name">Delete</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </article>
  `,
  styleUrl: '../catalog/admin-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdSlots {
  private readonly ads = inject(AdvertisingService);

  readonly slots = input.required<AdSlot[]>();
  readonly changed = output<void>();

  readonly peso = formatPeso;
  readonly days = daysLabel;
  readonly labels = AD_PLACEMENT_LABELS;
  readonly placements = AdPlacements;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly editing = signal<string | 'new' | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/\S/)] }),
    placement: new FormControl<AdPlacement>('Homepage', { nonNullable: true }),
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(1_000_000), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    durationDays: new FormControl<number | null>(30, [Validators.required, Validators.min(1), Validators.max(365), Validators.pattern(/^\d+$/)]),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  edit(item: AdSlot | null): void {
    this.error.set('');
    this.message.set('');
    this.form.reset(item ? { ...item } : { durationDays: 30, sortOrder: (this.slots().at(-1)?.sortOrder ?? -1) + 1 });
    this.editing.set(item?.id ?? 'new');
  }

  async save(): Promise<void> {
    const { price, durationDays, name, ...rest } = this.form.getRawValue();
    if (this.form.invalid || price === null || durationDays === null) {
      this.form.markAllAsTouched();
      return;
    }
    const id = this.editing();
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.ads.saveSlot(id === 'new' ? null : id, { ...rest, name: name.trim(), price, durationDays });
      this.editing.set(null);
      this.message.set(`Saved "${saved.name}". New campaigns use it from now on.`);
      this.changed.emit();
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The slot could not be saved.'));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(item: AdSlot): Promise<void> {
    if (!confirm(`Delete the unused slot "${item.name}"? This cannot be undone.`)) return;
    this.error.set('');
    this.message.set('');
    try {
      await this.ads.deleteSlot(item.id);
      if (this.editing() === item.id) this.editing.set(null);
      this.message.set(`Deleted "${item.name}".`);
      this.changed.emit();
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The slot could not be deleted.'));
    }
  }
}

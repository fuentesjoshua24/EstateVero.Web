import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AD_PLACEMENT_LABELS,
  AD_STATE_BADGES,
  AD_STATE_LABELS,
  AdminAdvertisement,
  AdSlot,
  AdState,
  AdStates,
} from '../../../core/advertising/advertising.models';
import { AdvertisingService } from '../../../core/advertising/advertising.service';
import { apiErrorMessage } from '../../../core/http/api-error';
import { formatPeso, mediaUrl } from '../../../core/listings/listings.models';
import { daysLabel } from '../../../core/payments/payments.models';
import { PriceHistory } from '../payments/price-history';
import { AdSlots } from './ad-slots';

const text = (min: number, max: number) =>
  new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(min), Validators.maxLength(max), Validators.pattern(/\S/)] });

/**
 * Campaigns of companies that advertise on the site (REQUIREMENTS §10.4). Advertisers have no account: an administrator enters
 * the campaign and records the payment they received, and only then does the API show it.
 */
@Component({
  selector: 'app-admin-advertising',
  imports: [DatePipe, ReactiveFormsModule, AdSlots, PriceHistory],
  templateUrl: './admin-advertising.html',
  styleUrl: '../catalog/admin-catalog.scss',
  styles: `
    .empty { margin: 0; padding: 20px; color: var(--color-muted); }
    .toolbar { display: flex; padding: 14px 20px 0; }
    .campaigns { margin: 0; padding: 0; list-style: none; }
    .campaigns li { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 16px 20px; border-top: 1px solid var(--color-border); font-size: 14px; }
    .campaigns li:first-child { border-top: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: 8px 16px; }
    .top .name { flex: 1 1 220px; min-width: 0; overflow-wrap: anywhere; }
    .campaigns p { margin: 0; overflow-wrap: anywhere; }
    .muted { color: var(--color-muted); font-size: 13px; }
    .campaigns img { max-width: 220px; max-height: 120px; border: 1px solid var(--color-border); border-radius: var(--radius); object-fit: cover; }
    .links { display: flex; flex-wrap: wrap; gap: 6px 16px; }
    .pay { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
    .pay .form-field { flex: 1 1 200px; min-width: 0; }
    .pager { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px; border-top: 1px solid var(--color-border); color: var(--color-muted); font-size: 13px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAdvertising implements OnInit {
  private readonly ads = inject(AdvertisingService);
  private readonly history = viewChild.required(PriceHistory);

  readonly peso = formatPeso;
  readonly media = mediaUrl;
  readonly days = daysLabel;
  readonly placements = AD_PLACEMENT_LABELS;
  readonly stateLabels = AD_STATE_LABELS;
  readonly stateBadges = AD_STATE_BADGES;
  readonly states = AdStates;

  readonly slots = signal<AdSlot[]>([]);
  readonly items = signal<AdminAdvertisement[]>([]);
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly state = new FormControl<AdState | ''>('', { nonNullable: true });
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly editing = signal<AdminAdvertisement | 'new' | null>(null);
  readonly edited = computed(() => {
    const e = this.editing();
    return e === 'new' ? null : e;
  });
  /** Slots that can be chosen: the active ones, and the one the campaign already has. */
  readonly choices = computed(() => this.slots().filter((s) => s.isActive || s.id === this.edited()?.slotId));
  /** The campaign whose payment is being recorded. */
  readonly paying = signal<string | null>(null);
  readonly reference = text(2, 100);
  readonly form = new FormGroup({
    slotId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    advertiserName: text(2, 100),
    contactEmail: new FormControl('', { nonNullable: true, validators: [Validators.email, Validators.maxLength(254)] }),
    headline: text(2, 80),
    body: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    linkUrl: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(500), Validators.pattern(/^\s*https:\/\/[^\s/]+\.[^\s]+$/i)] }),
    startsOn: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    isPaused: new FormControl(false, { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadSlots(), this.load(1)]);
  }

  async loadSlots(): Promise<void> {
    try {
      this.slots.set(await this.ads.slots());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the slots.'));
    }
  }

  async slotsChanged(): Promise<void> {
    await Promise.all([this.loadSlots(), this.history().load(1)]);
  }

  async load(page: number): Promise<void> {
    const state = this.state.value;
    try {
      const result = await this.ads.list(page, state || null);
      if (state !== this.state.value) return; // another filter was chosen meanwhile
      this.items.set(result.items);
      this.page.set(result.page);
      this.pages.set(Math.max(1, Math.ceil(result.totalCount / result.pageSize)));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the campaigns.'));
    }
    this.loading.set(false);
  }

  edit(item: AdminAdvertisement | null): void {
    this.error.set('');
    this.message.set('');
    this.paying.set(null);
    this.editing.set(item ?? 'new');
    this.form.reset(item ? { ...item, contactEmail: item.contactEmail ?? '' } : {});
    const { slotId, startsOn } = this.form.controls;
    // The API refuses these changes; hidden values are still sent as they are.
    if (item?.paidAt) slotId.disable();
    else slotId.enable();
    if (item?.paidAt && new Date(item.startsAt).getTime() <= Date.now()) startsOn.disable();
    else startsOn.enable();
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const saved = await this.run(
      () => this.ads.save(this.edited()?.id ?? null, {
        slotId: v.slotId, advertiserName: v.advertiserName.trim(), contactEmail: v.contactEmail.trim() || null, headline: v.headline.trim(),
        body: v.body.trim(), linkUrl: v.linkUrl.trim(), startsOn: v.startsOn, isPaused: v.isPaused,
      }),
      (ad) => `Saved "${ad.headline}".${ad.paidAt ? '' : ' It is shown once you record the payment.'}`,
      'The campaign could not be saved.',
    );
    if (saved) this.editing.set(null);
  }

  openPayment(item: AdminAdvertisement): void {
    this.reference.reset('');
    this.error.set('');
    this.message.set('');
    this.paying.set(item.id);
  }

  async recordPayment(item: AdminAdvertisement): Promise<void> {
    this.reference.markAsTouched();
    if (this.reference.invalid) return;
    const done = await this.run(
      () => this.ads.recordPayment(item.id, this.reference.value.trim()),
      (ad) => `Payment recorded. "${ad.headline}" is ${ad.state === 'Running' ? 'shown now' : AD_STATE_LABELS[ad.state].toLowerCase()}.`,
      'The payment could not be recorded.',
    );
    if (done) this.paying.set(null);
  }

  async setImage(item: AdminAdvertisement, picker: HTMLInputElement): Promise<void> {
    const file = picker.files?.[0];
    if (!file) return;
    await this.run(() => this.ads.setImage(item.id, file), (ad) => `Image of "${ad.headline}" saved.`, 'The image could not be uploaded.');
    picker.value = '';
  }

  async removeImage(item: AdminAdvertisement): Promise<void> {
    await this.run(() => this.ads.removeImage(item.id), (ad) => `Image of "${ad.headline}" removed.`, 'The image could not be removed.');
  }

  async remove(item: AdminAdvertisement): Promise<void> {
    if (!confirm(`Delete the unpaid campaign "${item.headline}"? This cannot be undone.`)) return;
    await this.run(() => this.ads.delete(item.id), () => `Deleted "${item.headline}".`, 'The campaign could not be deleted.');
    if (this.edited()?.id === item.id) this.editing.set(null);
  }

  /** One change at a time, then the list and the slot counts are read again. */
  private async run<T>(action: () => Promise<T>, done: (result: T) => string, failed: string): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      this.message.set(done(await action()));
      await Promise.all([this.load(this.page()), this.loadSlots()]);
      return true;
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, failed));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}

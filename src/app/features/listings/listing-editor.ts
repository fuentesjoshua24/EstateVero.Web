import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import {
  Amenity,
  Category,
  Furnishing,
  FURNISHING_LABELS,
  Furnishings,
  ListingDetail,
  ListingFields,
  ListingImage,
  ListingImageKind,
  ListingType,
  mediaUrl,
  MissingItem,
  STATUS_BADGES,
  STATUS_LABELS,
  TITLE_STATUS_LABELS,
  TitleStatus,
  TitleStatuses,
} from '../../core/listings/listings.models';
import { listingLimitReached, ListingsService, profileIncomplete } from '../../core/listings/listings.service';
import { LocationMap, MapPoint } from '../../shared/map/location-map';

const optionalText = (max: number) => new FormControl('', { nonNullable: true, validators: [Validators.maxLength(max)] });
const num = (min: number, max: number) => new FormControl<number | null>(null, { validators: [Validators.min(min), Validators.max(max)] });

/**
 * Create and edit a listing (REQUIREMENTS §5, §6.2). Drafts can be saved incomplete; the API's submission checklist
 * says what is left. Which specifications are required comes from the category's flags. Pending and approved
 * listings are read-only until withdrawn; archived ones until restored.
 */
@Component({
  selector: 'app-listing-editor',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, LocationMap],
  templateUrl: './listing-editor.html',
  styleUrl: './listings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListingEditor implements OnInit {
  private readonly listings = inject(ListingsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly furnishings = Furnishings;
  readonly furnishingLabels = FURNISHING_LABELS;
  readonly titleStatuses = TitleStatuses;
  readonly titleStatusLabels = TITLE_STATUS_LABELS;
  readonly statusLabels = STATUS_LABELS;
  readonly statusBadges = STATUS_BADGES;
  readonly media = mediaUrl;

  readonly categories = signal<Category[]>([]);
  readonly amenities = signal<Amenity[]>([]);
  readonly listing = signal<ListingDetail | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  /** The error that says the plan has no free place; the page then links to the plans. */
  private readonly limitError = signal('');
  readonly limitReached = computed(() => !!this.error() && this.error() === this.limitError());
  readonly message = signal('');
  readonly imageError = signal('');
  readonly missing = signal<MissingItem[] | null>(null);
  readonly selectedAmenities = signal<ReadonlySet<string>>(new Set());
  readonly uploadKind = signal<ListingImageKind>('Photo');
  readonly declared = signal(false);

  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5), Validators.maxLength(100), Validators.pattern(/\S/)] }),
    description: optionalText(5000),
    categoryId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    listingType: new FormControl<ListingType>('ForSale', { nonNullable: true }),
    price: num(1, 100_000_000_000),
    priceNegotiable: new FormControl(false, { nonNullable: true }),
    securityDepositMonths: num(0, 24),
    advancePaymentMonths: num(0, 24),
    minimumLeaseMonths: num(1, 120),
    associationDuesMonthly: num(0, 10_000_000),
    streetAddress: optionalText(200),
    barangay: optionalText(100),
    city: optionalText(100),
    province: optionalText(100),
    subdivisionName: optionalText(150),
    hideExactAddress: new FormControl(false, { nonNullable: true }),
    latitude: num(4, 21.5),
    longitude: num(116, 127),
    bedrooms: num(0, 100),
    bathrooms: num(0, 100),
    floorAreaSqm: num(1, 1_000_000),
    lotAreaSqm: num(1, 100_000_000),
    parkingSpaces: num(0, 1000),
    floorLevel: optionalText(20),
    furnishing: new FormControl<Furnishing | ''>('', { nonNullable: true }),
    yearBuilt: num(1800, 2100),
    availableFrom: new FormControl('', { nonNullable: true }),
    titleStatus: new FormControl<TitleStatus | ''>('', { nonNullable: true }),
    videoUrl: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300), Validators.pattern(/^(https:\/\/\S+)?$/)] }),
  });

  readonly categoryId = signal('');
  readonly listingType = signal<ListingType>('ForSale');
  readonly category = computed(() => this.categories().find((c) => c.id === this.categoryId()) ?? null);
  readonly isRent = computed(() => this.listingType() === 'ForRent');
  readonly isNew = computed(() => this.listing() === null);
  readonly canEdit = computed(() => this.listing()?.canEdit ?? true);
  readonly photos = computed(() => this.listing()?.images ?? []);

  private readonly latitude = toSignal(this.form.controls.latitude.valueChanges, { initialValue: null });
  private readonly longitude = toSignal(this.form.controls.longitude.valueChanges, { initialValue: null });
  /** The typed or chosen coordinates, once both are usable. */
  readonly pin = computed<MapPoint | null>(() => {
    const latitude = this.latitude();
    const longitude = this.longitude();
    const usable = latitude !== null && longitude !== null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
    return usable ? { latitude, longitude } : null;
  });

  constructor() {
    this.form.controls.categoryId.valueChanges.subscribe((v) => this.categoryId.set(v));
    this.form.controls.listingType.valueChanges.subscribe((v) => this.listingType.set(v));
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    try {
      const [categories, amenities, listing] = await Promise.all([
        this.listings.categories(),
        this.listings.amenities(),
        id ? this.listings.get(id) : Promise.resolve(null),
      ]);
      this.categories.set(categories);
      this.amenities.set(amenities);
      if (listing) this.show(listing);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the listing.', { 404: 'Listing not found.' }));
    } finally {
      this.loading.set(false);
    }
  }

  toggleAmenity(id: string, checked: boolean): void {
    const next = new Set(this.selectedAmenities());
    if (checked) next.add(id);
    else next.delete(id);
    this.selectedAmenities.set(next);
    this.form.markAsDirty();
  }

  /** Saves the draft. Returns false when it could not be saved. */
  async save(showMessage = true): Promise<boolean> {
    this.form.markAllAsTouched();
    this.error.set('');
    this.message.set('');
    this.missing.set(null);
    if (this.form.invalid) {
      this.error.set('Check the highlighted fields.');
      return false;
    }
    this.saving.set(true);
    try {
      const current = this.listing();
      const saved = current ? await this.listings.update(current.id, this.fields()) : await this.listings.create(this.fields());
      if (!current) {
        await this.router.navigate(['/account/listings', saved.id], { replaceUrl: true });
        return true;
      }
      this.show(saved);
      if (showMessage) this.message.set('Draft saved.');
      return true;
    } catch (error: unknown) {
      const missing = profileIncomplete(error);
      if (missing) this.missing.set(missing);
      else this.error.set(apiErrorMessage(error, 'Unable to save the listing.'));
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async submit(): Promise<void> {
    const current = this.listing();
    if (!current) return;
    if (!this.declared()) {
      this.error.set('Confirm the ownership declaration to submit.');
      return;
    }
    if (this.form.dirty && !(await this.save(false))) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      this.show(await this.listings.submit(current.id, true));
      this.declared.set(false);
      this.message.set('Submitted. An administrator will review your listing; we will notify you of the decision.');
    } catch (error: unknown) {
      const missing = profileIncomplete(error);
      if (missing) this.missing.set(missing);
      else this.fail(error, 'Unable to submit the listing.');
    } finally {
      this.busy.set(false);
    }
  }

  async transition(action: 'withdraw' | 'archive' | 'restore' | 'resume'): Promise<void> {
    const current = this.listing();
    if (!current) return;
    const prompts = {
      withdraw: current.status === 'Approved'
        ? 'Withdraw this listing to edit it? It leaves the public site until it is approved again.'
        : 'Withdraw this listing from review to edit it?',
      archive: 'Archive this listing? It will be hidden until you restore it.',
      restore: '',
      resume: '',
    };
    if (prompts[action] && !confirm(prompts[action])) return;
    await this.run(async () => this.show(await this.listings.transition(current.id, action)), 'Unable to update the listing.');
  }

  async remove(): Promise<void> {
    const current = this.listing();
    if (!current || !confirm('Delete this draft and its photos? This cannot be undone.')) return;
    await this.run(async () => {
      await this.listings.delete(current.id);
      await this.router.navigate(['/account/listings'], { replaceUrl: true });
    }, 'Unable to delete the listing.');
  }

  // ---- Images ----

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    const current = this.listing();
    if (!current || !files.length) return;
    this.uploading.set(true);
    this.imageError.set('');
    try {
      for (const file of files) {
        this.listing.set(await this.listings.uploadImage(current.id, file, this.uploadKind()));
      }
    } catch (error: unknown) {
      this.imageError.set(apiErrorMessage(error, 'Unable to upload the image.'));
    } finally {
      input.value = '';
      this.uploading.set(false);
    }
  }

  async makeCover(image: ListingImage): Promise<void> {
    const current = this.listing();
    if (current) await this.imageAction(() => this.listings.setCover(current.id, image.id));
  }

  async move(image: ListingImage, step: -1 | 1): Promise<void> {
    const current = this.listing();
    if (!current) return;
    const ids = current.images.map((i) => i.id);
    const from = ids.indexOf(image.id);
    const to = from + step;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    await this.imageAction(() => this.listings.reorderImages(current.id, ids));
  }

  async deleteImage(image: ListingImage): Promise<void> {
    const current = this.listing();
    if (!current || !confirm('Delete this image?')) return;
    await this.imageAction(() => this.listings.deleteImage(current.id, image.id));
  }

  placePin(point: MapPoint): void {
    this.form.patchValue(point);
    this.form.controls.latitude.markAsTouched();
    this.form.controls.longitude.markAsTouched();
    this.form.markAsDirty();
  }

  invalid(name: keyof ListingEditor['form']['controls']): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  private async imageAction(action: () => Promise<ListingDetail>): Promise<void> {
    this.uploading.set(true);
    this.imageError.set('');
    try {
      this.listing.set(await action());
    } catch (error: unknown) {
      this.imageError.set(apiErrorMessage(error, 'Unable to update the images.'));
    } finally {
      this.uploading.set(false);
    }
  }

  private async run(action: () => Promise<void>, fallback: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await action();
    } catch (error: unknown) {
      this.fail(error, fallback);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(error: unknown, fallback: string): void {
    const message = apiErrorMessage(error, fallback);
    this.error.set(message);
    this.limitError.set(listingLimitReached(error) ? message : '');
  }

  private show(listing: ListingDetail): void {
    this.listing.set(listing);
    this.form.reset({
      title: listing.title,
      description: listing.description ?? '',
      categoryId: listing.categoryId,
      listingType: listing.listingType,
      price: listing.price,
      priceNegotiable: listing.priceNegotiable,
      securityDepositMonths: listing.securityDepositMonths,
      advancePaymentMonths: listing.advancePaymentMonths,
      minimumLeaseMonths: listing.minimumLeaseMonths,
      associationDuesMonthly: listing.associationDuesMonthly,
      streetAddress: listing.streetAddress ?? '',
      barangay: listing.barangay ?? '',
      city: listing.city ?? '',
      province: listing.province ?? '',
      subdivisionName: listing.subdivisionName ?? '',
      hideExactAddress: listing.hideExactAddress,
      latitude: listing.latitude,
      longitude: listing.longitude,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      floorAreaSqm: listing.floorAreaSqm,
      lotAreaSqm: listing.lotAreaSqm,
      parkingSpaces: listing.parkingSpaces,
      floorLevel: listing.floorLevel ?? '',
      furnishing: listing.furnishing ?? '',
      yearBuilt: listing.yearBuilt,
      availableFrom: listing.availableFrom ?? '',
      titleStatus: listing.titleStatus ?? '',
      videoUrl: listing.videoUrl ?? '',
    });
    this.categoryId.set(listing.categoryId);
    this.listingType.set(listing.listingType);
    this.selectedAmenities.set(new Set(listing.amenityIds));
    if (listing.canEdit) this.form.enable({ emitEvent: false });
    else this.form.disable({ emitEvent: false });
  }

  private fields(): ListingFields {
    const v = this.form.getRawValue();
    const rent = v.listingType === 'ForRent';
    const clean = (s: string) => (s.trim() ? s.trim() : null);
    return {
      title: v.title.trim(),
      description: clean(v.description),
      categoryId: v.categoryId,
      listingType: v.listingType,
      price: v.price,
      priceNegotiable: v.priceNegotiable,
      securityDepositMonths: rent ? v.securityDepositMonths : null,
      advancePaymentMonths: rent ? v.advancePaymentMonths : null,
      minimumLeaseMonths: rent ? v.minimumLeaseMonths : null,
      associationDuesMonthly: v.associationDuesMonthly,
      streetAddress: clean(v.streetAddress),
      barangay: clean(v.barangay),
      city: clean(v.city),
      province: clean(v.province),
      subdivisionName: clean(v.subdivisionName),
      hideExactAddress: v.hideExactAddress,
      latitude: v.latitude,
      longitude: v.longitude,
      bedrooms: v.bedrooms,
      bathrooms: v.bathrooms,
      floorAreaSqm: v.floorAreaSqm,
      lotAreaSqm: v.lotAreaSqm,
      parkingSpaces: v.parkingSpaces,
      floorLevel: clean(v.floorLevel),
      furnishing: v.furnishing || null,
      yearBuilt: v.yearBuilt,
      availableFrom: v.availableFrom || null,
      titleStatus: rent ? null : v.titleStatus || null,
      videoUrl: clean(v.videoUrl),
      amenityIds: [...this.selectedAmenities()],
    };
  }
}

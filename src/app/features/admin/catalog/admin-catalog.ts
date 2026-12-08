import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ModerationService } from '../../../core/admin/moderation.service';
import { AdminAmenity, AdminCategory } from '../../../core/admin/moderation.models';
import { apiErrorMessage } from '../../../core/http/api-error';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const name = () => new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/\S/)] });
const order = () => new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] });

/**
 * Categories and amenities (REQUIREMENTS §3, §8). A category's "requires" flags decide which specifications a
 * listing must fill in. Anything in use can only be deactivated: existing listings keep it, new ones cannot pick it.
 */
@Component({
  selector: 'app-admin-catalog',
  imports: [ReactiveFormsModule],
  templateUrl: './admin-catalog.html',
  styleUrl: './admin-catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCatalog implements OnInit {
  private readonly moderation = inject(ModerationService);

  readonly categories = signal<AdminCategory[]>([]);
  readonly amenities = signal<AdminAmenity[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly categoryEditing = signal<string | 'new' | null>(null);
  readonly categoryError = signal('');
  readonly categoryMessage = signal('');
  readonly categoryBusy = signal(false);
  readonly categoryForm = new FormGroup({
    name: name(),
    slug: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(60), Validators.pattern(SLUG)] }),
    sortOrder: order(),
    isActive: new FormControl(true, { nonNullable: true }),
    requiresBedrooms: new FormControl(false, { nonNullable: true }),
    requiresBathrooms: new FormControl(false, { nonNullable: true }),
    requiresFloorArea: new FormControl(false, { nonNullable: true }),
    requiresLotArea: new FormControl(false, { nonNullable: true }),
  });

  readonly amenityEditing = signal<string | 'new' | null>(null);
  readonly amenityError = signal('');
  readonly amenityMessage = signal('');
  readonly amenityBusy = signal(false);
  readonly amenityForm = new FormGroup({
    name: name(),
    sortOrder: order(),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  async ngOnInit(): Promise<void> {
    try {
      const [categories, amenities] = await Promise.all([this.moderation.categories(), this.moderation.amenities()]);
      this.categories.set(categories);
      this.amenities.set(amenities);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load categories and amenities.'));
    } finally {
      this.loading.set(false);
    }
  }

  required(c: AdminCategory): string {
    const parts = [
      c.requiresBedrooms && 'bedrooms',
      c.requiresBathrooms && 'bathrooms',
      c.requiresFloorArea && 'floor area',
      c.requiresLotArea && 'lot area',
    ].filter(Boolean);
    return parts.length ? parts.join(', ') : 'none';
  }

  // ---- Categories ----

  editCategory(category: AdminCategory | null): void {
    this.categoryError.set('');
    this.categoryMessage.set('');
    this.categoryEditing.set(category?.id ?? 'new');
    this.categoryForm.reset(
      category
        ? { ...category }
        : { name: '', slug: '', sortOrder: (this.categories().at(-1)?.sortOrder ?? 0) + 10, isActive: true },
    );
  }

  async saveCategory(): Promise<void> {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }
    const editing = this.categoryEditing();
    const value = this.categoryForm.getRawValue();
    this.categoryBusy.set(true);
    this.categoryError.set('');
    try {
      const saved = await this.moderation.saveCategory(editing === 'new' ? null : editing, {
        ...value,
        name: value.name.trim(),
        slug: value.slug.trim() || null,
      });
      this.categories.set(sortRows([...this.categories().filter((c) => c.id !== saved.id), saved]));
      this.categoryEditing.set(null);
      this.categoryMessage.set(`Saved "${saved.name}".`);
    } catch (error: unknown) {
      this.categoryError.set(apiErrorMessage(error, 'The category could not be saved.'));
    } finally {
      this.categoryBusy.set(false);
    }
  }

  async deleteCategory(category: AdminCategory): Promise<void> {
    if (!confirm(`Delete the unused category "${category.name}"? This cannot be undone.`)) return;
    this.categoryError.set('');
    this.categoryMessage.set('');
    try {
      await this.moderation.deleteCategory(category.id);
      this.categories.set(this.categories().filter((c) => c.id !== category.id));
      if (this.categoryEditing() === category.id) this.categoryEditing.set(null);
      this.categoryMessage.set(`Deleted "${category.name}".`);
    } catch (error: unknown) {
      this.categoryError.set(apiErrorMessage(error, 'The category could not be deleted.'));
    }
  }

  // ---- Amenities ----

  editAmenity(amenity: AdminAmenity | null): void {
    this.amenityError.set('');
    this.amenityMessage.set('');
    this.amenityEditing.set(amenity?.id ?? 'new');
    this.amenityForm.reset(
      amenity ? { ...amenity } : { name: '', sortOrder: (this.amenities().at(-1)?.sortOrder ?? 0) + 10, isActive: true },
    );
  }

  async saveAmenity(): Promise<void> {
    if (this.amenityForm.invalid) {
      this.amenityForm.markAllAsTouched();
      return;
    }
    const editing = this.amenityEditing();
    const value = this.amenityForm.getRawValue();
    this.amenityBusy.set(true);
    this.amenityError.set('');
    try {
      const saved = await this.moderation.saveAmenity(editing === 'new' ? null : editing, { ...value, name: value.name.trim() });
      this.amenities.set(sortRows([...this.amenities().filter((a) => a.id !== saved.id), saved]));
      this.amenityEditing.set(null);
      this.amenityMessage.set(`Saved "${saved.name}".`);
    } catch (error: unknown) {
      this.amenityError.set(apiErrorMessage(error, 'The amenity could not be saved.'));
    } finally {
      this.amenityBusy.set(false);
    }
  }

  async deleteAmenity(amenity: AdminAmenity): Promise<void> {
    if (!confirm(`Delete the unused amenity "${amenity.name}"? This cannot be undone.`)) return;
    this.amenityError.set('');
    this.amenityMessage.set('');
    try {
      await this.moderation.deleteAmenity(amenity.id);
      this.amenities.set(this.amenities().filter((a) => a.id !== amenity.id));
      if (this.amenityEditing() === amenity.id) this.amenityEditing.set(null);
      this.amenityMessage.set(`Deleted "${amenity.name}".`);
    } catch (error: unknown) {
      this.amenityError.set(apiErrorMessage(error, 'The amenity could not be deleted.'));
    }
  }
}

function sortRows<T extends { sortOrder: number; name: string }>(rows: T[]): T[] {
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

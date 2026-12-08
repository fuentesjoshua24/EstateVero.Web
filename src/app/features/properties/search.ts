import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { Amenity, Category, FURNISHING_LABELS, Furnishings } from '../../core/listings/listings.models';
import { ListingsService } from '../../core/listings/listings.service';
import { DEFAULT_SORT, ListingLocation, ListingSorts, PublicListingSummary, searchParams, SORT_LABELS } from '../../core/listings/public-listings.models';
import { PublicListingsService } from '../../core/listings/public-listings.service';
import { searchTitle } from '../../core/listings/search-title';
import { AdBanner } from '../../shared/advertising/ad-banner';
import { PropertyCard } from './property-card';
import { SearchMap } from './search-map';

function priceRange(group: AbstractControl): ValidationErrors | null {
  const { minPrice, maxPrice } = group.value as { minPrice: number | null; maxPrice: number | null };
  return minPrice !== null && maxPrice !== null && minPrice > maxPrice ? { priceRange: true } : null;
}

/** Property search. The URL holds every filter, so results can be bookmarked, shared and reached with Back. */
@Component({
  selector: 'app-search',
  imports: [AdBanner, ReactiveFormsModule, RouterLink, PropertyCard, SearchMap],
  templateUrl: './search.html',
  styleUrl: './search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Search implements OnInit {
  private readonly listings = inject(PublicListingsService);
  private readonly reference = inject(ListingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly sorts = ListingSorts;
  readonly sortLabels = SORT_LABELS;
  readonly furnishings = Furnishings;
  readonly furnishingLabels = FURNISHING_LABELS;
  readonly counts = [1, 2, 3, 4, 5];

  readonly form = this.fb.group(
    {
      q: '',
      listingType: '',
      category: '',
      province: '',
      city: '',
      minPrice: new FormControl<number | null>(null),
      maxPrice: new FormControl<number | null>(null),
      bedrooms: '',
      bathrooms: '',
      minFloorArea: new FormControl<number | null>(null),
      minLotArea: new FormControl<number | null>(null),
      furnishing: '',
      sort: DEFAULT_SORT as string,
    },
    { validators: priceRange },
  );
  private readonly province = toSignal(this.form.controls.province.valueChanges, { initialValue: '' });

  readonly categories = signal<Category[]>([]);
  readonly amenities = signal<Amenity[]>([]);
  readonly locations = signal<ListingLocation[]>([]);
  readonly chosenAmenities = signal<string[]>([]);
  readonly provinces = computed(() => [...new Set(this.locations().map((l) => l.province))]);
  readonly cities = computed(() => this.locations().filter((l) => l.province === this.province()));

  /** The filters in the URL. */
  readonly params = signal<Params>({});
  readonly mapView = signal(false);
  readonly heading = computed(() => {
    const p = this.params() as Record<string, string | undefined>;
    return searchTitle({
      listingType: p['listingType'],
      categoryName: this.categories().find((c) => c.slug === p['category'])?.name,
      province: p['province'],
      city: p['city'],
    });
  });

  readonly items = signal<PublicListingSummary[]>([]);
  readonly page = signal(1);
  readonly totalCount = signal(0);
  readonly pageSize = signal(24);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  /** Filters in the URL, for the phone button and the empty message. */
  readonly filterCount = signal(0);
  readonly hasKeyword = signal(false);
  readonly filtersOpen = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  private request = 0;

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.heading()} · EstateVero`));
  }

  ngOnInit(): void {
    this.form.controls.province.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.form.controls.city.setValue(''));
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((map) => {
      const params = searchParams(map);
      this.fillForm(params);
      this.mapView.set(map.get('view') === 'map');
      this.params.set(params);
      if (this.mapView()) this.request++; // the map loads its own results
      else void this.load(params);
    });
    void this.loadOptions();
  }

  toggleAmenity(id: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.chosenAmenities.update((ids) => (checked ? [...ids, id] : ids.filter((x) => x !== id)));
  }

  apply(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const params: Params = {};
    for (const [name, value] of Object.entries(this.form.getRawValue())) {
      const text = value === null ? '' : String(value).trim();
      if (text && !(name === 'sort' && text === DEFAULT_SORT)) params[name] = text;
    }
    if (this.chosenAmenities().length) params['amenityIds'] = this.chosenAmenities();
    if (this.mapView()) params['view'] = 'map';
    this.filtersOpen.set(false);
    void this.router.navigate(['/search'], { queryParams: params });
  }

  private async load(params: Params): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.listings.search(params);
      if (request !== this.request) return; // a newer search is already running
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      if (request !== this.request) return;
      this.items.set([]);
      this.totalCount.set(0);
      this.error.set(apiErrorMessage(error, 'Unable to load properties.'));
    }
    this.loading.set(false);
  }

  /** The results work without these lists, so a failure only leaves the filters with fewer choices. */
  private async loadOptions(): Promise<void> {
    const [categories, amenities, locations] = await Promise.allSettled([
      this.reference.categories(), this.reference.amenities(), this.listings.locations(),
    ]);
    if (categories.status === 'fulfilled') this.categories.set(categories.value);
    if (amenities.status === 'fulfilled') this.amenities.set(amenities.value);
    if (locations.status === 'fulfilled') this.locations.set(locations.value);
  }

  private fillForm(params: Params): void {
    const text = (name: string) => (params[name] as string | undefined) ?? '';
    const number = (name: string) => {
      const value = Number(text(name));
      return text(name) && Number.isFinite(value) ? value : null;
    };
    this.form.reset({
      q: text('q'), listingType: text('listingType'), category: text('category'), province: text('province'), city: '',
      minPrice: number('minPrice'), maxPrice: number('maxPrice'), bedrooms: text('bedrooms'), bathrooms: text('bathrooms'),
      minFloorArea: number('minFloorArea'), minLotArea: number('minLotArea'), furnishing: text('furnishing'),
      sort: text('sort') || DEFAULT_SORT,
    });
    // After the province, whose change clears the city.
    this.form.controls.city.setValue(text('city'));
    this.chosenAmenities.set((params['amenityIds'] as string[] | undefined) ?? []);
    this.filterCount.set(Object.keys(params).filter((name) => !['q', 'sort', 'page'].includes(name)).length);
    this.hasKeyword.set(!!text('q'));
  }
}

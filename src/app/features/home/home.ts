import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { ListingLocation, PublicListingSummary } from '../../core/listings/public-listings.models';
import { PublicListingsService } from '../../core/listings/public-listings.service';
import { AdBanner } from '../../shared/advertising/ad-banner';
import { PropertyCard } from '../properties/property-card';

const NEWEST_COUNT = 8;
const PLACE_COUNT = 12;

/** Home page: search box and the newest published properties. Only real listings, never samples. */
@Component({
  selector: 'app-home',
  imports: [AdBanner, ReactiveFormsModule, RouterLink, PropertyCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly listings = inject(PublicListingsService);
  private readonly router = inject(Router);

  readonly user = inject(AuthService).currentUser;
  readonly form = inject(NonNullableFormBuilder).group({ listingType: 'ForSale', q: '' });
  readonly newest = signal<PublicListingSummary[]>([]);
  /** Paid promotions, labelled as such. The section is left out when there are none. */
  readonly featured = signal<PublicListingSummary[]>([]);
  /** Cities with the most published properties. */
  readonly places = signal<ListingLocation[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    void this.loadPlaces();
    void this.loadFeatured();
    try {
      this.newest.set((await this.listings.search({ sort: 'Newest' })).items.slice(0, NEWEST_COUNT));
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the newest properties.'));
    } finally {
      this.loading.set(false);
    }
  }

  /** Extra links only, so a failure just leaves them out. */
  private async loadPlaces(): Promise<void> {
    try {
      this.places.set([...(await this.listings.locations())].sort((a, b) => b.count - a.count).slice(0, PLACE_COUNT));
    } catch {
      this.places.set([]);
    }
  }

  private async loadFeatured(): Promise<void> {
    try {
      this.featured.set(await this.listings.featured());
    } catch {
      this.featured.set([]);
    }
  }

  search(): void {
    const { listingType, q } = this.form.getRawValue();
    void this.router.navigate(['/search'], { queryParams: { listingType, ...(q.trim() ? { q: q.trim() } : {}) } });
  }
}

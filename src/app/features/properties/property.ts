import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { isAdmin } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import {
  AGENT_ROLE_LABELS,
  BADGE_LABELS,
  formatPeso,
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  mediaUrl,
  TITLE_STATUS_LABELS,
} from '../../core/listings/listings.models';
import { placeLabel, PublicListing } from '../../core/listings/public-listings.models';
import { PublicListingsService } from '../../core/listings/public-listings.service';
import { AdBanner } from '../../shared/advertising/ad-banner';
import { LocationMap, MapPoint } from '../../shared/map/location-map';
import { PhotoViewer, ViewerPhoto } from '../../shared/photo-viewer/photo-viewer';
import { SwipeTracker } from '../../shared/photo-viewer/swipe';
import { ContactSeller } from './contact-seller';
import { ReportListing } from './report-listing';
import { SaveButton } from './save-button';

/** Public property page. The API decides what is shown: no exact address when hidden, no phone number for guests. */
@Component({
  selector: 'app-property',
  imports: [AdBanner, DatePipe, RouterLink, ContactSeller, LocationMap, PhotoViewer, ReportListing, SaveButton],
  templateUrl: './property.html',
  styleUrl: './property.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Property implements OnInit {
  private readonly listings = inject(PublicListingsService);
  private readonly title = inject(Title);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly user = inject(AuthService).currentUser;
  /** Administrators act on a listing in the admin area instead of reporting it. */
  readonly isAdmin = computed(() => isAdmin(this.user()));
  readonly returnUrl = `/properties/${this.id}`;
  readonly peso = formatPeso;
  readonly media = mediaUrl;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly furnishingLabels = FURNISHING_LABELS;
  readonly titleStatusLabels = TITLE_STATUS_LABELS;
  readonly roleLabels = AGENT_ROLE_LABELS;
  readonly badgeLabels = BADGE_LABELS;

  readonly listing = signal<PublicListing | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly error = signal('');
  readonly imageIndex = signal(0);

  readonly viewerOpen = signal(false);
  readonly swipe = new SwipeTracker();

  readonly image = computed(() => this.listing()?.images[this.imageIndex()] ?? null);
  /** Every photo with its text alternative, for the page and the full-screen viewer. */
  readonly photos = computed<ViewerPhoto[]>(() => {
    const images = this.listing()?.images ?? [];
    return images.map((img, i) => ({
      url: mediaUrl(img.url),
      alt: `${img.kind === 'FloorPlan' ? 'Floor plan' : 'Photo'}, ${i + 1} of ${images.length}`,
    }));
  });
  readonly address = computed(() => {
    const l = this.listing();
    return l ? placeLabel(l.streetAddress, l.subdivisionName, l.barangay, l.city, l.province) : '';
  });
  readonly point = computed<MapPoint | null>(() => {
    const l = this.listing();
    return l && l.latitude !== null && l.longitude !== null ? { latitude: l.latitude, longitude: l.longitude } : null;
  });

  /** Photo carousel: arrows, swipes and the arrow keys move through the photos and wrap around at both ends. */
  nextPhoto(): void {
    const n = this.photos().length;
    if (n > 1) this.imageIndex.set((this.imageIndex() + 1) % n);
  }

  previousPhoto(): void {
    const n = this.photos().length;
    if (n > 1) this.imageIndex.set((this.imageIndex() - 1 + n) % n);
  }

  onCarouselSwipe(event: PointerEvent): void {
    const direction = this.swipe.up(event);
    if (direction === -1) this.nextPhoto();
    else if (direction === 1) this.previousPhoto();
  }

  onCarouselKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') this.nextPhoto();
    else if (event.key === 'ArrowLeft') this.previousPhoto();
    else return;
    event.preventDefault();
  }

  /** The click that ends a mouse swipe over the photo does not open the viewer. */
  openViewer(): void {
    if (this.swipe.takeClick()) this.viewerOpen.set(true);
  }

  async ngOnInit(): Promise<void> {
    try {
      const listing = await this.listings.get(this.id);
      this.listing.set(listing);
      this.title.setTitle(`${listing.title} · EstateVero`);
      if (!listing.isOwn) this.listings.countView(listing.id);
    } catch (error: unknown) {
      if (error instanceof HttpErrorResponse && error.status === 404) this.notFound.set(true);
      else this.error.set(apiErrorMessage(error, 'Unable to load this property.'));
    } finally {
      this.loading.set(false);
    }
  }
}

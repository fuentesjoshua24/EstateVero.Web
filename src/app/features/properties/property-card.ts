import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BADGE_LABELS, formatPeso, LISTING_TYPE_LABELS, mediaUrl } from '../../core/listings/listings.models';
import { placeLabel, PublicListingSummary } from '../../core/listings/public-listings.models';
import { SaveButton } from './save-button';

/** One property in search results, on the home page and in saved properties. */
@Component({
  selector: 'app-property-card',
  imports: [RouterLink, SaveButton],
  template: `
    @let l = listing();
    <a [routerLink]="['/properties', l.id]">
      @if (l.coverUrl) { <img [src]="media(l.coverUrl)" alt="" loading="lazy" /> } @else { <span class="noimg" aria-hidden="true">No photo</span> }
      <span class="body">
        <span class="price">{{ peso(l.price) }}@if (l.listingType === 'ForRent') { <small>/month</small> }</span>
        <strong>{{ l.title }}</strong>
        <small>{{ place() }}</small>
        @if (specs()) { <small class="specs">{{ specs() }}</small> }
        <small>{{ l.categoryName }} · {{ typeLabels[l.listingType] }}@if (l.priceNegotiable) { · Negotiable }</small>
        @if (l.sellerBadge) { <span class="badge badge-success">✓ {{ badgeLabels[l.sellerBadge] }}</span> }
      </span>
    </a>
    @if (l.isFeatured) { <span class="badge badge-primary featured">Featured</span> }
    <app-save-button [listingId]="l.id" [title]="l.title" [saved]="l.isSaved" (savedChange)="savedChange.emit($event)" />
  `,
  styles: `
    :host { position: relative; display: block; min-width: 0; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); overflow: hidden; }
    a { height: 100%; display: flex; flex-direction: column; color: var(--color-ink); text-decoration: none; }
    a:hover strong { text-decoration: underline; text-underline-offset: 3px; }
    a:focus-visible { outline: 3px solid var(--color-accent); outline-offset: -3px; }
    img, .noimg { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; background: var(--color-accent-soft); }
    .noimg { display: grid; place-items: center; color: var(--color-muted); font-size: 13px; }
    .body { display: grid; gap: 4px; padding: 14px 16px 16px; }
    .price { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
    strong { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
    small { color: var(--color-muted); font-size: 13px; font-weight: 400; overflow-wrap: anywhere; }
    .specs { color: var(--color-text); }
    .badge-success { justify-self: start; margin-top: 4px; }
    .featured { position: absolute; top: 14px; left: 12px; pointer-events: none; }
    app-save-button { position: absolute; top: 10px; right: 10px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertyCard {
  readonly listing = input.required<PublicListingSummary>();
  readonly savedChange = output<boolean>();

  readonly peso = formatPeso;
  readonly media = mediaUrl;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly badgeLabels = BADGE_LABELS;
  readonly place = computed(() => placeLabel(this.listing().barangay, this.listing().city, this.listing().province));
  readonly specs = computed(() => {
    const l = this.listing();
    return [
      l.bedrooms ? `${l.bedrooms} bed` : '',
      l.bathrooms ? `${l.bathrooms} bath` : '',
      l.floorAreaSqm ? `${l.floorAreaSqm.toLocaleString('en-PH')} sqm floor` : '',
      l.lotAreaSqm ? `${l.lotAreaSqm.toLocaleString('en-PH')} sqm lot` : '',
    ].filter(Boolean).join(' · ');
  });
}

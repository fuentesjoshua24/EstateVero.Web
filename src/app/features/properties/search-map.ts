import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { apiErrorMessage } from '../../core/http/api-error';
import { formatPeso, LISTING_TYPE_LABELS, mediaUrl } from '../../core/listings/listings.models';
import { MapArea, MapPin } from '../../core/listings/public-listings.models';
import { PublicListingsService } from '../../core/listings/public-listings.service';
import { createMap, LeafletModule, loadLeaflet, PHILIPPINES } from '../../core/map/leaflet';
import { groupPins, shortPeso } from './map-clusters';

const MOVE_DELAY_MS = 300;
/** A bigger group zooms in instead of filling the list. */
const MAX_LISTED = 12;

/** Search results on a map. Moving or zooming the map loads the properties in view; new filters show the whole result. */
@Component({
  selector: 'app-search-map',
  imports: [RouterLink],
  template: `
    <p class="status" role="status">
      @if (loading()) { Loading… }
      @else if (!error()) {
        {{ total() }} {{ total() === 1 ? 'property' : 'properties' }} in this area{{ total() > pins().length ? '. Showing the newest ' + pins().length + '; zoom in to see the rest.' : '.' }}
      }
    </p>
    @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
    <div #host class="map" role="region" aria-label="Map of properties"></div>
    @if (selected().length) {
      <section class="panel" aria-label="Chosen properties">
        <ul>
          @for (p of selected(); track p.id) {
            <li>
              <a [routerLink]="['/properties', p.id]">
                @if (p.coverUrl) { <img [src]="media(p.coverUrl)" alt="" loading="lazy" /> } @else { <span class="noimg" aria-hidden="true"></span> }
                <span class="body">
                  <span class="price">{{ peso(p.price) }}@if (p.listingType === 'ForRent') { <small>/month</small> }</span>
                  <strong>{{ p.title }}</strong>
                  <small>{{ p.city }} · {{ typeLabels[p.listingType] }}@if (p.approximate) { · Approximate location }</small>
                </span>
              </a>
            </li>
          }
        </ul>
      </section>
    } @else if (total()) {
      <p class="hint">Choose a price on the map to see the property.</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
    p { margin: 0; }
    .status { color: var(--color-muted); font-size: 14px; }
    .map { position: relative; z-index: 0; height: clamp(360px, 65vh, 640px); border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface-2); }
    ul { margin: 0; padding: 0; list-style: none; }
    li + li { border-top: 1px solid var(--color-border); }
    a { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 14px; padding: 12px; color: var(--color-ink); text-decoration: none; }
    a:hover strong { text-decoration: underline; text-underline-offset: 3px; }
    img, .noimg { width: 96px; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--radius); background: var(--color-accent-soft); }
    .body { display: grid; align-content: start; gap: 3px; }
    .price { font-weight: 700; font-variant-numeric: tabular-nums; }
    strong { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
    small { color: var(--color-muted); font-size: 13px; font-weight: 400; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchMap {
  private readonly listings = inject(PublicListingsService);

  /** Search filters, named like the API's. */
  readonly params = input.required<Params>();

  readonly peso = formatPeso;
  readonly media = mediaUrl;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly pins = signal<MapPin[]>([]);
  readonly total = signal(0);
  readonly selected = signal<MapPin[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly ready = signal<{ L: LeafletModule; map: LeafletMap; layer: LayerGroup } | null>(null);
  private request = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.timer);
      this.ready()?.map.remove();
    });
    afterNextRender(() => void this.start());
    effect(() => {
      const params = this.params();
      if (!this.ready()) return;
      untracked(() => {
        this.selected.set([]);
        const [[south, west], [north, east]] = PHILIPPINES;
        void this.load(params, { south, west, north, east }, true);
      });
    });
  }

  private async start(): Promise<void> {
    try {
      const L = await loadLeaflet();
      if (this.destroyed) return;
      const map = createMap(L, this.host().nativeElement);
      map.fitBounds(PHILIPPINES, { animate: false });
      const layer = L.layerGroup().addTo(map);
      map.on('moveend', () => {
        this.draw(); // zooming changes which pins overlap
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.load(this.params(), this.visibleArea(map), false), MOVE_DELAY_MS);
      });
      this.ready.set({ L, map, layer });
    } catch {
      this.loading.set(false);
      this.error.set('The map could not be loaded. Use the list instead.');
    }
  }

  private async load(params: Params, area: MapArea, fit: boolean): Promise<void> {
    const request = ++this.request;
    clearTimeout(this.timer);
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.listings.map(params, area);
      if (request !== this.request || this.destroyed) return; // the map moved on
      this.pins.set(result.pins);
      this.total.set(result.totalCount);
      this.draw();
      if (fit && result.pins.length)
        this.ready()?.map.fitBounds(result.pins.map((p): [number, number] => [p.latitude, p.longitude]), { maxZoom: 14, padding: [48, 48], animate: false });
    } catch (error: unknown) {
      if (request !== this.request || this.destroyed) return;
      this.pins.set([]);
      this.total.set(0);
      this.draw();
      this.error.set(apiErrorMessage(error, 'Unable to load properties.'));
    }
    this.loading.set(false);
  }

  private visibleArea(map: LeafletMap): MapArea {
    const b = map.getBounds();
    const clamp = (value: number, limit: number) => Number(Math.max(-limit, Math.min(limit, value)).toFixed(6));
    return { south: clamp(b.getSouth(), 90), west: clamp(b.getWest(), 180), north: clamp(b.getNorth(), 90), east: clamp(b.getEast(), 180) };
  }

  private draw(): void {
    const ready = this.ready();
    if (!ready) return;
    const { L, map, layer } = ready;
    layer.clearLayers();
    for (const group of groupPins(this.pins(), (p) => map.latLngToContainerPoint([p.latitude, p.longitude]))) {
      const [first] = group.pins;
      const single = group.pins.length === 1;
      const label = document.createElement('span');
      label.textContent = single ? shortPeso(first.price) : `${group.pins.length} properties`;
      L.marker([group.latitude, group.longitude], {
        icon: L.divIcon({ className: 'map-pin', html: label, iconSize: [0, 0] }),
        title: single ? `${first.title}, ${formatPeso(first.price)}` : `${group.pins.length} properties`,
        riseOnHover: true,
      })
        .on('click', () => {
          const bounds = L.latLngBounds(group.pins.map((p): [number, number] => [p.latitude, p.longitude]));
          const samePlace = bounds.getSouthWest().equals(bounds.getNorthEast());
          if (group.pins.length > MAX_LISTED && !samePlace && map.getZoom() < map.getMaxZoom()) map.fitBounds(bounds, { padding: [48, 48] });
          else this.selected.set(group.pins);
        })
        .addTo(layer);
    }
  }
}

import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import type { Layer, Map as LeafletMap } from 'leaflet';
import { createMap, LeafletModule, loadLeaflet, PHILIPPINES } from '../../core/map/leaflet';

export interface MapPoint {
  latitude: number;
  longitude: number;
}

/** A hidden address is rounded to 2 decimals by the API, so the property is within about 800 m of the pin. */
const APPROXIMATE_RADIUS_M = 800;
const CLOSE_ZOOM = 16;
/** Each click zooms in this much: a click on the whole country is too coarse to jump straight to the street. */
const CLICK_ZOOM_STEP = 3;

/** A map with one place: shown to buyers, or chosen by the seller (pickable: click the map or drag the pin). */
@Component({
  selector: 'app-location-map',
  template: `
    <div #host class="map" role="region" [attr.aria-label]="label()"></div>
    @if (failed()) { <p class="hint" role="status">The map could not be loaded.</p> }
  `,
  styles: `
    :host { display: block; }
    .map { position: relative; z-index: 0; height: 300px; border: 1px solid var(--color-border); border-radius: var(--radius); background: var(--color-surface-2); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationMap {
  readonly point = input.required<MapPoint | null>();
  readonly approximate = input(false);
  readonly pickable = input(false);
  readonly label = input('Map');
  readonly picked = output<MapPoint>();
  readonly failed = signal(false);

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly ready = signal<{ L: LeafletModule; map: LeafletMap } | null>(null);
  private marker: Layer | null = null;
  /** The map already shows the place, so a new pin must not change the zoom. */
  private positioned = false;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.ready()?.map.remove();
    });
    afterNextRender(() => void this.start());
    effect(() => this.draw(this.point(), this.approximate(), this.pickable()));
  }

  private async start(): Promise<void> {
    try {
      const L = await loadLeaflet();
      if (this.destroyed) return;
      const map = createMap(L, this.host().nativeElement, {
        scrollWheelZoom: false,
        // On touch screens a map that only shows a place must not catch the finger that scrolls the page.
        dragging: this.pickable() || !L.Browser.mobile,
      });
      map.fitBounds(PHILIPPINES);
      map.on('click', (event) => {
        if (!this.pickable()) return;
        this.positioned = true;
        if (map.getZoom() < CLOSE_ZOOM) {
          map.setView(event.latlng, Math.min(map.getZoom() + CLICK_ZOOM_STEP, CLOSE_ZOOM), { animate: false });
        }
        this.pick(event.latlng.lat, event.latlng.lng);
      });
      this.ready.set({ L, map });
    } catch {
      this.failed.set(true);
    }
  }

  private draw(point: MapPoint | null, approximate: boolean, pickable: boolean): void {
    const ready = this.ready();
    if (!ready) return;
    const { L, map } = ready;
    this.marker?.remove();
    this.marker = null;
    if (!point) return;
    const at: [number, number] = [point.latitude, point.longitude];
    if (approximate) {
      this.marker = L.circle(at, { radius: APPROXIMATE_RADIUS_M, className: 'map-area' }).addTo(map);
    } else {
      const pin = L.marker(at, {
        icon: L.divIcon({ className: 'map-place', iconSize: [28, 28], iconAnchor: [14, 28] }),
        draggable: pickable, interactive: pickable, keyboard: false,
      }).addTo(map);
      pin.on('dragend', () => this.pick(pin.getLatLng().lat, pin.getLatLng().lng));
      this.marker = pin;
    }
    // Keep the seller's zoom while they adjust the pin.
    if (!this.positioned) {
      this.positioned = true;
      map.setView(at, approximate ? 14 : CLOSE_ZOOM, { animate: false });
    } else if (!map.getBounds().contains(at)) map.panTo(at, { animate: false });
  }

  private pick(latitude: number, longitude: number): void {
    this.picked.emit({ latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) });
  }
}

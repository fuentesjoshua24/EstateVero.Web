import type * as Leaflet from 'leaflet';
import { environment } from '../../../environments/environment';

export type LeafletModule = typeof Leaflet;

/** The whole country, as [south, west], [north, east]. Pins outside are refused by the API. */
export const PHILIPPINES: [[number, number], [number, number]] = [[4, 116], [21.5, 127]];

/** The map library is downloaded only by pages that show a map. */
export async function loadLeaflet(): Promise<LeafletModule> {
  const module = (await import('leaflet')) as LeafletModule & { default?: LeafletModule };
  return module.default ?? module;
}

export function createMap(L: LeafletModule, host: HTMLElement, options: Leaflet.MapOptions = {}): Leaflet.Map {
  const map = L.map(host, { minZoom: 5, maxZoom: 18, zoomSnap: 1, ...options });
  map.attributionControl.setPrefix(false);
  L.tileLayer(environment.mapTileUrl, { attribution: environment.mapAttribution, maxZoom: 19 }).addTo(map);
  return map;
}

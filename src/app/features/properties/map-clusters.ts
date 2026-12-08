import { MapPin } from '../../core/listings/public-listings.models';

export interface PinGroup {
  latitude: number;
  longitude: number;
  pins: MapPin[];
}

/** Pins closer than this on the screen are shown as one. */
export const GROUP_SIZE_PX = 64;

/** Groups pins that would overlap at the current zoom. The first (newest) pin of a group decides its place. */
export function groupPins(pins: MapPin[], toScreen: (pin: MapPin) => { x: number; y: number }): PinGroup[] {
  const groups: (PinGroup & { x: number; y: number })[] = [];
  for (const pin of pins) {
    const { x, y } = toScreen(pin);
    const near = groups.find((g) => Math.abs(g.x - x) < GROUP_SIZE_PX && Math.abs(g.y - y) < GROUP_SIZE_PX / 2);
    if (near) near.pins.push(pin);
    else groups.push({ x, y, latitude: pin.latitude, longitude: pin.longitude, pins: [pin] });
  }
  return groups.map(({ latitude, longitude, pins: grouped }) => ({ latitude, longitude, pins: grouped }));
}

/** ₱8.5M, ₱25K: short enough for a pin. The full price is next to it in the list. */
export function shortPeso(amount: number | null): string {
  if (amount === null) return '—';
  const short = (value: number, unit: string) => `₱${Number(value.toFixed(value < 100 ? 1 : 0))}${unit}`;
  if (amount >= 999_500_000) return short(amount / 1_000_000_000, 'B');
  if (amount >= 999_500) return short(amount / 1_000_000, 'M');
  return amount >= 1000 ? short(amount / 1000, 'K') : `₱${Math.round(amount)}`;
}

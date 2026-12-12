/** Swipes shorter than this (in CSS pixels) are treated as taps. */
const SWIPE_DISTANCE = 40;

/**
 * Turns a pointer down/up pair into a horizontal swipe. Shared by the photo carousel on the page and the full-screen
 * viewer. The click that ends a mouse swipe should not count as a click, so callers ask `takeClick()` first.
 */
export class SwipeTracker {
  private startX: number | null = null;
  private swiped = false;

  down(event: PointerEvent): void {
    this.startX = event.clientX;
  }

  /** -1 = swiped left (show the next photo), 1 = swiped right (the previous one), 0 = no swipe. */
  up(event: PointerEvent): -1 | 0 | 1 {
    if (this.startX === null) return 0;
    const distance = event.clientX - this.startX;
    this.startX = null;
    if (Math.abs(distance) < SWIPE_DISTANCE) return 0;
    this.swiped = true;
    setTimeout(() => (this.swiped = false)); // no click follows a touch swipe: do not swallow the next real click
    return distance < 0 ? -1 : 1;
  }

  /** False for the click that ends a swipe, true for a real click. */
  takeClick(): boolean {
    if (!this.swiped) return true;
    this.swiped = false;
    return false;
  }
}

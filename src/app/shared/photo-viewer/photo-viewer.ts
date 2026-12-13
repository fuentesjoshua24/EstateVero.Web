import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';

export interface ViewerPhoto {
  /** Full URL of the image. */
  url: string;
  /** Text alternative, for example "Photo, 2 of 5". */
  alt: string;
}

import { SwipeTracker } from './swipe';

/**
 * Full-screen photo viewer: a modal dialog that shows one photo as large as the screen allows, with previous and next
 * arrows, swiping, the arrow keys and a counter. Escape, the close button or a click beside the photo closes it.
 * The parent renders it only while it is open and removes it on `closed`.
 */
@Component({
  selector: 'app-photo-viewer',
  template: `
    <dialog #dialog class="viewer" aria-label="Photos" (close)="closed.emit()" (click)="closeOnBackdrop($event)"
      (keydown)="onKey($event)">
      <button type="button" class="control close" aria-label="Close photos" autofocus (click)="close()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>

      @if (photo(); as p) {
        <figure class="stage" (pointerdown)="onPointerDown($event)" (pointerup)="onPointerUp($event)">
          <img [src]="p.url" [alt]="p.alt" draggable="false" />
        </figure>
      }

      @if (count() > 1) {
        <button type="button" class="control nav prev" aria-label="Previous photo" (click)="previous()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" class="control nav next" aria-label="Next photo" (click)="next()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
        <p class="counter" aria-live="polite">{{ index() + 1 }} of {{ count() }}</p>
      }
    </dialog>
  `,
  styles: `
    .viewer {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100dvh;
      max-width: none;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--color-on-ink);
      overflow: hidden;
    }
    .viewer[open] { display: grid; place-items: center; }
    .viewer::backdrop { background: var(--backdrop-strong); }

    /* Every photo fills the same frame (3:2, as large as the screen allows, leaving room for the controls), so moving
       between photos never jumps from a big one to a small one. Edges may be trimmed. */
    .stage {
      --gutter-x: clamp(8px, 7vw, 88px);
      --gutter-top: 64px;
      --gutter-bottom: 56px;
      display: grid;
      place-items: center;
      margin: 0;
      width: 100vw;
      height: 100dvh;
      touch-action: pan-y;
      user-select: none;
    }
    .stage img {
      display: block;
      width: min(1200px, calc(100vw - 2 * var(--gutter-x)));
      height: auto;
      aspect-ratio: 3 / 2;
      max-height: calc(100dvh - var(--gutter-top) - var(--gutter-bottom));
      object-fit: cover;
      border-radius: var(--radius);
    }

    .control {
      position: absolute;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      color: var(--color-ink);
      background: var(--color-surface);
      box-shadow: var(--shadow-overlay);
      cursor: pointer;
    }
    .control:hover { background: var(--color-surface-2); }
    .control svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .close { top: 12px; right: 12px; }
    .nav { top: 50%; transform: translateY(-50%); }
    .prev { left: clamp(8px, 2vw, 24px); }
    .next { right: clamp(8px, 2vw, 24px); }

    .counter {
      position: absolute;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      margin: 0;
      padding: 4px 12px;
      border-radius: 999px;
      color: var(--color-ink);
      background: var(--color-surface);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
    }

    /* Phones: arrows sit at the bottom beside the counter so they never cover the photo. */
    @media (max-width: 599px) {
      .nav { top: auto; bottom: 6px; transform: none; }
      .stage { --gutter-x: 8px; --gutter-top: 60px; --gutter-bottom: 64px; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoViewer implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly photos = input.required<readonly ViewerPhoto[]>();
  /** Index of the photo shown; two-way, so the page shows the same photo after closing. */
  readonly index = model(0);
  readonly closed = output<void>();

  readonly count = computed(() => this.photos().length);
  readonly photo = computed(() => this.photos()[this.index()] ?? null);

  private readonly returnFocus = this.document.activeElement as HTMLElement | null;
  private readonly previousOverflow = this.document.documentElement.style.overflow;
  private readonly swipe = new SwipeTracker();

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      // showModal makes the rest of the page inert and traps focus; older test DOMs only know the attribute.
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      this.document.documentElement.style.overflow = 'hidden';
    });
  }

  ngOnDestroy(): void {
    this.document.documentElement.style.overflow = this.previousOverflow;
    this.returnFocus?.focus?.();
  }

  previous(): void {
    const n = this.count();
    if (n > 1) this.index.set((this.index() - 1 + n) % n);
  }

  next(): void {
    const n = this.count();
    if (n > 1) this.index.set((this.index() + 1) % n);
  }

  close(): void {
    const dialog = this.dialog().nativeElement;
    // close() fires the dialog's close event, which emits `closed`.
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else this.closed.emit();
  }

  onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.previous();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.next();
    }
  }

  /** A click on the dark area around the photo (the dialog itself or the empty stage) closes the viewer. */
  closeOnBackdrop(event: MouseEvent): void {
    if (!this.swipe.takeClick()) return; // the click that ends a swipe is not a request to close
    const target = event.target as HTMLElement;
    if (target === this.dialog().nativeElement || target.classList.contains('stage')) this.close();
  }

  onPointerDown(event: PointerEvent): void {
    this.swipe.down(event);
  }

  onPointerUp(event: PointerEvent): void {
    const direction = this.swipe.up(event);
    if (direction === -1) this.next();
    else if (direction === 1) this.previous();
  }
}

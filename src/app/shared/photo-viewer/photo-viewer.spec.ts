import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PhotoViewer, ViewerPhoto } from './photo-viewer';

@Component({
  imports: [PhotoViewer],
  template: `@if (open()) {
    <app-photo-viewer [photos]="photos()" [(index)]="index" (closed)="open.set(false); closedCount = closedCount + 1" />
  }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(true);
  readonly index = signal(0);
  readonly photos = signal<ViewerPhoto[]>([
    { url: 'https://media.test/1.jpg', alt: 'Photo, 1 of 3' },
    { url: 'https://media.test/2.jpg', alt: 'Photo, 2 of 3' },
    { url: 'https://media.test/3.jpg', alt: 'Floor plan, 3 of 3' },
  ]);
  closedCount = 0;
}

describe('PhotoViewer', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let el: HTMLElement;

  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const img = () => el.querySelector<HTMLImageElement>('.stage img')!;
  const button = (label: string) => el.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
  const pointer = (type: string, clientX: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientX });
    el.querySelector('.stage')!.dispatchEvent(event);
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    el = fixture.nativeElement;
    await render();
  });

  afterEach(() => (document.documentElement.style.overflow = ''));

  it('opens as a modal with the chosen photo, a counter and the page scroll locked', () => {
    const dialog = el.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(img().getAttribute('src')).toBe('https://media.test/1.jpg');
    expect(img().getAttribute('alt')).toBe('Photo, 1 of 3');
    expect(el.querySelector('.counter')?.textContent?.trim()).toBe('1 of 3');
    expect(document.documentElement.style.overflow).toBe('hidden');
  });

  it('moves with the arrows and wraps around at both ends', async () => {
    button('Next photo').click();
    await render();
    expect(img().getAttribute('alt')).toBe('Photo, 2 of 3');
    expect(host.index()).toBe(1); // two-way: the page follows

    button('Previous photo').click();
    button('Previous photo').click();
    await render();
    expect(img().getAttribute('alt')).toBe('Floor plan, 3 of 3');
    expect(el.querySelector('.counter')?.textContent?.trim()).toBe('3 of 3');

    button('Next photo').click();
    await render();
    expect(img().getAttribute('alt')).toBe('Photo, 1 of 3');
  });

  it('moves with the arrow keys', async () => {
    const dialog = el.querySelector('dialog')!;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await render();
    expect(host.index()).toBe(1);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await render();
    expect(host.index()).toBe(2);
  });

  it('moves with a swipe, ignores a short drag, and does not close at the end of a swipe', async () => {
    pointer('pointerdown', 300);
    pointer('pointerup', 200); // swipe left: next
    pointer('click', 200);
    await render();
    expect(host.index()).toBe(1);
    expect(host.open()).toBe(true);

    pointer('pointerdown', 100);
    pointer('pointerup', 200); // swipe right: previous
    await render();
    expect(host.index()).toBe(0);

    pointer('pointerdown', 100);
    pointer('pointerup', 120); // too short
    await render();
    expect(host.index()).toBe(0);
  });

  it('closes with the close button and restores the page scroll', async () => {
    button('Close photos').click();
    await render();
    expect(host.closedCount).toBe(1);
    expect(el.querySelector('dialog')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('closes on a click beside the photo but not on the photo', async () => {
    img().click();
    await render();
    expect(host.open()).toBe(true);

    el.querySelector<HTMLElement>('.stage')!.click();
    await render();
    expect(host.open()).toBe(false);
  });

  it('shows no arrows or counter for a single photo', async () => {
    host.photos.set([{ url: 'https://media.test/1.jpg', alt: 'Photo, 1 of 1' }]);
    await render();
    expect(el.querySelector('[aria-label="Next photo"]')).toBeNull();
    expect(el.querySelector('.counter')).toBeNull();
    expect(img().getAttribute('alt')).toBe('Photo, 1 of 1');
  });
});

import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { AdPlacement, PublicAdvertisement } from '../../core/advertising/advertising.models';
import { AdvertisingService } from '../../core/advertising/advertising.service';
import { mediaUrl } from '../../core/listings/listings.models';

/** One paid advertisement, always labelled (REQUIREMENTS §10.4). Nothing is shown when none is booked or it cannot be loaded. */
@Component({
  selector: 'app-ad-banner',
  template: `
    @if (ad(); as a) {
      <aside aria-label="Advertisement">
        <p class="label">Advertisement</p>
        <a [href]="a.linkUrl" target="_blank" rel="sponsored noopener noreferrer" (click)="ads.click(a.id)">
          @if (a.imageUrl) { <img [src]="media(a.imageUrl)" alt="" loading="lazy" /> }
          <span class="text">
            <strong>{{ a.headline }}</strong>
            @if (a.body) { <span>{{ a.body }}</span> }
            <small>{{ a.advertiserName }}</small>
          </span>
        </a>
      </aside>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; container-type: inline-size; }
    aside { border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); overflow: hidden; }
    .label { margin: 0; padding: 8px 16px; border-bottom: 1px solid var(--color-border); color: var(--color-muted); font-size: 12px; }
    a { display: grid; grid-template-columns: minmax(0, 1fr); color: var(--color-ink); text-decoration: none; }
    a:hover strong { text-decoration: underline; text-underline-offset: 3px; }
    a:focus-visible { outline: 3px solid var(--color-accent); outline-offset: -3px; }
    img { width: 100%; height: 160px; object-fit: cover; background: var(--color-accent-soft); }
    .text { display: grid; align-content: center; gap: 4px; padding: 14px 16px; font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; }
    strong { font-size: 15px; }
    small { color: var(--color-muted); font-size: 13px; }
    @container (min-width: 520px) { a:has(img) { grid-template-columns: 220px minmax(0, 1fr); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdBanner implements OnInit {
  readonly placement = input.required<AdPlacement>();

  readonly ads = inject(AdvertisingService);
  readonly media = mediaUrl;
  readonly ad = signal<PublicAdvertisement | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.ad.set(await this.ads.show(this.placement()));
    } catch {
      this.ad.set(null);
    }
  }
}

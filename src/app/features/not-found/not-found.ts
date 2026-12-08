import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

/** Any address that is not a page. Search engines are told not to keep it. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section>
      <h1>Page not found</h1>
      <p>The address may be mistyped, or the page was moved.</p>
      <p class="actions"><a class="btn btn-primary" routerLink="/search">Browse properties</a><a class="btn btn-secondary" routerLink="/">Home</a></p>
    </section>
  `,
  styles: `
    section { max-width: var(--content-max); margin: 0 auto; padding: clamp(40px, 8vw, 96px) clamp(16px, 4vw, 40px); }
    h1 { margin: 0 0 8px; color: var(--color-heading); }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {
  constructor() {
    const meta = inject(Meta);
    meta.updateTag({ name: 'robots', content: 'noindex' });
    inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));
  }
}

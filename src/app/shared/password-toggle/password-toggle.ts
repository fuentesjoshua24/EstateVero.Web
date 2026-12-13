import { ChangeDetectionStrategy, Component, model } from '@angular/core';

/**
 * The eye button that shows or hides a password. Place it after the input inside a `position: relative` wrapper
 * whose input leaves 48px of room on the right, and hide Edge's own reveal button there (`input::-ms-reveal`).
 */
@Component({
  selector: 'app-password-toggle',
  template: `
    <button class="password-toggle" type="button" (click)="visible.set(!visible())"
      [attr.aria-label]="visible() ? 'Hide password' : 'Show password'" [attr.aria-pressed]="visible()">
      @if (visible()) {
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.27-.36 1.83l2.43 2.43c1.5-1.19 2.7-2.71 3.43-4.26C20.84 8.36 16.66 5 12 5c-1.04 0-2.05.17-3 .48l1.56 1.56C10.98 7.02 11.48 7 12 7ZM2.27 1.72 1 3l2.72 2.72A13.4 13.4 0 0 0 2 12c1.66 3.64 5.84 7 10.5 7 1.25 0 2.45-.24 3.56-.68L18.62 21l1.27-1.27L2.27 1.72ZM12 17c-3.31 0-6.31-2.11-8-5 .64-1.1 1.48-2.09 2.45-2.91l1.7 1.7A5 5 0 0 0 12 16.5c.56 0 1.1-.09 1.6-.26l1.61 1.61c-.99.36-2.08.55-3.21.55Z"/></svg>
      } @else {
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C7.34 5 3.16 8.36 1.5 12 3.16 15.64 7.34 19 12 19s8.84-3.36 10.5-7C20.84 8.36 16.66 5 12 5Zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9Zm0-7.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>
      }
    </button>
  `,
  styles: `
    :host { position: absolute; top: 50%; right: 6px; transform: translateY(-50%); }
    .password-toggle {
      display: grid; place-items: center; width: 38px; height: 38px; border: 0; border-radius: var(--radius);
      background: transparent; cursor: pointer;
    }
    .password-toggle:hover { background: var(--color-surface-2); }
    .password-toggle:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .password-toggle svg { width: 18px; fill: var(--color-muted); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordToggle {
  /** Two-way: whether the password is shown as text. */
  readonly visible = model(false);
}

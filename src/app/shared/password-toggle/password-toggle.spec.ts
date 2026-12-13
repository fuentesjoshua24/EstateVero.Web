import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PasswordToggle } from './password-toggle';

@Component({
  imports: [PasswordToggle],
  template: `<input id="pw" [type]="shown() ? 'text' : 'password'" /><app-password-toggle [(visible)]="shown" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly shown = signal(false);
}

describe('PasswordToggle', () => {
  it('shows and hides the password, with a label and pressed state for screen readers', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const button = el.querySelector<HTMLButtonElement>('button.password-toggle')!;
    const input = el.querySelector<HTMLInputElement>('#pw')!;
    expect(button.type).toBe('button'); // never submits the form
    expect([input.type, button.getAttribute('aria-label'), button.getAttribute('aria-pressed')]).toEqual(['password', 'Show password', 'false']);

    button.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.shown()).toBe(true);
    expect([input.type, button.getAttribute('aria-label'), button.getAttribute('aria-pressed')]).toEqual(['text', 'Hide password', 'true']);

    button.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
  });
});

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface DailyPoint {
  date: string;
  count: number;
}

/** One measure per day as columns. Pointing at a day shows its number; the page's table has the same data as text. */
@Component({
  selector: 'app-daily-chart',
  imports: [DatePipe],
  template: `
    <h3>{{ title() }}</h3>
    <p class="value">
      @if (active(); as a) { <strong>{{ a.count }}</strong>{{ ' ' }}<span>on {{ a.date | date: 'EEE, MMM d' }}</span> }
      @else { <strong>{{ total() }}</strong>{{ ' ' }}<span>in total</span> }
    </p>
    <div class="plot" role="img" [attr.aria-label]="title() + ': ' + total() + ' in ' + points().length + ' days, at most ' + max() + ' in one day'" (pointerleave)="active.set(null)">
      <span class="max" aria-hidden="true">{{ max() }}</span>
      @for (p of points(); track p.date) {
        <span class="day" [class.active]="active() === p" (pointerenter)="active.set(p)"><span class="bar" [style.height.%]="max() ? (p.count / max()) * 100 : 0"></span></span>
      }
    </div>
    @if (points().length) {
      <p class="axis" aria-hidden="true"><span>{{ points()[0].date | date: 'MMM d' }}</span><span>{{ points()[points().length - 1].date | date: 'MMM d' }}</span></p>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    h3 { margin: 0; color: var(--color-heading); font-size: 14px; font-weight: 600; }
    .value { margin: 4px 0 12px; color: var(--color-muted); font-size: 13px; }
    .value strong { color: var(--color-heading); font-size: 22px; font-variant-numeric: tabular-nums; }
    .plot { position: relative; display: flex; height: 120px; border-top: 1px solid var(--color-border); border-bottom: 1px solid var(--color-input-border); }
    .max { position: absolute; top: 2px; left: 0; padding-right: 4px; background: var(--color-surface); color: var(--color-muted); font-size: 11px; pointer-events: none; }
    .day { flex: 1 1 0; min-width: 0; display: flex; align-items: flex-end; justify-content: center; padding: 0 1px; }
    .day.active { background: var(--color-surface-2); }
    .bar { width: 100%; max-width: 24px; border-radius: 4px 4px 0 0; background: var(--color-accent-strong); }
    .day.active .bar { background: var(--color-ink); }
    .axis { display: flex; justify-content: space-between; margin: 6px 0 0; color: var(--color-muted); font-size: 12px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DailyChart {
  readonly title = input.required<string>();
  readonly points = input.required<DailyPoint[]>();

  readonly active = signal<DailyPoint | null>(null);
  readonly max = computed(() => Math.max(0, ...this.points().map((p) => p.count)));
  readonly total = computed(() => this.points().reduce((sum, p) => sum + p.count, 0));
}

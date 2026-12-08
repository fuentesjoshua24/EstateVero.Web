import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ADMIN_NAV_ITEMS } from '../navigation';

/**
 * Admin side navigation. Desktop: docked, can be collapsed with the menu button.
 * Mobile (< 900px): off-canvas drawer over a backdrop; closes on navigation, backdrop click or Escape.
 */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.open]': 'open()',
    '(document:keydown.escape)': 'open() && closed.emit()',
  },
})
export class Sidebar {
  readonly open = input(false);
  readonly closed = output<void>();
  readonly logoutRequested = output<void>();

  readonly items = ADMIN_NAV_ITEMS;
}

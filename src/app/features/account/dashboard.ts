import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { Dashboard as DashboardModel } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { InquiryList } from '../inquiries/inquiry-list';
import { AccountNav } from './account-nav';

/** Member dashboard: selling and buying at a glance (REQUIREMENTS §8). Every member sees both. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, AccountNav, InquiryList],
  template: `
    <div class="account-page">
      <header class="page-header">
        <p class="eyebrow">My account</p>
        <h1>Hello{{ user() ? ', ' + user()!.firstName : '' }}</h1>
      </header>
      <app-account-nav />
      @if (error()) {
        <p class="alert" role="alert">{{ error() }}</p>
      } @else if (data(); as d) {
        <section aria-labelledby="selling">
          <div class="heading"><h2 id="selling">Selling</h2><a class="btn btn-secondary btn-sm" routerLink="/sell">Post a property</a></div>
          <ul class="tiles">
            <li><a class="panel" routerLink="/account/inquiries"><strong>{{ d.unreadInquiries }}</strong>{{ ' ' }}<span>new of {{ d.receivedInquiries }} received {{ d.receivedInquiries === 1 ? 'inquiry' : 'inquiries' }}</span></a></li>
            <li><a class="panel" routerLink="/account/listings"><strong>{{ d.publishedListings }}</strong>{{ ' ' }}<span>published</span></a></li>
            <li><a class="panel" routerLink="/account/listings"><strong>{{ d.pendingListings }}</strong>{{ ' ' }}<span>waiting for review</span></a></li>
            <li><a class="panel" routerLink="/account/listings"><strong>{{ d.draftListings }}</strong>{{ ' ' }}<span>{{ d.draftListings === 1 ? 'draft' : 'drafts' }}</span></a></li>
            @if (d.rejectedListings) { <li><a class="panel" routerLink="/account/listings"><strong>{{ d.rejectedListings }}</strong>{{ ' ' }}<span>rejected, need changes</span></a></li> }
            <li><div class="panel"><strong>{{ d.timesSaved }}</strong>{{ ' ' }}<span>{{ d.timesSaved === 1 ? 'time' : 'times' }} your published listings were saved</span></div></li>
          </ul>
          @if (d.recentInquiries.length) {
            <h3>Latest inquiries</h3>
            <app-inquiry-list [items]="d.recentInquiries" />
          }
        </section>
        <section aria-labelledby="buying">
          <div class="heading"><h2 id="buying">Buying and renting</h2><a class="btn btn-secondary btn-sm" routerLink="/search">Browse</a></div>
          <ul class="tiles">
            <li><a class="panel" routerLink="/account/saved"><strong>{{ d.savedProperties }}</strong>{{ ' ' }}<span>saved {{ d.savedProperties === 1 ? 'property' : 'properties' }}</span></a></li>
            <li><a class="panel" routerLink="/account/inquiries" [queryParams]="{ side: 'Sent' }"><strong>{{ d.unreadReplies }}</strong>{{ ' ' }}<span>with new replies, of {{ d.sentInquiries }} sent</span></a></li>
          </ul>
        </section>
      } @else {
        <p class="hint" role="status">Loading…</p>
      }
    </div>
  `,
  styleUrl: './account.scss',
  styles: `
    section + section { margin-top: 32px; }
    .heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    h2 { margin: 0; color: var(--color-heading); font-size: 18px; }
    h3 { margin: 20px 0 10px; color: var(--color-heading); font-size: 14px; }
    .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
    .tiles .panel { height: 100%; display: grid; align-content: start; gap: 2px; padding: 14px 16px; color: var(--color-text); font-size: 13px; text-decoration: none; }
    .tiles a:hover { border-color: var(--color-ink); }
    .tiles strong { color: var(--color-heading); font-size: 24px; font-variant-numeric: tabular-nums; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  private readonly inquiries = inject(InquiriesService);

  readonly user = inject(AuthService).currentUser;
  readonly data = signal<DashboardModel | null>(null);
  readonly error = signal('');

  async ngOnInit(): Promise<void> {
    try {
      this.data.set(await this.inquiries.dashboard());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your overview.'));
    }
  }
}

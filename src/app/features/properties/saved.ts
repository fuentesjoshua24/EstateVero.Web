import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { Favorite } from '../../core/listings/public-listings.models';
import { PublicListingsService } from '../../core/listings/public-listings.service';
import { AccountNav } from '../account/account-nav';
import { PropertyCard } from './property-card';

/** The member's saved properties, newest first. */
@Component({
  selector: 'app-saved',
  imports: [DatePipe, RouterLink, AccountNav, PropertyCard],
  template: `
    <div class="page">
      <header class="page-header">
        <p class="eyebrow">My account</p>
        <h1>Saved properties</h1>
      </header>
      <app-account-nav />

      @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
      @if (loading()) {
        <p class="hint" role="status">Loading…</p>
      } @else if (items().length) {
        <ul class="cards">
          @for (f of items(); track f.listingId) {
            <li>
              @if (f.listing; as l) {
                <app-property-card [listing]="l" (savedChange)="load(page())" />
              } @else {
                <div class="panel empty">
                  <p>This property is no longer available.</p>
                  <p class="hint">Saved {{ f.savedAt | date: 'MMM d, y' : '+0800' }}</p>
                  <button class="btn btn-secondary btn-sm" type="button" (click)="remove(f.listingId)">Remove</button>
                </div>
              }
            </li>
          }
        </ul>
        @if (totalPages() > 1) {
          <nav class="pager" aria-label="Pagination">
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() <= 1" (click)="load(page() - 1)">Previous</button>
            <span>Page {{ page() }} of {{ totalPages() }}</span>
            <button class="btn btn-secondary btn-sm" type="button" [disabled]="page() >= totalPages()" (click)="load(page() + 1)">Next</button>
          </nav>
        }
      } @else if (!error()) {
        <div class="panel empty">
          <p>You have not saved a property yet.</p>
          <a class="btn btn-secondary" routerLink="/search">Browse properties</a>
        </div>
      }
    </div>
  `,
  styleUrl: './search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Saved implements OnInit {
  private readonly listings = inject(PublicListingsService);

  readonly items = signal<Favorite[]>([]);
  readonly page = signal(1);
  readonly pageSize = signal(24);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize())));
  readonly loading = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.error.set('');
    try {
      let result = await this.listings.favorites(page);
      // Removing the last property of a page: show the page before it.
      if (!result.items.length && page > 1) result = await this.listings.favorites(page - 1);
      this.items.set(result.items);
      this.page.set(result.page);
      this.pageSize.set(result.pageSize);
      this.totalCount.set(result.totalCount);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your saved properties.'));
    } finally {
      this.loading.set(false);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.listings.setSaved(id, false);
      await this.load(this.page());
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to remove this property.'));
    }
  }
}

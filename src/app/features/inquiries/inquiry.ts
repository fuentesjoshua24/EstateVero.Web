import { DatePipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { Inquiry as InquiryModel, InquiryMessage, MESSAGE_MAX_LENGTH } from '../../core/inquiries/inquiries.models';
import { formatPeso, LISTING_TYPE_LABELS, mediaUrl } from '../../core/listings/listings.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { LeadPanel } from './lead-panel';

/** Dates are shown in Philippine time, like everywhere else in the app. */
const MANILA = '+0800';

interface MessageDay {
  key: string;
  label: string;
  messages: InquiryMessage[];
}

/** One conversation: the messages, who the other member is and how to reach them, and the property it is about. */
@Component({
  selector: 'app-inquiry',
  imports: [DatePipe, LeadPanel, ReactiveFormsModule, RouterLink],
  template: `
    <div class="account-page conversation-page">
      @if (inquiry(); as i) {
        <p class="back"><a routerLink="/account/inquiries" [queryParams]="i.side === 'Sent' ? { side: 'Sent' } : {}">← Inquiries</a></p>
        <header class="page-header">
          <p class="eyebrow">{{ i.side === 'Sent' ? 'Your inquiry' : 'Inquiry from a buyer' }}</p>
          <h1>{{ i.listingTitle }}</h1>
          <p>Conversation with {{ i.otherName }} ({{ otherRole() }})</p>
          @if (i.otherPhone) {
            <!-- Phones and tablets: the contact card is below the messages, so the number is also offered here. -->
            <a class="btn btn-secondary btn-sm header-call" [href]="'tel:' + i.otherPhone">Call {{ i.otherPhone }}</a>
          }
        </header>

        <div class="layout">
          <section class="panel chat" aria-labelledby="messages-title">
            <h2 id="messages-title" class="panel-title">Messages</h2>

            @if (i.isLocked && i.side === 'Received') {
              <div class="alert alert-warning">
                This inquiry is above the number of new inquiries your plan includes per month. You can read and answer it with a bigger plan.
                <a routerLink="/account/subscription">See the plans</a>
              </div>
            } @else {
              @if (i.isLocked) {
                <p class="alert alert-info">Your message was sent. This seller may take longer to read it@if (i.otherPhone) {, so you can also call them}.</p>
              }

              @if (days().length) {
                <ol class="messages" aria-label="Messages">
                  @for (day of days(); track day.key) {
                    <li class="day" aria-hidden="true"><span>{{ day.label }}</span></li>
                    @for (m of day.messages; track m.id) {
                      <li class="message" [class.mine]="m.isMine">
                        <span class="sr-only">{{ m.isMine ? 'You' : i.otherName }}, {{ day.label }}:</span>
                        <p>{{ m.body }}</p>
                        <small>{{ m.isMine ? 'You' : i.otherName }} · <time [attr.datetime]="m.createdAt">{{ m.createdAt | date: 'h:mm a' : manila }}</time></small>
                      </li>
                    }
                  }
                </ol>
              } @else {
                <p class="no-messages">No messages yet.</p>
              }

              @if (i.canReply) {
                <form class="composer" (submit)="$event.preventDefault(); reply()" novalidate>
                  <div class="form-field">
                    <label for="reply">Your reply</label>
                    <textarea id="reply" rows="3" [formControl]="message" [attr.maxlength]="maxLength"
                      placeholder="Write a message…" aria-describedby="reply-help" (keydown)="sendOnShortcut($event)"></textarea>
                  </div>
                  @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
                  <div class="composer-actions">
                    <small id="reply-help">{{ length() }} / {{ maxLength }} · Ctrl + Enter to send</small>
                    <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send' }}</button>
                  </div>
                </form>
              } @else {
                <p class="alert alert-info">This member can no longer receive messages.</p>
              }
            }
          </section>

          <aside class="side">
            <section class="panel panel-body contact" aria-labelledby="contact-title">
              <h2 id="contact-title" class="panel-title">{{ i.side === 'Sent' ? 'Seller' : 'Buyer' }}</h2>
              <div class="person">
                <span class="avatar" aria-hidden="true">{{ initials() }}</span>
                <div>
                  <p class="name">{{ i.otherName }}</p>
                  <p class="role">{{ i.side === 'Sent' ? 'Selling this property' : 'Interested in your property' }}</p>
                </div>
              </div>
              <dl>
                <div>
                  <dt>Mobile number</dt>
                  <dd>
                    @if (i.otherPhone) { <a [href]="'tel:' + i.otherPhone">{{ i.otherPhone }}</a> }
                    @else { <span class="muted">Not shared</span> }
                  </dd>
                </div>
              </dl>
              @if (i.otherPhone) {
                <a class="btn btn-secondary btn-block" [href]="'tel:' + i.otherPhone">Call {{ firstName() }}</a>
              }
            </section>

            <section class="panel panel-body property" aria-labelledby="property-title">
              <h2 id="property-title" class="panel-title">Property</h2>
              @if (i.listingCoverUrl) { <img class="cover" [src]="media(i.listingCoverUrl)" alt="" loading="lazy" /> }
              <p class="property-name">{{ i.listingTitle }}</p>
              @if (i.listingType) {
                <p class="property-price">
                  <span class="price">{{ peso(i.listingPrice) }}@if (i.listingType === 'ForRent') { <small>/month</small> }</span>
                  <small>{{ typeLabels[i.listingType] }}@if (i.listingPriceNegotiable) { · Negotiable }</small>
                </p>
              }
              @if (i.side === 'Received') {
                <a class="btn btn-secondary btn-block" [routerLink]="['/account/listings', i.listingId]">Manage listing</a>
              } @else if (i.listingAvailable) {
                <a class="btn btn-secondary btn-block" [routerLink]="['/properties', i.listingId]">View property</a>
              } @else {
                <p><span class="badge">No longer available</span></p>
                <p class="muted">The seller sold, rented or withdrew it.</p>
              }
            </section>

            @if (i.lead; as lead) { <app-lead-panel [inquiryId]="i.id" [lead]="lead" (saved)="inquiry.set($event)" /> }
          </aside>
        </div>
      } @else if (error()) {
        <p class="back"><a routerLink="/account/inquiries">← Inquiries</a></p>
        <p class="alert" role="alert">{{ error() }}</p>
      } @else {
        <p role="status">Loading…</p>
      }
    </div>
  `,
  styleUrl: '../listings/listings.scss',
  styles: `
    .conversation-page { max-width: 1080px; }
    .page-header h1 { overflow-wrap: anywhere; }
    .header-call { margin-top: 12px; }
    @media (min-width: 900px) { .header-call { display: none; } }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-items: start; }
    @media (min-width: 900px) {
      .layout { grid-template-columns: minmax(0, 1fr) 300px; }
      .side { position: sticky; top: calc(var(--header-height) + 16px); }
    }
    .side { display: grid; gap: 16px; min-width: 0; }
    .side app-lead-panel { margin: 0; }
    .panel-title { margin: 0 0 12px; color: var(--color-muted); font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .muted { color: var(--color-muted); }

    .chat { display: grid; gap: 16px; padding: 18px 20px 20px; min-width: 0; }
    .chat .panel-title { margin: 0; }
    .chat .alert { margin: 0; }
    .messages { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 0; padding: 0; list-style: none; }
    .day { display: flex; align-items: center; gap: 12px; margin: 6px 0 2px; color: var(--color-muted); font-size: 12px; font-weight: 600; }
    .day::before, .day::after { content: ''; flex: 1; height: 1px; background: var(--color-border); }
    .message { justify-self: start; max-width: min(520px, 85%); padding: 10px 14px; border: 1px solid var(--color-border);
      border-radius: 14px 14px 14px 4px; background: var(--color-surface-2); }
    .message.mine { justify-self: end; border-color: var(--color-ink); border-radius: 14px 14px 4px 14px; color: var(--color-on-ink); background: var(--color-ink); }
    .message p { margin: 0 0 4px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
    .message small { color: var(--color-muted); font-size: 11px; }
    .message.mine small { color: var(--color-on-ink); opacity: 0.75; }
    .no-messages { margin: 0; color: var(--color-muted); }

    .composer { display: grid; gap: 10px; padding-top: 16px; border-top: 1px solid var(--color-border); }
    .composer .form-field { margin: 0; }
    .composer textarea { resize: vertical; min-height: 84px; }
    .composer-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .composer-actions small { color: var(--color-muted); font-size: 12px; }

    .person { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .avatar { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 50%;
      color: var(--color-on-ink); background: var(--color-accent-strong); font-size: 15px; font-weight: 700; }
    .person > div { min-width: 0; }
    .name { margin: 0; color: var(--color-heading); font-weight: 600; overflow-wrap: anywhere; }
    .role { margin: 2px 0 0; color: var(--color-muted); font-size: 13px; }
    dl { margin: 0 0 14px; }
    dt { color: var(--color-muted); font-size: 12px; }
    dd { margin: 2px 0 0; font-weight: 600; }
    .cover { display: block; width: 100%; aspect-ratio: 4 / 3; margin-bottom: 12px; border-radius: var(--radius);
      object-fit: cover; background: var(--color-accent-soft); }
    .property-name { margin: 0 0 12px; color: var(--color-heading); font-weight: 600; overflow-wrap: anywhere; }
    .property-name:has(+ .property-price) { margin-bottom: 4px; }
    .property .property-price { display: grid; gap: 2px; margin: 0 0 14px; }
    .property-price .price { color: var(--color-heading); font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .property-price .price small { color: var(--color-muted); font-size: 13px; font-weight: 400; }
    .property-price > small { color: var(--color-muted); font-size: 12px; }
    .property p { margin: 0 0 6px; font-size: 13px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inquiry implements OnInit {
  private readonly inquiries = inject(InquiriesService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  readonly manila = MANILA;
  readonly maxLength = MESSAGE_MAX_LENGTH;
  readonly media = mediaUrl;
  readonly peso = formatPeso;
  readonly typeLabels = LISTING_TYPE_LABELS;
  readonly inquiry = signal<InquiryModel | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MESSAGE_MAX_LENGTH)] });
  private readonly text = toSignal(this.message.valueChanges, { initialValue: this.message.value });
  /** Characters typed, shown next to the limit. */
  readonly length = computed(() => this.text().length);

  readonly otherRole = computed(() => (this.inquiry()?.side === 'Sent' ? 'seller' : 'buyer'));
  readonly firstName = computed(() => this.inquiry()?.otherName.trim().split(/\s+/)[0] ?? '');
  readonly initials = computed(() => {
    const words = (this.inquiry()?.otherName ?? '').trim().split(/\s+/).filter(Boolean);
    return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?';
  });

  /** Messages grouped by day (Philippine time), labelled Today, Yesterday or the date. */
  readonly days = computed<MessageDay[]>(() => {
    const messages = this.inquiry()?.messages ?? [];
    const today = this.dayKey(new Date());
    const yesterday = this.dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const days: MessageDay[] = [];
    for (const m of messages) {
      const key = this.dayKey(m.createdAt);
      let day = days.at(-1);
      if (day?.key !== key) {
        const label = key === today ? 'Today' : key === yesterday ? 'Yesterday' : formatDate(m.createdAt, 'EEEE, MMM d, y', 'en-US', MANILA);
        day = { key, label, messages: [] };
        days.push(day);
      }
      day.messages.push(m);
    }
    return days;
  });

  async ngOnInit(): Promise<void> {
    try {
      const inquiry = await this.inquiries.get(this.id);
      this.inquiry.set(inquiry);
      // Not worth an error message: it only stays marked as new.
      if (inquiry.unread && !(inquiry.isLocked && inquiry.side === 'Received')) this.inquiries.markRead(this.id).catch(() => undefined);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load this conversation.'));
    }
  }

  sendOnShortcut(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void this.reply();
    }
  }

  async reply(): Promise<void> {
    const text = this.message.value.trim();
    if (this.busy()) return;
    if (!text) return this.error.set('Write a message.');
    this.busy.set(true);
    this.error.set('');
    try {
      this.inquiry.set(await this.inquiries.reply(this.id, text));
      this.message.reset();
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to send your reply.'));
    } finally {
      this.busy.set(false);
    }
  }

  private dayKey(date: string | Date): string {
    return formatDate(date, 'yyyy-MM-dd', 'en-US', MANILA);
  }
}

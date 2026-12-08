import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { Inquiry as InquiryModel, MESSAGE_MAX_LENGTH } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { LeadPanel } from './lead-panel';

/** One conversation. Opening it marks it read. */
@Component({
  selector: 'app-inquiry',
  imports: [DatePipe, LeadPanel, ReactiveFormsModule, RouterLink],
  template: `
    <div class="account-page">
      @if (inquiry(); as i) {
        <p class="back"><a routerLink="/account/inquiries" [queryParams]="i.side === 'Sent' ? { side: 'Sent' } : {}">← Inquiries</a></p>
        <header class="page-header">
          <p class="eyebrow">{{ i.side === 'Sent' ? 'Seller' : 'Buyer' }}</p>
          <h1>{{ i.otherName }}</h1>
          <p>
            @if (i.side === 'Received') {
              <a [routerLink]="['/account/listings', i.listingId]">{{ i.listingTitle }}</a>
            } @else if (i.listingAvailable) {
              <a [routerLink]="['/properties', i.listingId]">{{ i.listingTitle }}</a>
            } @else {
              {{ i.listingTitle }} (no longer available)
            }
          </p>
          @if (i.otherPhone) { <p><a [href]="'tel:' + i.otherPhone">{{ i.otherPhone }}</a></p> }
        </header>

        @if (i.isLocked && i.side === 'Received') {
          <div class="alert alert-warning">
            This inquiry is above the number of new inquiries your plan includes per month. You can read and answer it with a bigger plan.
            <a routerLink="/account/subscription">See the plans</a>
          </div>
        } @else {
        @if (i.isLocked) {
          <p class="alert alert-info">Your message was sent. This seller may take longer to read it@if (i.otherPhone) {, so you can also call them}.</p>
        }
        @if (i.lead; as lead) { <app-lead-panel [inquiryId]="i.id" [lead]="lead" (saved)="inquiry.set($event)" /> }
        <ol class="messages" aria-label="Messages">
          @for (m of i.messages; track m.id) {
            <li [class.mine]="m.isMine">
              <p>{{ m.body }}</p>
              <small>{{ m.isMine ? 'You' : i.otherName }} · {{ m.createdAt | date: 'MMM d, y, h:mm a' : '+0800' }}</small>
            </li>
          }
        </ol>

        @if (i.canReply) {
          <form (submit)="$event.preventDefault(); reply()" novalidate>
            <div class="form-field">
              <label for="reply">Your reply</label>
              <textarea id="reply" [formControl]="message" [attr.maxlength]="maxLength"></textarea>
            </div>
            @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
            <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send' }}</button>
          </form>
        } @else {
          <p class="alert alert-info">This member can no longer receive messages.</p>
        }
        }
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
    .messages { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; margin: 0 0 24px; padding: 0; list-style: none; }
    .messages li { justify-self: start; max-width: min(560px, 88%); padding: 12px 14px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
    .messages li.mine { justify-self: end; background: var(--color-accent-soft); }
    .messages p { margin: 0 0 6px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
    .messages small { color: var(--color-muted); font-size: 12px; }
    form { display: grid; justify-items: start; gap: 12px; }
    form .form-field { width: 100%; }
    form .alert { margin: 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inquiry implements OnInit {
  private readonly inquiries = inject(InquiriesService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  readonly maxLength = MESSAGE_MAX_LENGTH;
  readonly inquiry = signal<InquiryModel | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MESSAGE_MAX_LENGTH)] });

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
}

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InquirySummary, LEAD_STAGE_LABELS } from '../../core/inquiries/inquiries.models';

/** Conversation rows, shared by the inquiries page and the dashboard. */
@Component({
  selector: 'app-inquiry-list',
  imports: [DatePipe, RouterLink],
  template: `
    <ul>
      @for (i of items(); track i.id) {
        <li class="panel" [class.unread]="i.unread">
          <a [routerLink]="['/account/inquiries', i.id]">
            <span class="top">
              <strong>@if (i.unread) { <span class="badge badge-primary">New</span>{{ ' ' }}}{{ i.otherName }}</strong>
              <small>{{ i.lastMessageAt | date: 'MMM d, y, h:mm a' : '+0800' }}</small>
            </span>
            <small>{{ i.listingTitle }}</small>
            @if (i.isLocked && i.side === 'Received') {
              <span class="message">Above the monthly limit of your plan. Opens with a bigger plan.</span>
            } @else {
              <span class="message">{{ i.lastMessageIsMine ? 'You: ' : '' }}{{ i.lastMessage }}</span>
            }
            @if (i.stage) {
              <span class="lead"><span class="badge">{{ stages[i.stage] }}</span>@if (i.followUpOn) { <small>Follow up on {{ i.followUpOn | date: 'MMM d, y' }}</small> }</span>
            }
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; margin: 0; padding: 0; list-style: none; }
    li { margin: 0; }
    .unread { border-left: 3px solid var(--color-ink); }
    a { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 14px 16px; color: var(--color-text); text-decoration: none; }
    a:hover strong { text-decoration: underline; text-underline-offset: 3px; }
    .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; }
    strong { color: var(--color-heading); font-size: 14px; overflow-wrap: anywhere; }
    small { color: var(--color-muted); font-size: 12px; overflow-wrap: anywhere; }
    .lead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .message { overflow: hidden; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InquiryList {
  readonly items = input.required<InquirySummary[]>();
  readonly stages = LEAD_STAGE_LABELS;
}

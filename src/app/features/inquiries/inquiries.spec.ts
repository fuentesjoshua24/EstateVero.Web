import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { conversation, inquiryRow } from '../../../testing/inquiry-fixtures';
import { pageOf } from '../../../testing/public-listing-fixtures';
import { API, member } from '../../../testing/test-users';
import { AuthService } from '../../core/auth/auth.service';
import { Inquiry as InquiryModel, LeadStages } from '../../core/inquiries/inquiries.models';
import { Dashboard } from '../account/dashboard';
import { Inquiries } from './inquiries';
import { Inquiry } from './inquiry';

let http: HttpTestingController;
let el: HTMLElement;
let fixture: ComponentFixture<unknown>;
let query: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

const settle = async () => {
  for (let i = 0; i < 2; i++) {
    await fixture.whenStable();
    fixture.detectChanges();
  }
};
const create = (component: Type<unknown>, stubRoute = true) => {
  query = new BehaviorSubject(convertToParamMap({}));
  const route = { queryParamMap: query, snapshot: { paramMap: convertToParamMap({ id: 'inquiry-1' }) } };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      ...(stubRoute ? [{ provide: ActivatedRoute, useValue: route }] : []),
    ],
  });
  http = TestBed.inject(HttpTestingController);
  TestBed.inject(AuthService).currentUser.set(member);
  fixture = TestBed.createComponent(component);
  el = fixture.nativeElement;
  fixture.detectChanges();
};

describe('Inquiries', () => {
  afterEach(() => http.verify());

  it('lists received inquiries and switches to the sent ones', async () => {
    create(Inquiries);
    http.expectOne(`${API}/account/inquiries?side=Received&page=1`).flush(pageOf([inquiryRow()]));
    await settle();
    const row = el.querySelector('app-inquiry-list a')!;
    expect(row.getAttribute('href')).toBe('/account/inquiries/inquiry-1');
    expect(row.textContent).toContain('New Pedro Cruz');
    expect(row.textContent).toContain('Is this still available?');

    query.next(convertToParamMap({ side: 'Sent' }));
    http.expectOne(`${API}/account/inquiries?side=Sent&page=1`)
      .flush(pageOf([inquiryRow({ side: 'Sent', unread: false, lastMessageIsMine: true })]));
    await settle();
    expect(el.querySelector('app-inquiry-list a')?.textContent).toContain('You: Is this still available?');
    expect(el.querySelector('app-inquiry-list .badge')).toBeNull();
  });

  it('filters leads when the plan has lead tools and explains locked inquiries', async () => {
    create(Inquiries);
    const page = { ...pageOf([inquiryRow()]), leadTools: true, inquiryLimit: 5, lockedCount: 2 };
    http.expectOne(`${API}/account/inquiries?side=Received&page=1`).flush(page);
    await settle();
    expect(el.querySelector('.alert-warning')?.textContent).toContain('2 inquiries are above the 5 per month');
    const q = el.querySelector<HTMLInputElement>('#lead-q')!;
    q.value = ' Cruz ';
    q.dispatchEvent(new Event('input'));
    const stage = el.querySelector<HTMLSelectElement>('#lead-stage')!;
    stage.value = LeadStages[1];
    stage.dispatchEvent(new Event('change'));
    http.expectOne(`${API}/account/inquiries?side=Received&page=1&stage=${LeadStages[1]}&q=Cruz`).flush({ ...page, items: [], totalCount: 0 });
    await settle();
    expect(el.textContent).toContain('No inquiries match.');
  });

  it('ignores a late answer for the tab that was left', async () => {
    create(Inquiries);
    const received = http.expectOne(`${API}/account/inquiries?side=Received&page=1`);
    query.next(convertToParamMap({ side: 'Sent' }));
    http.expectOne(`${API}/account/inquiries?side=Sent&page=1`).flush(pageOf([]));
    received.flush(pageOf([inquiryRow()]));
    await settle();
    expect(el.textContent).toContain('You have not contacted a seller yet.');
    expect(el.querySelector('app-inquiry-list')).toBeNull();
  });
});

describe('Inquiry', () => {
  const url = `${API}/account/inquiries/inquiry-1`;
  const open = async (inquiry: InquiryModel) => {
    create(Inquiry);
    http.expectOne(url).flush(inquiry);
    await settle();
  };
  const reply = (text: string) => {
    const box = el.querySelector<HTMLTextAreaElement>('#reply')!;
    box.value = text;
    box.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  afterEach(() => http.verify());

  it('shows the conversation, marks it read and replies', async () => {
    await open(conversation({ unread: true, otherPhone: '+639181234567' }));
    http.expectOne(`${url}/read`).flush(null, { status: 204, statusText: 'No Content' });
    expect(el.querySelector('a[href="/account/listings/listing-1"]')).not.toBeNull();
    expect(el.querySelector('a[href="tel:+639181234567"]')).not.toBeNull();

    reply('  ');
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Write a message.');
    reply(' Yes, it is. ');
    const request = http.expectOne(`${url}/messages`);
    expect(request.request.body).toEqual({ message: 'Yes, it is.' });
    request.flush(conversation({
      messages: [...conversation().messages, { id: 'message-2', isMine: true, body: 'Yes, it is.', createdAt: '2026-12-07T02:00:00Z' }],
    }));
    await settle();
    expect(el.querySelector('.messages .mine')?.textContent).toContain('Yes, it is.');
    expect(el.querySelector<HTMLTextAreaElement>('#reply')!.value).toBe('');
  });

  it('labels the other member, their number and the property', async () => {
    await open(conversation({ side: 'Sent', otherName: 'Maria Dela Santos', otherPhone: '+639181234567' }));
    expect(el.querySelector('h1')?.textContent).toBe('House in Teachers Village');
    expect(el.querySelector('.page-header')?.textContent).toContain('Conversation with Maria Dela Santos (seller)');
    expect(el.querySelector('#contact-title')?.textContent).toBe('Seller');
    expect(el.querySelector('.avatar')?.textContent).toBe('MS');
    expect(el.querySelector('.contact dt')?.textContent).toBe('Mobile number');
    expect(el.querySelector('.contact dd a')?.getAttribute('href')).toBe('tel:+639181234567');
    expect(el.querySelector('.contact .btn')?.textContent?.trim()).toBe('Call Maria');
    expect(el.querySelector('.property a')?.getAttribute('href')).toBe('/properties/listing-1');
    expect(el.querySelector('.property a')?.textContent?.trim()).toBe('View property');
  });

  it('says when no number was shared and links the seller to the listing', async () => {
    await open(conversation());
    expect(el.querySelector('#contact-title')?.textContent).toBe('Buyer');
    expect(el.querySelector('.contact dd')?.textContent?.trim()).toBe('Not shared');
    expect(el.querySelector('.contact .btn')).toBeNull();
    expect(el.querySelector('.property a')?.textContent?.trim()).toBe('Manage listing');
  });

  it('shows the property photo and price from the API', async () => {
    await open(conversation({
      side: 'Sent', listingCoverUrl: '/api/media/listings/listing-1/cover.jpg', listingPrice: 25000, listingPriceNegotiable: true, listingType: 'ForRent',
    }));
    expect(el.querySelector<HTMLImageElement>('.property img.cover')?.getAttribute('src')).toMatch(/\/api\/media\/listings\/listing-1\/cover\.jpg$/);
    expect(el.querySelector('.property-price .price')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('₱25,000/month');
    expect(el.querySelector('.property-price > small')?.textContent?.trim()).toBe('For rent · Negotiable');
  });

  it('leaves out the photo and price when the API does not send them', async () => {
    await open(conversation({ side: 'Sent', listingAvailable: false }));
    expect(el.querySelector('.property img')).toBeNull();
    expect(el.querySelector('.property-price')).toBeNull();
    expect(el.querySelector('.property .badge')?.textContent).toBe('No longer available');
  });

  it('groups messages by day in Philippine time and shows who wrote each', async () => {
    await open(conversation({
      messages: [
        { id: 'm1', isMine: false, body: 'Is this still available?', createdAt: '2026-12-06T15:30:00Z' }, // Dec 6, 11:30 PM
        { id: 'm2', isMine: true, body: 'Yes, it is.', createdAt: '2026-12-06T16:30:00Z' }, // Dec 7, 12:30 AM
        { id: 'm3', isMine: false, body: 'Can I visit?', createdAt: '2026-12-07T01:00:00Z' }, // Dec 7, 9:00 AM
      ],
    }));
    const days = [...el.querySelectorAll('.messages .day')].map((d) => d.textContent?.trim());
    expect(days).toEqual(['Sunday, Dec 6, 2026', 'Monday, Dec 7, 2026']);
    const bubbles = [...el.querySelectorAll('.messages .message small')].map((s) => s.textContent?.trim());
    expect(bubbles).toEqual(['Pedro Cruz · 11:30 PM', 'You · 12:30 AM', 'Pedro Cruz · 9:00 AM']);
    expect(el.querySelectorAll('.messages .mine').length).toBe(1);
  });

  it('counts characters and sends with Ctrl + Enter', async () => {
    await open(conversation());
    const box = el.querySelector<HTMLTextAreaElement>('#reply')!;
    box.value = 'Hello';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('#reply-help')?.textContent).toContain('5 / 2000');

    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    const request = http.expectOne(`${url}/messages`);
    expect(request.request.body).toEqual({ message: 'Hello' });
    request.flush(conversation());
    await settle();
    expect(el.querySelector('#reply-help')?.textContent).toContain('0 / 2000');
  });

  it('saves the private lead record and keeps unsaved text when the conversation changes', async () => {
    const lead = { stage: LeadStages[0], note: null, followUpOn: null, canEdit: true };
    await open(conversation({ lead }));
    const set = (selector: string, value: string, event: string) => {
      const control = el.querySelector<HTMLInputElement>(selector)!;
      control.value = value;
      control.dispatchEvent(new Event(event));
    };
    set('#lead-note', ' Wants a visit. ', 'input');
    set('#lead-date', '2026-12-12', 'input');
    (fixture as ComponentFixture<Inquiry>).componentInstance.inquiry.set(conversation({ lead: { ...lead } }));
    await settle();
    expect(el.querySelector<HTMLTextAreaElement>('#lead-note')!.value).toBe(' Wants a visit. ');

    set('#lead-stage', LeadStages[1], 'change');
    el.querySelector('app-lead-panel form')!.dispatchEvent(new Event('submit'));
    const request = http.expectOne(`${url}/lead`);
    const saved = { stage: LeadStages[1], note: 'Wants a visit.', followUpOn: '2026-12-12' };
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(saved);
    request.flush(conversation({ lead: { ...saved, canEdit: true } }));
    await settle();
    expect(el.querySelector('app-lead-panel [role="status"]')?.textContent).toBe('Saved.');
    expect(el.querySelector<HTMLTextAreaElement>('#lead-note')!.value).toBe('Wants a visit.');
  });

  it('keeps saved lead data readable without lead tools', async () => {
    await open(conversation({ lead: { stage: LeadStages[1], note: 'Wants a visit.', followUpOn: null, canEdit: false } }));
    expect(el.querySelector('app-lead-panel form')).toBeNull();
    expect(el.querySelector('app-lead-panel')?.textContent).toContain('Wants a visit.');
    expect(el.querySelector('app-lead-panel a')?.getAttribute('href')).toBe('/account/subscription');
  });

  it('shows a locked inquiry without its messages and does not mark it read', async () => {
    await open(conversation({ isLocked: true, unread: true, canReply: false, messages: [] }));
    expect(el.querySelector('.alert-warning a')?.getAttribute('href')).toBe('/account/subscription');
    expect(el.querySelector('.messages')).toBeNull();
    expect(el.querySelector('#reply')).toBeNull();
  });

  it('keeps the text when a reply fails', async () => {
    await open(conversation());
    reply('Hello');
    http.expectOne(`${url}/messages`).flush({ title: 'Too many requests.' }, { status: 429, statusText: 'Too Many Requests' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Too many requests.');
    expect(el.querySelector<HTMLTextAreaElement>('#reply')!.value).toBe('Hello');
  });

  it('explains an unavailable listing and a closed conversation', async () => {
    await open(conversation({ side: 'Sent', listingAvailable: false, canReply: false }));
    expect(el.querySelector('.property .badge')?.textContent).toBe('No longer available');
    expect(el.querySelector('a[href^="/properties/"]')).toBeNull();
    expect(el.querySelector('#reply')).toBeNull();
    expect(el.textContent).toContain('can no longer receive messages');
  });

  it('shows an error for a conversation that does not exist', async () => {
    create(Inquiry);
    http.expectOne(url).flush({ title: 'Conversation not found.' }, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Conversation not found.');
  });
});

describe('Dashboard', () => {
  it('shows selling and buying counts with the latest inquiries', async () => {
    create(Dashboard, false);
    http.expectOne(`${API}/account/dashboard`).flush({
      savedProperties: 1, sentInquiries: 3, unreadReplies: 1, draftListings: 2, pendingListings: 1, publishedListings: 4, rejectedListings: 0,
      archivedListings: 0, timesSaved: 7, receivedInquiries: 5, unreadInquiries: 2, recentInquiries: [inquiryRow()],
    });
    await settle();
    const tiles = [...el.querySelectorAll('.tiles li')].map((t) => t.textContent?.trim());
    expect(tiles).toEqual([
      '2 new of 5 received inquiries', '4 published', '1 waiting for review', '2 drafts', '7 times your published listings were saved',
      '1 saved property', '1 with new replies, of 3 sent',
    ]);
    expect(el.querySelector('h1')?.textContent).toBe('Hello, Maria');
    expect(el.querySelector('app-inquiry-list a')?.getAttribute('href')).toBe('/account/inquiries/inquiry-1');
    http.verify();
  });
});

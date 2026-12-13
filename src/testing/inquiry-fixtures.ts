import { AdminReport, Inquiry, InquirySummary } from '../app/core/inquiries/inquiries.models';

/** Shared fixtures for inquiry and report tests (not shown in the app). */
export function inquiryRow(overrides: Partial<InquirySummary> = {}): InquirySummary {
  return {
    id: 'inquiry-1', listingId: 'listing-1', listingTitle: 'House in Teachers Village', side: 'Received', otherName: 'Pedro Cruz',
    lastMessage: 'Is this still available?', lastMessageIsMine: false, lastMessageAt: '2026-12-07T01:00:00Z', unread: true, isLocked: false, stage: null, followUpOn: null, ...overrides,
  };
}

export function conversation(overrides: Partial<Inquiry> = {}): Inquiry {
  return {
    id: 'inquiry-1', listingId: 'listing-1', listingTitle: 'House in Teachers Village', listingAvailable: true,
    listingCoverUrl: null, listingPrice: null, listingPriceNegotiable: false, listingType: null, side: 'Received',
    otherName: 'Pedro Cruz', otherPhone: null, canReply: true, unread: false,
    messages: [{ id: 'message-1', isMine: false, body: 'Is this still available?', createdAt: '2026-12-07T01:00:00Z' }],
    isLocked: false, lead: null, ...overrides,
  };
}

export function report(overrides: Partial<AdminReport> = {}): AdminReport {
  return {
    id: 'report-1', version: 'AAAAAAAAB9M=', listingId: 'listing-1', listingTitle: 'House in Teachers Village', listingStatus: 'Approved',
    sellerEmail: 'maria@example.test', reason: 'Fraud', details: 'Asked for a deposit before a visit.', reporterName: 'Pedro Cruz',
    reporterEmail: 'pedro@example.test', status: 'Open', createdAt: '2026-12-07T01:00:00Z', reviewedAt: null, reviewNote: null, canReview: true, ...overrides,
  };
}

import { ListingStatus, ListingType } from '../listings/listings.models';

export const MESSAGE_MAX_LENGTH = 2000;

export type InquirySide = 'Received' | 'Sent';

export const LEAD_STAGE_LABELS = {
  New: 'New', Contacted: 'Contacted', Viewing: 'Viewing', Negotiating: 'Negotiating', Won: 'Won', Lost: 'Lost',
} as const;
export type LeadStage = keyof typeof LEAD_STAGE_LABELS;
export const LeadStages = Object.keys(LEAD_STAGE_LABELS) as LeadStage[];
export const LEAD_NOTE_MAX_LENGTH = 1000;

/** The seller's own record of a buyer. Buyers never get it. */
export interface Lead {
  stage: LeadStage;
  note: string | null;
  /** yyyy-MM-dd */
  followUpOn: string | null;
  /** The seller's plan includes lead tools. */
  canEdit: boolean;
}

export type SaveLead = Omit<Lead, 'canEdit'>;

/** Filters for received inquiries; they need lead tools. */
export interface LeadFilter {
  stage: LeadStage | null;
  followUpDue: boolean;
  q: string;
}

export interface InquirySummary {
  id: string;
  listingId: string;
  listingTitle: string;
  side: InquirySide;
  otherName: string;
  lastMessage: string;
  lastMessageIsMine: boolean;
  lastMessageAt: string;
  unread: boolean;
  /** Above the seller's monthly limit. The seller gets no name and no message. */
  isLocked: boolean;
  stage: LeadStage | null;
  followUpOn: string | null;
}

export interface InquiryPage {
  items: InquirySummary[];
  page: number;
  pageSize: number;
  totalCount: number;
  leadTools: boolean;
  inquiryLimit: number | null;
  lockedCount: number;
}

export interface InquiryMessage {
  id: string;
  isMine: boolean;
  body: string;
  createdAt: string;
}

export interface Inquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  listingAvailable: boolean;
  /** Cover photo, price and type: always for the seller, for the buyer while the listing is public. */
  listingCoverUrl: string | null;
  listingPrice: number | null;
  listingPriceNegotiable: boolean;
  listingType: ListingType | null;
  side: InquirySide;
  otherName: string;
  otherPhone: string | null;
  canReply: boolean;
  unread: boolean;
  messages: InquiryMessage[];
  isLocked: boolean;
  /** Only for the seller, once the inquiry is open. */
  lead: Lead | null;
}

export interface Dashboard {
  savedProperties: number;
  sentInquiries: number;
  unreadReplies: number;
  draftListings: number;
  pendingListings: number;
  publishedListings: number;
  rejectedListings: number;
  archivedListings: number;
  timesSaved: number;
  receivedInquiries: number;
  unreadInquiries: number;
  recentInquiries: InquirySummary[];
}

// ---- Reports ----

export const REPORT_REASON_LABELS = {
  Fraud: 'Scam or fraud',
  WrongInformation: 'Wrong information',
  NotAvailable: 'Already sold or rented',
  Duplicate: 'Duplicate listing',
  Inappropriate: 'Inappropriate content',
  Other: 'Something else',
} as const;
export type ReportReason = keyof typeof REPORT_REASON_LABELS;
export const ReportReasons = Object.keys(REPORT_REASON_LABELS) as ReportReason[];
export const REPORT_DETAILS_MAX_LENGTH = 1000;
export const REPORT_OTHER_MIN_LENGTH = 10;
export const REPORT_NOTE_MAX_LENGTH = 500;

export type ReportStatus = 'Open' | 'ActionTaken' | 'Dismissed';
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = { Open: 'Open', ActionTaken: 'Action taken', Dismissed: 'Dismissed' };
export const REPORT_STATUS_BADGES: Record<ReportStatus, string> = {
  Open: 'badge badge-warning',
  ActionTaken: 'badge badge-success',
  Dismissed: 'badge',
};

export interface AdminReport {
  id: string;
  version: string;
  listingId: string;
  listingTitle: string;
  listingStatus: ListingStatus;
  sellerEmail: string;
  reason: ReportReason;
  details: string | null;
  reporterName: string;
  reporterEmail: string;
  status: ReportStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  canReview: boolean;
}

import { LeadStage } from '../inquiries/inquiries.models';
import { ListingStatus } from './listings.models';

/** One Philippine calendar day (yyyy-MM-dd). */
export interface SellerDay {
  date: string;
  views: number;
  saves: number;
  inquiries: number;
}

export interface ListingPerformance {
  id: string;
  title: string;
  status: ListingStatus;
  views: number;
  saves: number;
  inquiries: number;
}

export interface SellerPerformance {
  /** Counted page visits, not different people. */
  views: number;
  saves: number;
  inquiries: number;
  daily: SellerDay[];
  listings: ListingPerformance[];
}

export interface LeadStatistics {
  received: number;
  answered: number;
  medianMinutesToAnswer: number | null;
  stages: { stage: LeadStage; count: number }[];
}

export interface SellerAnalytics {
  days: number;
  /** Null when the seller's plan does not include it. */
  performance: SellerPerformance | null;
  leads: LeadStatistics | null;
}

/** "35 minutes", "5 hours", "2 days". */
export function durationLabel(minutes: number | null): string {
  if (minutes === null) return '—';
  const unit = (value: number, name: string) => `${value} ${name}${value === 1 ? '' : 's'}`;
  if (minutes < 1) return 'under 1 minute';
  if (minutes < 60) return unit(minutes, 'minute');
  return minutes < 48 * 60 ? unit(Math.round(minutes / 60), 'hour') : unit(Math.round(minutes / (24 * 60)), 'day');
}

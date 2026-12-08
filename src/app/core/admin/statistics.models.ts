export const STATISTICS_DAYS = [7, 30, 90] as const;
export type StatisticsDays = (typeof STATISTICS_DAYS)[number];

/** One Philippine calendar day (yyyy-MM-dd). */
export interface DailyStatistics {
  date: string;
  newMembers: number;
  submittedListings: number;
  inquiries: number;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface Statistics {
  days: number;
  members: number;
  sellers: number;
  verifiedAgents: number;
  publicListings: number;
  forSale: number;
  forRent: number;
  newMembers: number;
  submittedListings: number;
  approvedListings: number;
  rejectedListings: number;
  inquiries: number;
  savedProperties: number;
  reports: number;
  daily: DailyStatistics[];
  categories: NamedCount[];
  cities: NamedCount[];
}

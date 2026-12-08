import { Statistics } from '../app/core/admin/statistics.models';

/** Shared fixture for analytics tests (not shown in the app). */
export function statistics(overrides: Partial<Statistics> = {}): Statistics {
  return {
    days: 30, members: 120, sellers: 15, verifiedAgents: 4, publicListings: 9, forSale: 6, forRent: 3, newMembers: 12, submittedListings: 5,
    approvedListings: 4, rejectedListings: 1, inquiries: 8, savedProperties: 20, reports: 2,
    daily: [
      { date: '2026-12-06', newMembers: 8, submittedListings: 5, inquiries: 0 },
      { date: '2026-12-07', newMembers: 4, submittedListings: 0, inquiries: 8 },
    ],
    categories: [{ name: 'House & Lot', count: 6 }, { name: 'Condominium', count: 3 }],
    cities: [{ name: 'Quezon City, Metro Manila', count: 9 }],
    ...overrides,
  };
}

export interface NavItem {
  label: string;
  path: string;
  /** SVG path data (24x24 viewBox). */
  icon: string;
  /** Match the path exactly for the active state (the overview at /admin). */
  exact?: boolean;
}

/** Admin sidebar entries. Every page needs the Admin role (routes and the API enforce the same). */
export const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Overview',
    path: '/admin',
    exact: true,
    icon: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  },
  {
    label: 'Listings',
    path: '/admin/listings',
    icon: 'M12 3 2 11h3v9h6v-6h2v6h6v-9h3L12 3Z',
  },
  {
    label: 'Agent verifications',
    path: '/admin/agent-licenses',
    icon: 'M12 1 3 5v6c0 5.6 3.8 10.7 9 12 5.2-1.3 9-6.4 9-12V5l-9-4Zm-2 16-4-4 1.4-1.4L10 14.2l6.6-6.6L18 9l-8 8Z',
  },
  {
    label: 'Reports',
    path: '/admin/reports',
    icon: 'M5 3v18h2v-7h5l1 2h7V5h-6l-1-2H5Z',
  },
  {
    label: 'Analytics',
    path: '/admin/analytics',
    icon: 'M4 20V10h4v10H4Zm6 0V4h4v16h-4Zm6 0v-7h4v7h-4Z',
  },
  {
    label: 'Promotions',
    path: '/admin/promotions',
    icon: 'm12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2Z',
  },
  {
    label: 'Plans',
    path: '/admin/plans',
    icon: 'M12 2 2 7l10 5 10-5-10-5Zm0 12.2L4.2 10.3 2 11.5l10 5 10-5-2.2-1.2L12 14.2Zm0 4.5-7.8-3.9L2 16l10 5 10-5-2.2-1.2-7.8 3.9Z',
  },
  {
    label: 'Badges',
    path: '/admin/badges',
    icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 15-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8l-9 9Z',
  },
  {
    label: 'Advertising',
    path: '/admin/advertising',
    icon: 'M3 9v6h4l6 5V4L7 9H3Zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4ZM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z',
  },
  {
    label: 'Payments',
    path: '/admin/payments',
    icon: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 14H4v-6h16v6Zm0-10H4V6h16v2Z',
  },
  {
    label: 'Categories',
    path: '/admin/categories',
    icon: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  },
  {
    label: 'Users',
    path: '/admin/users',
    icon: 'M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3Zm-8 0c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.3 0-7 1.2-7 3.5V20h14v-3.5C15 14.2 10.3 13 8 13Zm8 0c-.3 0-.7 0-1.1.1 1.3.9 2.1 2.1 2.1 3.4V20h7v-3.5c0-2.3-4.7-3.5-7-3.5Z',
  },
  {
    label: 'Audit log',
    path: '/admin/audit-log',
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm2 16H8v-2h8v2Zm0-4H8v-2h8v2Zm-3-5V3.5L18.5 9H13Z',
  },
  {
    label: 'Settings',
    path: '/admin/settings',
    icon: 'M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5-2.2-1.6ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z',
  },
];

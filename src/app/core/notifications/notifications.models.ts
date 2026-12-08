export type NotificationKind = 'Account' | 'Listing' | 'Inquiry' | 'Report' | 'Payment';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** Site path to open. */
  link: string;
  createdAt: string;
  isRead: boolean;
}

export interface NotificationPage {
  items: AppNotification[];
  page: number;
  pageSize: number;
  totalCount: number;
  unreadCount: number;
}

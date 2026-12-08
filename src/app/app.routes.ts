import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    // Admin area: sidebar layout, Admin role only. The API enforces the same rule (403) regardless.
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./layout/admin-shell/admin-shell').then((m) => m.AdminShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Overview · EstateVero Admin',
        loadComponent: () => import('./features/admin/overview/admin-overview').then((m) => m.AdminOverview),
      },
      {
        path: 'listings',
        title: 'Listings · EstateVero Admin',
        loadComponent: () => import('./features/admin/moderation/admin-listings').then((m) => m.AdminListings),
      },
      {
        path: 'listings/:id',
        title: 'Listing review · EstateVero Admin',
        loadComponent: () => import('./features/admin/moderation/admin-listing-review').then((m) => m.AdminListingReview),
      },
      {
        path: 'agent-licenses',
        title: 'Agent verifications · EstateVero Admin',
        loadComponent: () => import('./features/admin/moderation/admin-licenses').then((m) => m.AdminLicenses),
      },
      {
        path: 'agent-licenses/:id',
        title: 'Agent license review · EstateVero Admin',
        loadComponent: () => import('./features/admin/moderation/admin-license-review').then((m) => m.AdminLicenseReview),
      },
      {
        path: 'reports',
        title: 'Reported properties · EstateVero Admin',
        loadComponent: () => import('./features/admin/reports/admin-reports').then((m) => m.AdminReports),
      },
      {
        path: 'analytics',
        title: 'Analytics · EstateVero Admin',
        loadComponent: () => import('./features/admin/analytics/admin-analytics').then((m) => m.AdminAnalytics),
      },
      {
        path: 'promotions',
        title: 'Promotions and prices · EstateVero Admin',
        loadComponent: () => import('./features/admin/payments/admin-promotions').then((m) => m.AdminPromotions),
      },
      {
        path: 'plans',
        title: 'Subscription plans · EstateVero Admin',
        loadComponent: () => import('./features/admin/payments/admin-plans').then((m) => m.AdminPlans),
      },
      {
        path: 'badges',
        title: 'Badges · EstateVero Admin',
        loadComponent: () => import('./features/admin/payments/admin-badges').then((m) => m.AdminBadges),
      },
      {
        path: 'advertising',
        title: 'Advertising · EstateVero Admin',
        loadComponent: () => import('./features/admin/advertising/admin-advertising').then((m) => m.AdminAdvertising),
      },
      {
        path: 'payments',
        title: 'Payments · EstateVero Admin',
        loadComponent: () => import('./features/admin/payments/admin-payments').then((m) => m.AdminPayments),
      },
      {
        path: 'categories',
        title: 'Categories and amenities · EstateVero Admin',
        loadComponent: () => import('./features/admin/catalog/admin-catalog').then((m) => m.AdminCatalog),
      },
      {
        path: 'users',
        title: 'Users · EstateVero Admin',
        loadComponent: () => import('./features/admin/users/admin-users').then((m) => m.AdminUsers),
      },
      {
        path: 'audit-log',
        title: 'Audit log · EstateVero Admin',
        loadComponent: () => import('./features/admin/audit-log/admin-audit-log').then((m) => m.AdminAuditLog),
      },
      {
        path: 'settings',
        title: 'Settings · EstateVero Admin',
        loadComponent: () => import('./features/admin/settings/admin-settings').then((m) => m.AdminSettings),
      },
    ],
  },
  {
    // Public site and member account: header/footer layout.
    path: '',
    loadComponent: () => import('./layout/store-layout/store-layout').then((m) => m.StoreLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'EstateVero · Homes and lots for sale and rent',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'search',
        title: 'Search properties · EstateVero',
        loadComponent: () => import('./features/properties/search').then((m) => m.Search),
      },
      {
        // The page replaces this title with the property's own once it has loaded.
        path: 'properties/:id',
        title: 'Property · EstateVero',
        loadComponent: () => import('./features/properties/property').then((m) => m.Property),
      },
      {
        path: 'login',
        title: 'Sign in · EstateVero',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login').then((m) => m.Login),
      },
      {
        // Target of the emailed or administrator-issued reset link (/reset-password#email=...&token=...).
        // No guard: a signed-in user following a reset link should still see the form.
        path: 'reset-password',
        title: 'Reset password · EstateVero',
        loadComponent: () => import('./features/auth/login').then((m) => m.Login),
      },
      {
        // Registration email verification uses an OTP; the address is a non-secret query parameter.
        path: 'verify-email',
        title: 'Verify email · EstateVero',
        loadComponent: () => import('./features/auth/verify-email').then((m) => m.VerifyEmail),
      },
      {
        path: 'accept-invitation',
        title: 'Accept administrator invitation · EstateVero',
        loadComponent: () => import('./features/auth/login').then((m) => m.Login),
      },
      {
        path: 'terms',
        title: 'Terms & Privacy · EstateVero',
        loadComponent: () => import('./features/legal/terms').then((m) => m.Terms),
      },
      {
        // "Post a property": the seller verification gate, then a new listing (REQUIREMENTS §6.1).
        path: 'sell',
        title: 'Post a property · EstateVero',
        canActivate: [authGuard],
        data: { postFlow: true },
        loadComponent: () => import('./features/listings/seller-profile').then((m) => m.SellerProfilePage),
      },
      {
        path: 'account/seller-profile',
        title: 'Seller profile · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/listings/seller-profile').then((m) => m.SellerProfilePage),
      },
      {
        path: 'account/listings',
        title: 'My listings · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/listings/my-listings').then((m) => m.MyListings),
      },
      {
        path: 'account/listings/new',
        title: 'New listing · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/listings/listing-editor').then((m) => m.ListingEditor),
      },
      {
        path: 'account/listings/:id',
        title: 'Edit listing · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/listings/listing-editor').then((m) => m.ListingEditor),
      },
      {
        path: 'account/listings/:id/promote',
        title: 'Promote a listing · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/payments/promote').then((m) => m.Promote),
      },
      {
        path: 'account/subscription',
        title: 'My plan · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/payments/subscription').then((m) => m.SubscriptionPage),
      },
      {
        path: 'account/badge',
        title: 'Verified badge · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/payments/badge').then((m) => m.BadgePage),
      },
      {
        path: 'account/analytics',
        title: 'Analytics · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/analytics/seller-analytics').then((m) => m.SellerAnalyticsPage),
      },
      {
        path: 'account/payments',
        title: 'Payments · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/payments/my-payments').then((m) => m.MyPayments),
      },
      {
        // The payment provider sends the member back here, paid or not.
        path: 'account/payments/:id',
        title: 'Payment · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/payments/payment').then((m) => m.PaymentPage),
      },
      {
        path: 'account/saved',
        title: 'Saved properties · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/properties/saved').then((m) => m.Saved),
      },
      {
        path: 'account/dashboard',
        title: 'Overview · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'account/inquiries',
        title: 'Inquiries · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/inquiries/inquiries').then((m) => m.Inquiries),
      },
      {
        path: 'account/inquiries/:id',
        title: 'Conversation · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/inquiries/inquiry').then((m) => m.Inquiry),
      },
      {
        path: 'account/notifications',
        title: 'Notifications · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/account-notifications').then((m) => m.AccountNotifications),
      },
      {
        path: 'account',
        title: 'My account · EstateVero',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account/account').then((m) => m.Account),
      },
      {
        path: '**',
        title: 'Page not found · EstateVero',
        loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];

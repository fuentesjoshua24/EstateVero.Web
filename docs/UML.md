# EstateVero – UML: system, database and flows

> Kept identical in `EstateVero.Web/docs` and `EstateVero.API/docs`. **Update this file in the same change whenever a
> table, column, relationship, status or flow changes** (see CLAUDE.md). Diagrams are Mermaid: they render on GitHub and
> in VS Code (Markdown preview with Mermaid support).
>
> Last updated: 2026-12-08 (Batch 9: advertising, badges, lead tools, seller analytics) —
> schema = 8 migrations (InitialCreate, SellerVerificationAndListings, ListingModeration, PublicListingsAndFavorites,
> InquiriesAndReports, PromotionsAndPayments, SubscriptionPlans,
> AdsBadgesLeadsAnalytics), 31 tables + `__EFMigrationsHistory`. Deploy script includes the EF
> migrations, the seeded roles, categories, amenities, starter promotion packages,
> starter plans, the two badges and three advertising slots (migration `HasData`).

Contents: [1 System](#1-system) · [2 Database](#2-database-er-diagram) · [3 Flows](#3-flows-sequence-diagrams) ·
[4 Flow → tables](#4-flow--tables-matrix)

---

## 1. System

```mermaid
flowchart LR
  Browser["Browser<br/>Angular SPA"] -->|"HTML, JS, CSS"| Worker["Cloudflare Worker<br/>src/worker.ts"]
  Worker -->|"/api/* proxied<br/>+ client IP & proxy secret"| API["EstateVero.API<br/>ASP.NET Core (.NET 10)"]
  API -->|"EF Core 10"| DB[("SQL Server<br/>estatevero")]
  API -->|"listing photos"| Disk[("Storage:LocalPath<br/>served at /api/media/*")]
  API -->|"PRC ID photos"| Private[("Storage:PrivatePath<br/>never served")]
  API -->|"MailKit SMTP"| SMTP["SMTP"]
  API -->|"create, read and close checkouts"| Pay["PayMongo"]
  Pay -->|"signed webhook"| API
  Browser -->|"pays on the hosted checkout page"| Pay
  Browser -->|"map tiles"| OSM["OpenStreetMap tile server"]
```

Cross-cutting on every API request: security headers + `no-store` for private paths → CSRF origin check (cookie
requests) → JWT cookie `estatevero_auth` (session version and roles re-read from the database) → rate limits →
`Policies.Admin` on admin endpoints → controller → service → one `SaveChanges` (with its `audit_log` row when an
administrator changes something).

---

## 2. Database (ER diagram)

Keys are GUIDs (`{Entity}Id`); times UTC `datetime2`; enums stored as strings. Only keys and the columns that drive
flows are shown; see `Data/Configurations/*` for every column.

```mermaid
erDiagram
  users ||--o{ role_mapping : has
  roles ||--o{ role_mapping : "assigned by"
  users ||--o{ audit_log : "acted (UserId, nullable)"
  users ||--o{ store_settings : "last changed by"
  users ||--o{ notifications : receives
  users ||--o| seller_profiles : "sells as"
  users ||--o| agent_licenses : "licensed as"
  users ||--o{ verification_documents : uploads
  users ||--o{ listings : "posts (SellerId)"
  categories ||--o{ listings : classifies
  listings ||--o{ listing_images : has
  listings ||--o{ listing_amenities : has
  amenities ||--o{ listing_amenities : "offered in"
  listings ||--o{ listing_status_history : "status changes"
  users ||--o{ favorites : saves
  listings ||--o{ favorites : "saved in"
  listings ||--o{ inquiries : "asked about in"
  users ||--o{ inquiries : "sends (BuyerId)"
  inquiries ||--|{ inquiry_messages : contains
  users ||--o{ inquiry_messages : "writes (SenderId)"
  listings ||--o{ property_reports : "reported in"
  users ||--o{ property_reports : "reports (ReporterId)"
  users ||--o{ payments : pays
  payments ||--|{ payment_history : "status changes"
  payments ||--o| listing_promotions : "pays for"
  listings ||--o{ listing_promotions : "promoted by"
  promotion_packages ||--o{ listing_promotions : "bought as"
  users ||--o{ pricing_change_history : "changed by"
  users ||--o{ user_subscriptions : "subscribes with"
  subscription_plans ||--o{ user_subscriptions : "bought as"
  payments ||--o| user_subscriptions : "pays for"
  user_subscriptions ||--o{ listing_promotions : "credits used for"
  users ||--o{ seller_badges : "shows"
  verification_services ||--o{ seller_badges : "bought as"
  payments ||--o| seller_badges : "pays for"
  advertisement_slots ||--o{ advertisements : "booked by"
  listings ||--o{ listing_daily_views : "viewed on"

  users {
    guid UserId PK
    string Email UK
    string PasswordHash
    string Status "Active|Suspended|Banned|Deactivated"
    int SessionVersion "bumped to revoke tokens"
    datetime EmailVerifiedAt
    string EmailVerificationTokenHash "HMAC of six-digit OTP"
    datetime EmailVerificationExpiresAt "one hour"
    string PasswordResetTokenHash "OTP or one-time grant hash"
    bool PasswordSetupRequired "invitation pending"
    datetime TermsAcceptedAt "nullable while invitation pending"
    bool MarketingOptIn
  }
  roles {
    guid RoleId PK
    string DisplayName UK "Member|Admin (seeded)"
    bool IsSystem
  }
  role_mapping {
    guid RoleMappingId PK
    guid UserId FK
    guid RoleId FK
  }
  audit_log {
    guid AuditLogEntryId PK
    guid UserId FK
    string Action
    string EntityType
    string EntityId
    string Summary
  }
  store_settings {
    guid StoreSettingId PK
    string Key UK "listings.max-images, listings.max-image-mb, ..."
    string Value
  }
  notifications {
    guid NotificationId PK
    guid UserId FK
    string Kind "Account|Listing|Inquiry|Report|Payment"
    datetime ReadAt
  }
  seller_profiles {
    guid SellerProfileId PK
    guid UserId FK,UK
    string LegalName
    string DisplayName
    string MobileNumber "+639XXXXXXXXX"
    string ProfileType "Owner|Agent"
    string City
    string Province
    datetime SellerTermsAcceptedAt
    datetime PrivacyConsentAt
  }
  agent_licenses {
    guid AgentLicenseId PK
    guid UserId FK,UK
    string Role "LicensedBroker|AccreditedSalesperson"
    string LicenseNumber
    date ExpiresOn "expired blocks posting"
    string SupervisingBrokerName "salesperson only"
    string AgencyName
    string Status "Unverified|Verified|Rejected"
    string RejectionReason
    datetime ReviewedAt "who: audit_log"
    string AgencyStatus "Unverified|Verified|Rejected, own check"
    string AgencyRejectionReason
    rowversion RowVersion "bumped by document uploads too"
  }
  verification_documents {
    guid VerificationDocumentId PK
    guid UserId FK
    string Kind "PrcIdFront|AgencyRegistration"
    string StorageKey "under Storage:PrivatePath"
  }
  categories {
    guid CategoryId PK
    string Name UK "seeded, admin-managed later"
    string Slug UK
    bool RequiresBedrooms
    bool RequiresBathrooms
    bool RequiresFloorArea
    bool RequiresLotArea
    bool IsActive
  }
  amenities {
    guid AmenityId PK
    string Name UK "seeded"
    bool IsActive
  }
  listings {
    guid ListingId PK
    guid SellerId FK
    guid CategoryId FK
    string Status "Draft|Pending|Approved|Rejected|Archived"
    string ListingType "ForSale|ForRent"
    string Title
    decimal Price "nullable until submitted"
    string City
    decimal Latitude
    decimal Longitude
    datetime OwnershipDeclaredAt
    datetime SubmittedAt "set once: blocks delete"
    datetime ApprovedAt
    string RejectionReason
    datetime FeaturedUntil "paid: top of the search"
    datetime HomepageUntil "paid: also on the home page"
    rowversion RowVersion
  }
  listing_images {
    guid ListingImageId PK
    guid ListingId FK
    string StorageKey "under Storage:LocalPath"
    string Kind "Photo|FloorPlan"
    bool IsCover "one photo"
    int SortOrder
  }
  listing_amenities {
    guid ListingId PK,FK
    guid AmenityId PK,FK
  }
  listing_status_history {
    guid ListingStatusChangeId PK
    guid ListingId FK
    string FromStatus
    string ToStatus
    guid ChangedByUserId
    string Reason
  }
  favorites {
    guid UserId PK,FK
    guid ListingId PK,FK
    datetime CreatedAt
  }
  inquiries {
    guid InquiryId PK
    guid ListingId FK "unique with BuyerId"
    guid BuyerId FK "the seller is listings.SellerId"
    string ListingTitle "snapshot"
    bool SharePhone "buyer's number visible to the seller"
    bool BuyerHasUnread
    bool SellerHasUnread
    datetime LastMessageAt
    bool IsLocked "above the seller's monthly limit"
    string Stage "New|Contacted|Viewing|Negotiating|Won|Lost"
    string SellerNote "private, max 1000"
    date FollowUpOn "private"
  }
  inquiry_messages {
    guid InquiryMessageId PK
    guid InquiryId FK
    guid SenderId FK
    string Body "max 2000"
    datetime CreatedAt
  }
  property_reports {
    guid PropertyReportId PK
    guid ListingId FK "one open report per reporter"
    guid ReporterId FK
    string ListingTitle "snapshot"
    string Reason "Fraud|WrongInformation|NotAvailable|Duplicate|Inappropriate|Other"
    string Details
    string Status "Open|ActionTaken|Dismissed"
    datetime ReviewedAt
    guid ReviewedByUserId
    string ReviewNote "administrators only"
    rowversion RowVersion
  }
  promotion_packages {
    guid PromotionPackageId PK
    string Name UK
    string Description
    decimal Price "PHP, for new purchases"
    int DurationDays
    string Placement "Search|Homepage"
    int SortOrder
    bool IsActive
  }
  payments {
    guid PaymentId PK
    guid UserId FK "unique with IdempotencyKey"
    guid IdempotencyKey
    string Reference UK "EV-..., shown to the member"
    string Description
    decimal Amount "PHP, as charged"
    string Status "Pending|Paid|Expired|Failed"
    string Gateway "PayMongo"
    string GatewayCheckoutId UK
    string CheckoutUrl
    string GatewayPaymentId
    string Method "gcash, paymaya, card"
    datetime PaidAt
    rowversion RowVersion
  }
  payment_history {
    guid PaymentStatusChangeId PK
    guid PaymentId FK
    string FromStatus
    string ToStatus
    datetime CreatedAt
  }
  listing_promotions {
    guid ListingPromotionId PK
    guid ListingId FK
    guid PaymentId FK "unique; null for a credit"
    guid PromotionPackageId FK "null for a credit"
    guid UserSubscriptionId FK "only for a credit"
    string PackageName "snapshot, as are the next three"
    decimal Price
    int DurationDays
    string Placement
    datetime ActivatedAt "when paid"
  }
  pricing_change_history {
    guid PricingChangeId PK
    string ItemType "PromotionPackage|SubscriptionPlan|VerificationService|AdvertisementSlot"
    guid ItemId "no FK: unused items can be deleted"
    string ItemName
    string Field
    string OldValue
    string NewValue
    guid ChangedByUserId FK
  }
  subscription_plans {
    guid SubscriptionPlanId PK
    string Name UK
    string Description "benefits, shown to sellers"
    decimal MonthlyPrice "PHP, for new purchases and renewals"
    int ListingLimit "active listings"
    int FeaturedCredits "per month"
    int FeaturedCreditDays
    int InquiryLimit "new inquiries per month, null = no limit"
    bool LeadTools
    bool Analytics
    bool LeadAnalytics
    bool IsDefault "the one free plan (unique)"
    int SortOrder
    bool IsActive
  }
  user_subscriptions {
    guid UserSubscriptionId PK
    guid UserId FK
    guid PaymentId FK "unique"
    guid SubscriptionPlanId FK
    string PlanName "snapshot, as is everything up to LeadAnalytics"
    decimal Price
    int DurationMonths
    int ListingLimit
    int FeaturedCredits
    int FeaturedCreditDays
    int InquiryLimit "new inquiries per month, null = no limit"
    bool LeadTools
    bool Analytics
    bool LeadAnalytics
    int CreditsUsed
    datetime StartsAt "when paid, or after the running plan"
    datetime EndsAt
    datetime ReminderSentAt
    datetime EndNoticeAt
    datetime SettledAt "extra listings paused"
    rowversion RowVersion
  }
  verification_services {
    guid VerificationServiceId PK
    string Kind UK "VerifiedAgent|VerifiedAgency"
    string Name
    string Description
    decimal YearlyPrice "PHP, for new purchases and renewals"
    bool IsActive
  }
  seller_badges {
    guid SellerBadgeId PK
    guid UserId FK
    guid PaymentId FK "unique"
    guid VerificationServiceId FK
    string Kind "snapshot, as are the next three"
    string ServiceName
    decimal Price
    int DurationMonths
    datetime StartsAt "when paid, or after the running year"
    datetime EndsAt
    datetime ReminderSentAt
    datetime EndNoticeAt
    rowversion RowVersion
  }
  advertisement_slots {
    guid AdvertisementSlotId PK
    string Name UK
    string Placement "Homepage|Search|Property"
    decimal Price "PHP, for new campaigns"
    int DurationDays
    int SortOrder
    bool IsActive
  }
  advertisements {
    guid AdvertisementId PK
    guid AdvertisementSlotId FK
    string SlotName "snapshot, as are the next three"
    string Placement
    decimal Price
    int DurationDays
    string AdvertiserName
    string ContactEmail "not public"
    string Headline
    string LinkUrl "https only"
    string ImageKey "under Storage:LocalPath"
    datetime StartsAt
    datetime EndsAt
    datetime PaidAt "recorded by an administrator"
    string PaymentReference
    bool IsPaused
    int Views
    int Clicks
  }
  listing_daily_views {
    guid ListingId PK,FK
    date Date PK "Philippine day"
    int Views "no visitor data"
  }
```

---

## 3. Flows (sequence diagrams)

Legend: **R** = read, **W** = written. "Save" = one `SaveChanges` (one transaction).

### 3.1 Register, sign in, verify email, reset password

```mermaid
sequenceDiagram
  actor C as Member
  participant W as Web (Angular)
  participant A as API AuthService
  participant D as DB
  participant M as SMTP
  C->>W: Register (email, names, password, terms)
  W->>A: POST /api/auth/register
  A->>D: R users (email free?)
  A->>M: Six-digit email code (valid 1 hour), at most 20 s for connect + send, BEFORE anything is saved
  alt email sent
    A->>D: W users, role_mapping (Member), HMAC(code) · Save
    A-->>W: 201 message (no session)
    W-->>C: /verify-email
  else SMTP not configured, unreachable or refusing the address
    Note over A,D: nothing written - no account is kept
    A-->>W: 503 - could not send a code, check the address and retry, or contact an EstateVero administrator
    W-->>C: stays on the registration form with the details filled in
  end
  C->>W: Enters code at /verify-email
  W->>A: POST /api/auth/verify-email (email, code)
  A->>D: W users.EmailVerifiedAt, clear code and attempts
  opt Member closed the browser or lost the OTP
    C->>W: Clicks "Didn't verify your email? Resend a code"
    C->>W: Enters email only
    W->>A: POST /api/auth/resend-verification
    A->>D: Lookup account, if pending, replace OTP hash and expiry
    A->>M: Send new six-digit code (one-hour expiry)
    A-->>W: Same generic response for pending, verified and unknown emails
    W-->>C: Offer code entry, no account-existence disclosure
  end
  Note over D: OTP expiry invalidates the code only, pending accounts are not automatically deleted
  C->>W: Sign in
  W->>A: POST /api/auth/login (rate limited, lockout)
  A->>D: R users · W users (FailedLoginCount / LockoutEndsAt)
  Note over A: If Auth:RequireEmailVerification is true, unverified sign-in and sessions are refused
  C->>W: Forgot password
  W->>A: POST /api/auth/forgot-password
  Note over A: SMTP settings missing - 503 problem sending email, contact an EstateVero administrator (before any account lookup)
  A->>D: W users.PasswordResetTokenHash = HMAC(code)
  A->>M: Six-digit reset code (valid 1 hour)
  C->>W: Enters code, then chooses a new password
  W->>A: POST /api/auth/verify-password-reset-code
  A->>D: Exchange OTP hash for one-time grant hash (valid 1 hour)
  W->>A: POST /api/auth/reset-password
  A->>D: Consume grant, W users.PasswordHash, SessionVersion+1 (all sessions end)
```

### 3.2 Administrator invitation and admin access

```mermaid
sequenceDiagram
  actor S as Administrator
  actor I as Invitee
  participant W as Web
  participant A as API
  participant D as DB
  participant M as SMTP
  S->>W: Enter email and name
  W->>A: POST /api/admin/users/invitations
  A->>D: W users (PasswordSetupRequired), role_mapping (Member + Admin), audit_log · Save
  A->>M: Six-digit invitation code (valid 1 hour)
  I->>W: Open /accept-invitation and enter code, password and terms acceptance
  W->>A: POST /api/auth/accept-invitation
  A->>D: Verify code, W PasswordHash, EmailVerifiedAt, TermsAcceptedAt, clear pending state
  S->>W: Make administrator / Remove administrator access (another user only)
  W->>A: PUT /api/admin/users/{id}/admin
  A->>D: W role_mapping, users.SessionVersion+1, audit_log · Save
```

### 3.3 Deployment and first-administrator setup

```mermaid
sequenceDiagram
  actor O as Owner
  participant D as Deployment SQL
  participant DB as SQL Server
  participant A as API / DbSeeder
  O->>D: Run estatevero-migrations.sql
  D->>DB: Apply pending migrations (roles Member and Admin are seeded)
  Note over D,DB: No user or password is included
  O->>A: Configure Bootstrap email/password secret and start API
  A->>DB: Check for an existing administrator
  alt None exists and bootstrap email is configured
    A->>DB: Create verified account, hash password, assign Member + Admin
  else Matching account exists, no admin exists
    A->>DB: Promote configured account and record audit entry
  else An administrator already exists
    A->>DB: Leave accounts unchanged, ignore bootstrap settings
  end
  O->>A: Remove Bootstrap secrets after confirming first sign-in
```

### 3.4 Post a property: seller verification, draft, photos, submit

```mermaid
sequenceDiagram
  actor C as Member
  participant W as Web
  participant A as API
  participant D as DB
  participant P as Private storage
  participant S as Public storage
  C->>W: Post a property (/sell)
  W->>A: GET /api/account/seller-profile
  A->>D: R users, seller_profiles, agent_licenses, verification_documents
  A-->>W: missing items and canPost
  opt profile incomplete
    C->>W: Legal name, display name, mobile, Owner or Agent, city, Seller Terms, privacy consent
    W->>A: PUT /api/account/seller-profile
    A->>D: W seller_profiles, agent_licenses (changed license resets to Unverified) · Save
    opt Agent
      W->>A: POST /api/account/seller-profile/prc-id (JPEG/PNG/WebP detected from bytes)
      A->>P: Write file
      A->>D: W verification_documents (replace), agent_licenses.Status = Unverified · Save
      A->>P: Delete replaced file (after the save)
    end
  end
  C->>W: Basics (title, category, sale or rent)
  W->>A: POST /api/account/listings
  A->>A: Seller gate (403 PROFILE_INCOMPLETE + missing list)
  A->>D: W listings (Draft), listing_amenities, listing_status_history · Save
  C->>W: Details, price, address, pin, specifications
  W->>A: PUT /api/account/listings/{id} (Draft or Rejected only, rowversion → 409)
  A->>D: W listings, listing_amenities · Save
  C->>W: Upload photos / floor plans, cover, order
  W->>A: POST /api/account/listings/{id}/images
  A->>D: R store_settings (listings.max-images, listings.max-image-mb)
  A->>S: Write file
  A->>D: W listing_images (first photo becomes cover) · Save
  C->>W: Declare ownership or authority, Submit for review
  W->>A: POST /api/account/listings/{id}/submit
  A->>A: Seller gate again, then submission checklist (category flags, rent terms, photo, image limit)
  alt issues remain
    A-->>W: 400 - not ready to submit: list of issues
  else no free place in the plan (3.17)
    A-->>W: 409 LISTING_LIMIT, link to the plans
  else ready
    A->>D: W seller_profiles (RowVersion only), listings (Pending, SubmittedAt, OwnershipDeclaredAt), listing_status_history, notifications · Save
    A-->>W: Pending review (read-only until withdrawn)
  end
```

### 3.5 Listing status

```mermaid
stateDiagram-v2
  [*] --> Draft: create
  Draft --> Pending: submit (checklist passes)
  Rejected --> Pending: edit and resubmit
  Pending --> Draft: withdraw
  Approved --> Draft: withdraw
  Pending --> Approved: admin approves
  Pending --> Rejected: admin rejects with reason
  Draft --> Archived: seller archives or admin removes
  Pending --> Archived: seller archives or admin removes
  Approved --> Archived: seller archives or admin removes
  Rejected --> Archived: seller archives or admin removes
  Approved --> Paused: paid plan ended, above the limit
  Paused --> Approved: new plan starts, or resume in a free place
  Paused --> Draft: withdraw
  Paused --> Archived: seller archives or admin removes
  Archived --> Draft: restore
  Draft --> [*]: delete (never submitted only)
```

Pending and Approved listings are **active**: they take a place in the seller's plan. Only Draft and Rejected listings are editable. Every transition writes a `listing_status_history` row in the same save.
Administrators never moderate their own listings or review their own license (403).

### 3.6 Moderation: listing review and agent license review

```mermaid
sequenceDiagram
  actor S as Administrator
  participant W as Web (/admin)
  participant A as API
  participant D as DB
  participant P as Private storage
  S->>W: Listings (Pending review, oldest first)
  W->>A: GET /api/admin/listings?status=Pending
  A->>D: R listings, users, seller_profiles, agent_licenses, listing_images
  S->>W: Open a listing
  W->>A: GET /api/admin/listings/{id}
  A->>D: R listing, images, amenities, history, seller facts (gate re-checked)
  A-->>W: details + version (rowversion) + canApprove / approveProblem
  alt approve
    W->>A: POST /api/admin/listings/{id}/approve (version)
    A->>A: Pending? not own listing? seller can sign in and still post? category active?
    A->>D: W listings (Approved, ApprovedAt), listing_status_history, notifications, audit_log · Save (rowversion checked)
  else reject or remove (reason 10-500 characters)
    W->>A: POST /api/admin/listings/{id}/reject or /remove (version, reason)
    A->>D: W listings (Rejected + reason, or Archived), listing_status_history (reason), notifications, audit_log · Save
    Note over A,D: Remove also closes the listing's open property_reports as ActionTaken and notifies the reporters, in the same save
  end
  Note over A,D: version differs (seller changed it) - 409, the page reloads the current listing
  S->>W: Agent verifications (waiting for review)
  W->>A: GET /api/admin/agent-licenses/{id}
  A->>D: R agent_licenses, seller_profiles (Agent only), verification_documents, listings
  W->>A: GET /api/admin/agent-licenses/{id}/prc-id (admin session, no-store)
  A->>P: Read private file
  A-->>W: image bytes, shown from an in-memory object URL
  alt verify (unverified, not expired, PRC ID on file)
    W->>A: POST .../verify (version)
    A->>D: W agent_licenses (Verified, ReviewedAt), notifications, audit_log · Save
  else reject or revoke (reason)
    W->>A: POST .../reject (version, reason)
    A->>D: W agent_licenses (Rejected + reason, ReviewedAt), notifications, audit_log · Save
    Note over A,D: seller gate now reports agent-license-rejected - no new posts until corrected
  end
  opt broker with an agency (for the agency badge, 3.18)
    W->>A: GET /api/admin/agent-licenses/{id}/agency-registration (admin session, no-store)
    A->>P: Read private file
    W->>A: POST .../agency/verify (version) or .../agency/reject (version, reason)
    A->>D: W agent_licenses (AgencyStatus, AgencyRejectionReason), notifications, audit_log · Save
    Note over A,D: never affects posting
  end
```

### 3.7 Categories and amenities

```mermaid
sequenceDiagram
  actor S as Administrator
  participant A as API
  participant D as DB
  S->>A: POST / PUT /api/admin/categories (name, optional slug, order, active, requires flags)
  A->>D: R categories (unique name and slug) · W categories, audit_log · Save
  S->>A: DELETE /api/admin/categories/{id}
  alt used by any listing
    A-->>S: 409 - deactivate it instead
  else unused
    A->>D: W categories (delete), audit_log · Save
  end
  Note over A,D: Amenities work the same way (listing_amenities decides "in use")
```

### 3.8 Public search, property details and saved properties

**Public** has one definition, `IPublicListingService.Visible()`: the listing is Approved and its seller may sign in
(`UserRules.CanSignIn`). Everything else is a 404, also for its owner and for administrators.

```mermaid
sequenceDiagram
  actor V as Visitor
  participant W as Web
  participant A as API
  participant D as Database
  V->>W: /search?filters (the URL holds every filter)
  W->>A: GET /api/listings?filters, GET /api/listings/locations
  A->>D: R listings, users (visible only), listing_images, favorites (if signed in)
  Note over A: Default order: paid promotions first (labelled), then newest. Other orders ignore promotions
  A-->>W: page of cards, or 400 for invalid filters
  V->>W: open a property
  W->>A: GET /api/listings/{id}
  A->>D: R listings, images, amenities, seller_profiles, agent_licenses, favorites
  alt not public
    A-->>W: 404
  else public
    Note over A: Hidden address: no street or subdivision, pin rounded to 2 decimals, not searchable
    Note over A: Seller: display name, license state and badge (3.18) only. Mobile number only when signed in
    A-->>W: property details
    W->>A: POST /api/listings/{id}/view (not for the owner)
    A->>D: W listing_daily_views (+1 for today)
  end
  V->>W: Save
  alt guest
    W-->>V: /login?returnUrl=this page
  else member
    W->>A: PUT or DELETE /api/account/favorites/{listingId} (idempotent)
    A->>D: W favorites
    A-->>W: 204, or 404 when saving a property that is not public
  end
  V->>W: /account/saved
  W->>A: GET /api/account/favorites
  A->>D: R favorites, listings (visible only)
  A-->>W: saved properties, without details for those no longer public
```

### 3.9 Inquiries and member dashboard

Only the buyer and the listing's seller can open a conversation. Everybody else, administrators included, gets a 404.

```mermaid
sequenceDiagram
  actor B as Buyer
  actor S as Seller
  participant W as Web
  participant A as API
  participant D as Database
  participant Q as Email queue
  B->>W: Property page, message, optional "show my mobile number"
  W->>A: POST /api/account/inquiries
  A->>D: R listings (visible only), users, inquiries, store_settings (inquiries.max-per-day)
  alt refused
    A-->>W: 404 not public, 403 own listing or unverified email, 409 conversation exists, 429 daily limit
  else accepted
    A->>D: W inquiries (SellerHasUnread, IsLocked above the plan's monthly limit, 3.19), inquiry_messages, notifications (seller) · Save
    A->>Q: Email to the seller, without the message text (3.11)
    A-->>W: 201 conversation
  end
  S->>W: /account/dashboard or /account/inquiries
  W->>A: GET /api/account/dashboard, GET /api/account/inquiries?side=Received
  A->>D: R listings, favorites, inquiries, inquiry_messages
  S->>W: Open the conversation
  W->>A: GET /api/account/inquiries/{id}, then POST .../read if it was unread
  A->>D: W inquiries.SellerHasUnread = false
  S->>W: Reply
  W->>A: POST /api/account/inquiries/{id}/messages
  alt the other member can no longer sign in
    A-->>W: 409
  else
    A->>D: W inquiry_messages, inquiries (LastMessageAt, BuyerHasUnread) · Save
    Note over A,D: A notification and email only for the first unread reply, not for every message
    A-->>W: updated conversation
  end
```

### 3.10 Report a property

```mermaid
sequenceDiagram
  actor M as Member
  actor S as Administrator
  participant W as Web
  participant A as API
  participant D as Database
  M->>W: Report this property (reason, details)
  W->>A: POST /api/account/reports
  A->>D: R listings (visible only), role_mapping, property_reports
  alt refused
    A-->>W: 404 not public, 403 own listing or administrator, 409 already reported and open
  else accepted
    A->>D: W property_reports (Open)
    A-->>W: 204, the seller is not told
  end
  S->>W: Reports (open, oldest first)
  W->>A: GET /api/admin/reports?status=Open
  S->>W: Check the listing
  alt remove the listing (3.6)
    A->>D: closes all its open reports in the same save
  else close this report (ActionTaken or Dismissed, optional internal note)
    W->>A: POST /api/admin/reports/{id}/review (version)
    Note over A: 403 when the administrator is the seller or the reporter, 409 when already reviewed
    A->>D: W property_reports, notifications (reporter), audit_log · Save
  end
```

### 3.11 Notification emails

```mermaid
sequenceDiagram
  participant A as API service
  participant D as Database
  participant Q as Email queue (in memory)
  participant M as SMTP
  A->>D: W the change and its notifications · Save
  A->>D: R users (email verified and can sign in)
  A->>Q: Enqueue, the request does not wait
  Q->>M: Send
  Note over Q,M: Best effort - a failed email or one lost in a restart is not retried, the in-app notification remains
```

Emailed: new inquiry, first unread reply, listing approved / rejected / removed, license verified / rejected, report
reviewed. "Listing submitted" is in-app only. Account codes and invitations (3.1, 3.2) do not use this queue.

### 3.12 Map

```mermaid
sequenceDiagram
  actor V as Visitor
  actor S as Seller
  participant W as Web (Leaflet)
  participant O as OpenStreetMap tiles
  participant A as API
  participant D as Database
  V->>W: /search?view=map&filters
  W->>O: Map images
  W->>A: GET /api/listings/map (filters, whole country)
  A->>D: R listings (visible only), users, listing_images
  Note over A,D: A hidden address is placed AND matched by its rounded pin, so small areas cannot reveal the exact one
  A-->>W: newest 500 pins and the total
  W->>W: Zoom to the result, group pins that overlap
  V->>W: Move or zoom
  W->>A: GET /api/listings/map (filters, visible area)
  V->>W: Choose a pin, then the property (3.8)
  Note over W: The property page shows a pin, or an area of about 800 m when the address is hidden
  S->>W: Listing editor - click the map or drag the pin
  W->>W: Fills latitude and longitude, saved with the draft (3.4)
```

### 3.13 Search engines and link previews

There is no server-side rendering. The Cloudflare Worker writes the head tags into index.html (`src/seo.ts`).

```mermaid
sequenceDiagram
  actor C as Crawler or visitor
  participant K as Cloudflare Worker
  participant A as API
  participant D as Database
  C->>K: GET /properties/{id} or /search?filters
  K->>A: GET /api/listings/{id} or /api/listings?filters (no cookies)
  A->>D: R public listings only
  alt found
    K-->>C: index.html with title, description, canonical address, preview tags, property data
  else property not public
    K-->>C: 404 with noindex, the app explains it
  else search without results
    K-->>C: 200 with noindex
  else API unreachable
    K-->>C: plain index.html
  end
  C->>K: GET /sitemap.xml
  K->>A: GET /api/listings/sitemap
  A->>D: R listings, categories, users
  K-->>C: home, search pages with results, every public property
  C->>K: GET /robots.txt
  K-->>C: private areas disallowed
```

### 3.14 Admin analytics

```mermaid
sequenceDiagram
  actor S as Administrator
  participant W as Web (/admin, /admin/analytics)
  participant A as API
  participant D as Database
  S->>W: Choose 7, 30 or 90 days
  W->>A: GET /api/admin/statistics?days=30
  A->>D: R counts from users, seller_profiles, agent_licenses, listings, listing_status_history, inquiries, favorites, property_reports
  A-->>W: totals, numbers per Philippine day, public listings by type and city
```

### 3.15 Promote a listing: checkout and confirmation

Only PayMongo's own answer to the API makes a payment **Paid**. The webhook, the member's return and the regular check
(`PaymentMonitor`, every 5 minutes) all call the same `PaymentService.SyncAsync`, and row versions make sure the days are
added once. Days are added after what is left, and keep running while the listing is not published.

```mermaid
sequenceDiagram
  actor M as Seller
  participant W as Web
  participant A as API
  participant D as Database
  participant P as PayMongo
  M->>W: My listings, Promote
  W->>A: GET /api/account/listings/{id}/promotion
  A->>D: R listings (own), promotion_packages (active)
  A-->>W: packages, or why nothing can be bought
  M->>W: Continue to payment
  W->>A: POST /api/account/listings/{id}/promotion (package, idempotency key, no price)
  alt not published, or package not offered
    A-->>W: 409
  else no PayMongo key on this host
    A-->>W: 503
  else key already used
    A-->>W: the same checkout
  else new purchase
    A->>D: W payments (Pending), payment_history, listing_promotions (price snapshot)
    A->>P: create checkout (amount from the database)
    alt PayMongo refuses or is unreachable
      A->>D: W payments (Failed), payment_history
      A-->>W: 503, not charged
    else opened
      A->>D: W payments (checkout id and address)
      A-->>W: 201 checkout address
    end
  end
  W->>P: the browser leaves for the checkout page
  M->>P: pays with GCash, Maya or a card, or goes back
  P-->>W: /account/payments/{id}
  par webhook
    P->>A: POST /api/payments/webhooks/paymongo (signed)
    A-->>P: 401 wrong signature, 503 to be sent again, otherwise 200
  and return
    W->>A: POST /api/account/payments/{id}/refresh
  and regular check
    A->>D: R payments (Pending)
  end
  A->>P: read the checkout
  alt paid in full, in pesos
    A->>D: W payments (Paid), payment_history, listing_promotions, listings (FeaturedUntil, HomepageUntil), notifications
  else unpaid for 24 hours
    A->>P: close the checkout (refused while a payment is under way)
    A->>D: W payments (Expired), payment_history
  else not paid yet, or another amount
    Note over A: nothing changes, another amount is logged for review
  end
```

### 3.16 Promotions and prices

```mermaid
sequenceDiagram
  actor S as Administrator
  participant W as Web (/admin/promotions, /admin/payments)
  participant A as API
  participant D as Database
  S->>W: Change a price
  W->>A: PUT /api/admin/promotion-packages/{id}
  A->>D: W promotion_packages, pricing_change_history (one row per changed value), audit_log
  Note over D: Existing payments and promotions keep their own price and length
  S->>W: Delete
  W->>A: DELETE /api/admin/promotion-packages/{id}
  alt somebody bought it or started to
    A-->>W: 409, deactivate it instead
  else unused
    A->>D: W promotion_packages, pricing_change_history, audit_log
  end
  S->>W: Payments
  W->>A: GET /api/admin/payments?status=&q=
  A->>D: R payments, listing_promotions, users
  A-->>W: payments and the paid total
```

Subscription plans work the same way in `/admin/plans` (`/api/admin/subscription-plans`, table `subscription_plans`). The
free plan has no price and no credits and cannot be deactivated or deleted. Its limit applies at once to everybody
without a bigger plan. Badges (`/admin/badges`, two fixed ones that can only be changed) and advertising slots (3.20) write
the same price history.

### 3.17 Plans: limit, purchase, credits and end

The limit is the highest of the free plan and every running subscription. Submitting and resuming a listing, and the start
and end of a subscription, all bump `seller_profiles.RowVersion`, so two of them at the same moment cannot use the same
free place. Payments are confirmed as in 3.15. Nothing is charged automatically: each month is bought.

```mermaid
sequenceDiagram
  actor M as Seller
  participant W as Web (/account/subscription)
  participant A as API
  participant D as Database
  participant P as PayMongo
  M->>W: My plan
  W->>A: GET /api/account/subscription
  A->>D: R subscription_plans, user_subscriptions, listings (counts), store_settings
  A-->>W: limit, places used, credits, plans and when each would start
  M->>W: Choose a plan
  W->>A: POST /api/account/subscription (plan, idempotency key, no price)
  A->>D: W payments (Pending), payment_history, user_subscriptions (snapshot, no dates)
  A->>P: create checkout (amount from the database)
  P-->>A: paid (confirmed as in 3.15)
  alt same plan, or not bigger than what is paid already
    A->>D: W user_subscriptions (starts when that ends)
  else bigger plan, or none running
    A->>D: W user_subscriptions (starts now), listings (Paused to Approved, oldest first, up to the limit)
  end
  A->>D: W payments (Paid), notifications, seller_profiles (RowVersion) in the same save
  opt credits left
    M->>W: Promote a listing with a credit
    W->>A: POST /api/account/listings/{id}/promotion/credit (credits the seller saw)
    A->>D: W user_subscriptions (CreditsUsed), listing_promotions (no payment), listings (FeaturedUntil)
    Note over A: another number of credits left is a 409, so a double click uses one
  end
  loop SubscriptionMonitor, every 15 minutes
    A->>D: R user_subscriptions (ending soon or ended)
    opt ends within the reminder days and nothing follows
      A->>D: W user_subscriptions (ReminderSentAt), notifications
    end
    opt ended
      A->>D: W user_subscriptions (EndNoticeAt), notifications
    end
    opt ended longer ago than the grace days
      A->>D: W listings above the limit (Paused, newest first, promoted ones last), listing_status_history, user_subscriptions (SettledAt), notifications
    end
  end
```

Sellers who never had a paid plan, and sellers whose limit an administrator lowers, keep what is published; they just cannot
submit more.

### 3.18 Verified badges

Paying never verifies anybody: a badge can be bought only after the check behind it, and buyers see it only while the check
holds (`BadgeService.Shown`). **Verified agent** needs a verified PRC license that has not expired. **Verified agency** also
needs a licensed broker whose agency registration was verified; it is shown instead of the agent badge when both are held.

```mermaid
sequenceDiagram
  actor M as Agent
  participant W as Web (/account/badge)
  participant A as API
  participant D as Database
  participant F as Private storage
  participant P as PayMongo
  opt agency badge
    M->>W: Seller profile, agency registration (DTI or SEC image)
    W->>A: POST /api/account/seller-profile/agency-registration
    A->>F: Write file
    A->>D: W verification_documents, agent_licenses.AgencyStatus = Unverified · Save
    Note over A: an administrator checks it (3.6)
  end
  W->>A: GET /api/account/badges
  A->>D: R verification_services (active), seller_badges, seller_profiles, agent_licenses
  A-->>W: badge shown now, paid years, prices, missing checks
  M->>W: Continue to payment
  W->>A: POST /api/account/badges (service, idempotency key, no price)
  alt a check is missing, or not offered
    A-->>W: 409 with the reason
  else allowed
    A->>D: W payments (Pending), payment_history, seller_badges (snapshot, no dates)
    A->>P: create checkout (amount from the database)
    P-->>A: paid (confirmed as in 3.15)
    A->>D: W payments (Paid), seller_badges (one year from now, or after the running year), seller_profiles (RowVersion), notifications · Save
  end
  loop SubscriptionMonitor, every 15 minutes
    A->>D: W seller_badges (ReminderSentAt or EndNoticeAt), notifications unless already renewed
  end
```

### 3.19 Lead tools and seller analytics

What a seller may use is the best of the free plan and every running subscription (`LeadRules.Features`). Stage, note and
follow-up date are never sent to the buyer.

```mermaid
sequenceDiagram
  actor S as Seller
  participant W as Web
  participant A as API
  participant D as Database
  S->>W: /account/inquiries
  W->>A: GET /api/account/inquiries?side=Received&stage=&q=&followUpDue=
  A->>D: R subscription_plans, user_subscriptions, inquiries
  opt a bigger plan or limit leaves room in the month they arrived
    A->>D: W inquiries (IsLocked = false, oldest first)
  end
  alt filters without lead tools
    A-->>W: 403
  else
    A-->>W: inquiries. A locked one has no name, number or message
  end
  S->>W: Stage, private note, follow-up date
  W->>A: PUT /api/account/inquiries/{id}/lead
  alt no lead tools
    A-->>W: 403, what was saved before stays readable
  else inquiry is locked
    A-->>W: 409
  else
    A->>D: W inquiries (Stage, SellerNote, FollowUpOn)
  end
  S->>W: /account/analytics, 7, 30 or 90 days
  W->>A: GET /api/account/analytics?days=30
  A->>D: R listings, listing_daily_views, favorites, inquiries, inquiry_messages (own listings only)
  A-->>W: performance and leads, each null when the plan does not include it
```

### 3.20 Advertising

Advertisers have no account. An administrator enters the campaign and records the payment that was received outside
EstateVero. Only a paid campaign within its days that is not paused is shown.

```mermaid
sequenceDiagram
  actor S as Administrator
  actor V as Visitor
  participant W as Web
  participant A as API
  participant D as Database
  participant F as Public storage
  S->>W: /admin/advertising, slot price or length
  W->>A: POST, PUT or DELETE /api/admin/ad-slots
  A->>D: W advertisement_slots, pricing_change_history, audit_log (409 to delete a slot with campaigns)
  S->>W: New campaign (slot, advertiser, text, https link, first day)
  W->>A: POST /api/admin/advertisements (no price)
  A->>D: W advertisements (price and days from the slot), audit_log
  opt image
    W->>A: POST /api/admin/advertisements/{id}/image
    A->>F: Write file
    A->>D: W advertisements.ImageKey, audit_log
  end
  S->>W: Record payment (receipt or bank reference)
  W->>A: POST /api/admin/advertisements/{id}/payment
  A->>D: W advertisements (PaidAt, PaymentReference), audit_log
  V->>W: Home page, search or a property page
  W->>A: GET /api/advertisements/{placement}
  A->>D: R one random running campaign, W its Views
  A-->>W: advertisement, or 204 and nothing is shown
  V->>W: Opens it (labelled, rel=sponsored)
  W->>A: POST /api/advertisements/{id}/click
  A->>D: W advertisements.Clicks
```

---

## 4. Flow → tables matrix

W = written, R = read only.

| Flow | users | roles / role_mapping | audit_log | store_settings | notifications | seller_profiles / agent_licenses / verification_documents | categories / amenities | listings / listing_amenities / listing_status_history | listing_images | favorites | inquiries / inquiry_messages | property_reports | promotion_packages / payments / payment_history / listing_promotions / pricing_change_history | subscription_plans / user_subscriptions | verification_services / seller_badges / advertisement_slots / advertisements / listing_daily_views |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Register / sign in / OTP password reset | W | W (Member on register) | | | | | | | | | | | | | |
| Administrator invitation | W | W | W | | | | | | | | | | | | |
| Make / remove administrator | W (SessionVersion) | W | W | | | | | | | | | | | | |
| Suspend / ban / reactivate, verify email, reset link | W | | W | | | | | | | | | | | | |
| Settings | | | W | W | | | | | | | | | | | |
| Account notifications | R | | | | W (read) | | | | | | | | | | |
| Startup (`DbSeeder`) | W (first admin) | W | W | | | | | | | | | | | | |
| Seller profile and PRC ID | R | | | R (image size) | | W | | | | | | | | | |
| Create / edit listing draft | R | | | R | | R (gate) | R | W | | | | | | | |
| Listing photos | | | | R (limits) | | | | W (Touch) | W | | | | | | |
| Submit / withdraw / archive / restore / resume / delete | R | | | R | W (submit) | R (gate), W (RowVersion) | R | W | W (delete) | | | | | R (limit) | |
| Category and amenity lists (public) | | | | | | | R | | | | | | | | |
| Moderation queue and listing review | R | | | R | | R | R | R | R | | | R (count) | | | |
| Approve / reject / remove listing | R | | W | | W | R | R | W | | | | W (remove closes open) | | | |
| Agent license review (incl. private PRC ID) | R | | W | | W | W (agent_licenses) / R | | R | | | | | | | |
| Categories and amenities admin | | | W | | | | W | R (in use?) | | | | | | | |
| Public search and locations | R (can sign in) | | | | | | R | R | R | R (saved?) | | | | | R (badges) |
| Property details | R (can sign in) | | | | | R (public fields) | R | R | R | R (saved?) | R (own) | R (own open) | | | R (badges), W (listing_daily_views) |
| Save / remove / list saved properties | R (can sign in) | | | | | | R | R | R | W | | | | | |
| Send inquiry / reply | R (verified, can sign in) | | | R (daily limit) | W | R (names, number) | | R | | | W | | | | |
| Inquiry list / conversation / mark read | R | | | | | R (names, number) | | R | | | W (read flags) | | | | |
| Member dashboard | R (names) | | | | | R (names) | | R | | R | R | | | | |
| Report a property | R (can sign in) | R (not an administrator) | | | | | | R | | | | W | | | |
| Reported properties review | R | | W | | W | | | R | | | | W | | | |
| Notification emails (after the save) | R (verified, can sign in) | | | | | | | | | | | | | | |
| Map of properties | R (can sign in) | | | | | | R (filters) | R | R | | | | | | |
| SEO pages and sitemap | R (can sign in) | | | | | R (public fields) | R | R | R | | | | | | |
| Admin analytics | R (counts) | | | | | R (counts) | R | R (counts) | | R (counts) | R (counts) | R (counts) | | | |
| Buy a promotion | R | | | | | | | R (own, approved) | | | | | W (payments, history, listing_promotions) | R (credits) | |
| Confirm or close a payment (webhook, return, regular check) | R | | | | W (paid) | W (RowVersion) | | W (FeaturedUntil, HomepageUntil, resume) | | | | | W (payments, history, listing_promotions) | W (start) | W (badge start) |
| Home page promotions | R (can sign in) | | | R (count) | | | R | R | R | R (saved?) | | | | | R (badges) |
| Promotions and prices admin | R (who) | | W | | | | | | | | | | W (packages, pricing history) | | |
| Billing history; admin payments | R (email) | | | | | | | | | | | | R | R | R (badges) |
| My plan | | | | R (grace days) | | R | | R (counts) | | | | | | R | |
| Buy a plan | R | | | | | R | | | | | | | W (payments, history) | W (user_subscriptions) | |
| Use a featured credit | | | | | | | | W (FeaturedUntil) | | | | | W (listing_promotions) | W (CreditsUsed) | |
| Plan reminder, end and pause (regular check) | R (verified) | | | R (days) | W | W (RowVersion) | | W (Paused) | | | | | | W (user_subscriptions) | |
| Plans admin | R (who) | | W | | | | | | | | | | W (pricing history) | W (subscription_plans) | |
| Agency registration and its review | R | | W (review) | R (image size) | W (review) | W | | | | | | | | | |
| Buy a badge | R | | | | | R | | | | | | | W (payments, history) | | W (seller_badges) |
| Badge reminder and end (regular check) | R (verified) | | | R (days) | W | | | | | | | | | | W (seller_badges) |
| Badges admin | R (who) | | W | | | | | | | | | | W (pricing history) | | W (verification_services) |
| Lead stage, note, follow-up; open locked inquiries | | | | | | | | | | | W (inquiries) | | | R (features) | |
| Seller analytics | | | | | | | | R | | R (counts) | R | | | R (features) | R (listing_daily_views) |
| Show an advertisement, count a click | | | | | | | | | | | | | | | W (Views, Clicks) |
| Advertising admin | R (who) | | W | R (image size) | | | | | | | | | W (pricing history) | | W (slots, advertisements) |

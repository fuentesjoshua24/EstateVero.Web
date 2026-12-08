# Real Estate Marketplace Platform

**Project Requirements and Technical Specification**

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [User Roles](#3-user-roles)
4. [Main Modules](#4-main-modules)
5. [Property Information](#5-property-information)
6. [Listing Workflow](#6-listing-workflow)
7. [Database Tables](#7-database-tables)
8. [Frontend Pages](#8-frontend-pages)
9. [Business Rules](#9-business-rules)
10. [Monetization and Promotions](#10-monetization-and-promotions)
11. [Future Enhancements](#11-future-enhancements)
12. [Initial Development Goal (MVP)](#12-initial-development-goal-mvp)

---

## 1. Project Overview

Build a multi-user real estate marketplace where individuals, property owners, and real estate agents can register and publish property listings.

- Visitors can browse properties for sale and rent **without an account**.
- Registered users can interact with listings, save favorites, submit inquiries, and manage their own properties.
- Administrators manage the platform, users, and property approvals.

---

## 2. Technology Stack

| Layer    | Technology            |
| -------- | --------------------- |
| Frontend | Angular               |
| Backend  | ASP.NET Core Web API  |
| Database | Microsoft SQL Server  |

### External Services

> **Status: Deferred.** Only the setup / abstraction layer is needed for now. Provider selection and configuration will be done later.

| Purpose                    | Candidate Providers                    | Status            |
| -------------------------- | -------------------------------------- | ----------------- |
| Property image storage     | Cloudinary or Azure Blob Storage       | Configure later   |
| Location mapping           | Google Maps or OpenStreetMap           | Configure later   |
| Email (verification, notifications) | TBD email provider            | Configure later   |
| Payments (Phase 2+)        | PayMongo, Xendit, GCash                | Configure later   |

**Implementation note:** Define interfaces (e.g., `IImageStorageService`, `IEmailService`, `IMapService`, `IPaymentGateway`) with placeholder/local implementations so real providers can be plugged in via configuration without code changes.

---

## 3. User Roles

> **One account, both sides.** Buyers and sellers are **not** separate account types. Every registered user is a **Member** who can buy/rent **and** sell/lease with the same account (e.g., a buyer who later wants to list a property, or a seller who is also looking to buy). "Buyer" and "Seller" describe what the member is doing at the moment, not a fixed role.

The system has only two security roles: **Member** and **Administrator**. Guests are unauthenticated visitors.

### Administrator
- Manage registered users (activate, suspend, deactivate).
- Approve or reject property listings.
- Remove inappropriate listings.
- Manage property categories and amenities.
- Review reported properties.
- View platform analytics.
- *(Phase 2+)* Manage promotion packages, subscription plans, and their **prices, durations, and limits**.
- *(Phase 2+)* View payments and manage advertisements.

### Member (Buyer / Renter **and** Seller / Owner / Agent)

**As a buyer / renter**
- Browse available properties.
- Save favorite properties.
- Send inquiries to sellers.
- View inquiry history.
- Report a property.

**As a seller / owner / agent**
- Create property listings.
- Upload multiple property images.
- Edit and delete owned listings.
- View listing approval status.
- Receive and respond to buyer inquiries.
- Manage published and archived properties.
- *(Phase 2+)* Purchase promotions and subscriptions.

**Account**
- Register, verify email, and log in.
- Manage personal profile.
- Optional **profile type**: `Individual / Owner` or `Agent`. This is profile information only (shown on listings, used for agent verification later). It does not restrict what the member can do.

### Guest
- Browse the homepage.
- Search properties.
- Apply property filters.
- View property details.
- Explore properties on a map.

### Permission Matrix

| Permission | Guest | Member | Admin |
|---|:-:|:-:|:-:|
| Browse, search, filter, map view, property details | ✅ | ✅ | ✅ |
| Register / log in / manage own profile | — | ✅ | ✅ |
| Save favorites | ❌ | ✅ | ✅ |
| Send inquiries / view inquiry history | ❌ | ✅ | ✅ |
| Report a property | ❌ | ✅ | — |
| Create listings / upload images | ❌ | ✅ | ✅ |
| Edit / delete / archive listings | ❌ | Own only | All |
| Receive and respond to inquiries | ❌ | Own listings | — |
| Purchase promotions / subscriptions *(Phase 2+)* | ❌ | ✅ | — |
| Approve / reject / remove listings | ❌ | ❌ | ✅ |
| Manage users, categories, amenities | ❌ | ❌ | ✅ |
| Review reports / view analytics | ❌ | ❌ | ✅ |
| Manage packages, plans, prices, payments, ads *(Phase 2+)* | ❌ | ❌ | ✅ |

A member **cannot send an inquiry on or report their own listing**.

---

## 4. Main Modules

| #  | Module                          |
| -- | ------------------------------- |
| 1  | Authentication and Authorization |
| 2  | User Management                 |
| 3  | Property Management             |
| 4  | Property Image Management       |
| 5  | Property Categories             |
| 6  | Property Search and Filtering   |
| 7  | Interactive Map                 |
| 8  | Favorites                       |
| 9  | Buyer Inquiries                 |
| 10 | Seller Dashboard                |
| 11 | Admin Dashboard                 |
| 12 | Listing Moderation              |
| 13 | Notifications and Email         |
| 14 | Property Reporting              |
| 15 | Monetization (Phase 2+) — see [Section 10](#10-monetization-and-promotions) |

---

## 5. Property Information

Each property should support the fields below. **Required** = required on submission (✅), depends on category (◐), or optional (—).

#### Basic information
| Field | Required | Notes |
|---|:-:|---|
| Title | ✅ | Max ~100 characters |
| Description | ✅ | Minimum length (e.g., 50 characters) to discourage empty listings |
| Category | ✅ | FK → `Categories` (House & Lot, Condominium, Townhouse, Lot, Apartment, Commercial, Warehouse, etc.) |
| Listing type | ✅ | `ForSale` / `ForRent` |

#### Pricing
| Field | Required | Notes |
|---|:-:|---|
| Price | ✅ | PHP (₱). Selling price, or monthly rent for rentals |
| Price negotiable | — | Yes / No |
| Security deposit (months) | ◐ | Rent only |
| Advance payment (months) | ◐ | Rent only |
| Minimum lease term (months) | ◐ | Rent only |
| Association dues / month | — | Mainly condos and subdivisions |

#### Location
| Field | Required | Notes |
|---|:-:|---|
| Street / building / unit address | ✅ | Seller may choose to hide the exact address publicly |
| Barangay | ✅ | |
| City / Municipality | ✅ | |
| Province | ✅ | |
| Subdivision / Building name | — | |
| Latitude / Longitude | ✅ | From map pin; public map can show an approximate area if the exact address is hidden |

#### Specifications
| Field | Required | Notes |
|---|:-:|---|
| Bedrooms | ◐ | Not required for Lot / Commercial / Warehouse |
| Bathrooms | ◐ | Not required for Lot |
| Floor area (sqm) | ◐ | Required for buildings / units |
| Lot area (sqm) | ◐ | Required for Lot, House & Lot, Townhouse |
| Parking spaces | — | |
| Floor level | — | Condos |
| Furnishing | — | `Unfurnished` / `Semi-furnished` / `Fully furnished` |
| Year built | — | |
| Availability date | — | Mainly rentals |
| Title / document status | — | e.g., `Clean title`, `Mother title`, `Rights only`, `Contract to Sell` (for sale only; informational, not verified) |
| Amenities | — | Many-to-many via `PropertyAmenities` (pool, gym, security, etc.) |

#### Media
| Field | Required | Notes |
|---|:-:|---|
| Images | ✅ | 1–20, one marked as cover, via `PropertyImages` |
| Floor plan image | — | |
| Video / virtual tour link | — | YouTube or similar URL |

#### System fields
| Field | Notes |
|---|---|
| Seller | FK → `Users` |
| Listing status | See statuses below |
| Ownership declaration accepted at | Timestamp of the per-listing declaration |
| Created / Updated timestamps | |

### Listing Statuses

| Status     | Publicly visible | Description                                   |
| ---------- | ---------------- | --------------------------------------------- |
| `Draft`    | No               | Being created/edited by the seller            |
| `Pending`  | No               | Submitted, awaiting admin review              |
| `Approved` | **Yes**          | Approved and active                           |
| `Rejected` | No               | Rejected by admin (with reason)               |
| `Archived` | No               | Removed from public view by seller or admin   |

All status changes are recorded in `PropertyStatusHistory`.

---

## 6. Listing Workflow

```mermaid
flowchart TD
    A[User registers] --> B[Verifies email]
    B --> C[Clicks Post a Property]
    C --> V{Seller profile complete?}
    V -->|No| W[Complete seller profile once]
    W --> D
    V -->|Yes| D[Creates property listing - Draft]
    D --> E[Uploads property images]
    E --> F[Submits listing]
    F --> G[Status: Pending]
    G --> H{Admin review}
    H -->|Approve| I[Status: Approved - publicly visible]
    H -->|Reject| J[Status: Rejected - seller notified]
    J --> D
    I --> K[Buyers submit inquiries]
```

1. User registers an account (name, email, password only).
2. User verifies their email.
3. User browses as a buyer for as long as they like.
4. User clicks **Post a Property**.
5. **Seller verification gate** runs (see [6.1](#61-seller-verification-on-first-post)). If anything is missing, the user completes it once.
6. User creates a property listing.
7. User uploads property images.
8. User submits the listing.
9. Listing receives **Pending** status.
10. Administrator reviews the listing (and the agent's license, if this is an agent's first listing).
11. Administrator approves or rejects it.
12. Approved properties become publicly visible.
13. Interested buyers can submit inquiries.

### What needs a verified email

| Action | Requirement |
|---|---|
| Browse, search, view details, map | None (guest) |
| Save favorites | Logged in |
| Send inquiries | Logged in + verified email |
| Post a listing | Logged in + verified email + seller verification (6.1) |

### 6.1 Seller Verification (on first post)

Verification happens **only when the member clicks "Post a Property"**, not at registration. If the member's profile already meets the requirements, they go straight to the Create Property form. Otherwise they see a single **"Complete your seller profile"** step showing only the missing items, then continue to the form. This is done **once**; later posts skip it unless the profile becomes incomplete (e.g., an agent license expires).

#### Level 1 — Basic seller verification (required for everyone who posts)

| Information | Required | Notes |
|---|:-:|---|
| Verified email | ✅ | Option to resend verification email |
| Full legal name | ✅ | Kept private; used for admin review and reports |
| Display name | ✅ | Shown on listings (can match full name) |
| Mobile number | ✅ | Shown to logged-in buyers as contact. OTP verification added when the SMS provider is configured (deferred) |
| Profile type | ✅ | `Individual / Owner` or `Agent / Broker` |
| City / Province of seller | ✅ | Helps buyers and moderation |
| Profile photo | Optional | |
| Accept Seller Terms & Listing Policy | ✅ | Checkbox, timestamp stored |
| Data privacy consent | ✅ | Consent under the Data Privacy Act of 2012 (RA 10173); timestamp stored |

#### Level 2 — Agent / Broker verification (required only if profile type is Agent / Broker)

| Information | Required | Notes |
|---|:-:|---|
| Professional role | ✅ | `Licensed Broker` or `Accredited Salesperson` |
| PRC license / accreditation number | ✅ | |
| License expiry date | ✅ | Listings are blocked from new submission after expiry until renewed |
| PRC ID photo (front) | ✅ | Private file, visible to admins only |
| Supervising broker name and license no. | Salesperson only | Salespersons work under a licensed broker |
| Agency / brokerage name | Optional | Shown on profile |

- The admin reviews the agent details together with the agent's **first listing**. Status: `Unverified` → `Verified` or `Rejected` (with reason).
- An agent shows as **"License not yet verified"** until approved. The paid **Verified Agent badge** (Phase 4) builds on this same data.
- Admin checks the license against PRC records manually in the first release.

#### Level 3 — Identity / ownership verification (optional, later phase or on admin request)

Not required to post in the first release, to avoid scaring away owners. Admin can **request** it when a listing looks suspicious or is reported, and it will power a future "Verified Owner" badge.

| Information | Notes |
|---|---|
| Government-issued ID | PhilSys National ID, Passport, Driver's License, UMID, etc. (front photo) |
| Selfie holding the ID | Matches the person to the ID |
| Proof of ownership | TCT / CCT (title) copy **or** latest Tax Declaration |
| Authority to sell / lease | If listing on behalf of the owner: signed Letter of Authority or Authority to Sell |

#### Handling of verification data
- ID, license, and ownership files are **private**: stored in a private container (provider configured later, same as images), never shown publicly, accessible only to admins.
- Only the minimum needed is collected; files can be deleted after verification according to a retention policy.
- All verification decisions are logged (admin, decision, reason, date).
- The backend enforces the gate: creating or submitting a listing with an incomplete profile returns `403 PROFILE_INCOMPLETE` with the list of missing items. Hiding the button in Angular is not enough.

### 6.2 Listing Submission Requirements (every listing)

Required on every submission, in addition to the property fields in [Section 5](#5-property-information):
- All required fields for the selected category are filled in.
- Location pin placed on the map.
- At least **1 image** (recommended 3+), maximum **20**; JPG, PNG, or WebP; maximum **5 MB** each; one marked as cover photo. (Limits are admin-configurable.)
- **Per-listing declaration** checkbox: "I am the owner of this property or authorized by the owner to list it, and the information is accurate."
- Seller verification (6.1) still valid at submission time.

---

## 7. Database Tables

### Core (MVP)

| Table                   | Purpose                                     |
| ----------------------- | ------------------------------------------- |
| `Users`                 | Registered accounts                         |
| `SellerProfiles`        | Level 1 seller details (legal name, display name, mobile, profile type, consents) — created on first post |
| `AgentLicenses`         | Level 2 agent data (role, PRC number, expiry, supervising broker, verification status) |
| `VerificationDocuments` | Private uploaded files (PRC ID; later: government ID, selfie, title, authority to sell) |
| `VerificationReviews`   | Admin decisions on agent/identity verification (status, reason, reviewer, date) |
| `Roles`                 | `Member`, `Admin` (buyer/seller is one account) |
| `UserRoles`             | User ↔ Role mapping                         |
| `Properties`            | Property listings                           |
| `Categories`            | Property categories (House, Condo, Lot, …)  |
| `PropertyImages`        | Images per property                         |
| `Amenities`             | Amenity master list                         |
| `PropertyAmenities`     | Property ↔ Amenity mapping                  |
| `Favorites`             | Buyer saved properties                      |
| `Inquiries`             | Buyer → seller inquiries                    |
| `PropertyReports`       | User reports on listings                    |
| `PropertyStatusHistory` | Audit trail of listing status changes       |
| `Notifications`         | In-app notifications                        |

### Monetization (Phase 2+)

| Table                | Purpose                                  |
| -------------------- | ---------------------------------------- |
| `PromotionPackages`  | Available promotion packages             |
| `ListingPromotions`  | Featured property purchases              |
| `SubscriptionPlans`  | Available subscription packages          |
| `UserSubscriptions`  | User's active subscription               |
| `Payments`           | Payment transaction records              |
| `Invoices`           | Payment invoices                         |
| `PaymentHistory`     | Historical payment records               |
| `Advertisements`     | Advertiser campaigns                     |
| `PricingChangeHistory` | Audit log of admin price/limit changes |

---

## 8. Frontend Pages

### Public
- Home
- Property Listings
- Property Details
- Search Results
- Map View
- Login
- Registration

### Member (single dashboard with Buying and Selling sections)

Every member sees both sections; no role switch is needed.

**Buying**
- Favorite Properties
- My Inquiries (sent)

**Selling**
- My Properties
- Create Property
- Edit Property
- Manage Images
- Property Inquiries (received)
- *(Phase 2+)* Promote Listing / My Subscription / Billing History

**Account**
- Member Dashboard (overview of both sections)
- Profile Settings
- Complete Seller Profile (shown on first "Post a Property" if incomplete)

### Administrator
- Admin Dashboard
- User Management
- Property Management
- Pending Approvals
- Agent Verifications (review PRC details and documents)
- Reported Properties
- Categories and Amenities Management
- Analytics
- *(Phase 2+)* Promotion Packages Management (create/edit/deactivate, set price and duration)
- *(Phase 2+)* Subscription Plans Management (create/edit/deactivate, set price, listing limit, benefits)
- *(Phase 2+)* Verification Pricing, Payments, Advertisements

---

## 9. Business Rules

- Visitors can browse properties without logging in.
- One member account can both buy/rent and sell/lease; there is no separate buyer or seller account.
- Only authenticated users can create property listings.
- Seller verification is triggered when a member first clicks "Post a Property", never at registration.
- A member must have a verified email and a complete seller profile (Level 1) to create or submit a listing; agents also need Level 2 details.
- Agents with an expired license cannot submit new listings until the license is renewed.
- Verification documents are private and visible only to administrators.
- Members cannot send inquiries on, or report, their own listings.
- Sellers can only modify their own properties.
- Administrators can moderate all listings.
- Newly submitted properties must be reviewed before publication.
- Only approved and active properties appear in public search results.
- Archived or rejected listings must not appear in public results.
- Buyers can save properties and submit inquiries.
- Property images must be validated for file type and size.
- Users must not be able to assign themselves administrator privileges.
- All sensitive operations must be authorized on the backend.

### Monetization Rules (Phase 2+)
- Posting a basic listing remains **free**.
- Only `Approved` listings can be promoted.
- Promotions expire automatically at the end of their duration.
- Active listing count must not exceed the user's subscription plan limit.
- Payment success must be confirmed **server-side** via gateway webhook/callback — never trust a frontend success message.
- Verified badges require actual identity and professional credential checks, not just payment.
- All prices, durations, and limits are **admin-editable** and read from the database — never hard-coded (see [10.9](#109-admin-managed-pricing)).
- A price change applies only to **new purchases and renewals**; existing active promotions/subscriptions keep the price paid.

---

## 10. Monetization and Promotions

> Monetization is **not part of the MVP**. It is introduced gradually after the marketplace has users and listings.

### 10.1 Rollout Phases

| Phase | Focus                     | Features                                                                 |
| ----- | ------------------------- | ------------------------------------------------------------------------ |
| 1     | Build the audience        | Free registration, free listings, free inquiries, admin listing approval |
| 2     | Featured listings         | Paid property promotion, homepage featured properties, search-result priority |
| 3     | Subscriptions             | Agent monthly plans, agency accounts, listing limits per plan            |
| 4     | Expand revenue            | Advertisements, verified agent services, advanced analytics, lead-management tools |

### 10.2 Featured / Promoted Listings *(Highly recommended — easiest to implement)*

Users post for free, but can pay to appear at the top of search results or on the homepage.

| Package   | Price | Benefits                         |
| --------- | ----- | -------------------------------- |
| Free      | ₱0    | Regular listing                  |
| Featured  | ₱199  | Featured for 7 days              |
| Premium   | ₱399  | Featured for 15 days             |
| Spotlight | ₱699  | Homepage promotion for 30 days   |

*Example:* 50 sellers × ₱199 = **₱9,950**

### 10.3 Monthly Subscriptions for Agents *(Highly recommended)*

| Plan         | Monthly Price | Listing Limit |
| ------------ | ------------- | ------------- |
| Free         | ₱0            | 2 properties  |
| Starter      | ₱499          | 10 properties |
| Professional | ₱999          | 30 properties |
| Agency       | ₱1,999        | 100 properties |

Premium benefits may include:
- More active property listings
- Agent profile verification
- Performance analytics
- Featured listing credits
- Priority support
- Agency branding

### 10.4 Advertising

Banner placements or sponsored sections sold to:
- Banks offering housing loans
- Mortgage providers
- Interior designers
- Furniture stores
- Construction companies
- Moving services
- Property developers

Google AdSense can be explored once the site meets its requirements.

### 10.5 Verified Agent Accounts

| Account Type            | Price         |
| ----------------------- | ------------- |
| Basic account           | Free          |
| Verified agent badge    | ₱499 / year   |
| Verified agency account | ₱1,499 / year |

- Verification must involve real identity and professional credential checks.
- Distinguish **licensed real estate professionals** (Philippines) from ordinary property owners and verify credentials where applicable.

### 10.6 Lead Generation / Lead Management

No commission on property transactions — instead, charge for lead-management capabilities:
- Free users receive a limited number of inquiries.
- Premium agents get inquiry management tools.
- Agencies get lead analytics and multiple-agent access.

### 10.7 Example Monthly Revenue (Hypothetical)

| Revenue Source             | Monthly Sales  | Revenue     |
| -------------------------- | -------------- | ----------- |
| Featured listings          | 50 × ₱199      | ₱9,950      |
| Starter subscriptions      | 20 × ₱499      | ₱9,980      |
| Professional subscriptions | 10 × ₱999      | ₱9,990      |
| Agency subscriptions       | 3 × ₱1,999     | ₱5,997      |
| Advertisements             | 2 × ₱2,000     | ₱4,000      |
| **Total**                  |                | **₱39,917** |

> This is an illustration, not a forecast. Actual income depends on traffic, adoption, and willingness to pay.

### 10.8 Payment Processing

- Candidate gateways (Philippines): **PayMongo**, **Xendit**, **GCash**.
- Use the gateway's hosted checkout; never store card details.
- Confirm payment status only through authenticated server-side webhooks/callbacks.
- Activate promotions/subscriptions only after server-verified payment.

### 10.9 Admin-Managed Pricing

All prices in this section are **starting values only**. The administrator can change them at any time from the admin dashboard without a code change or redeploy.

**Admin can manage:**

| Item                  | Editable fields                                                    |
| --------------------- | ------------------------------------------------------------------ |
| Promotion packages    | Name, price, duration (days), placement (search / homepage), description, active/inactive, display order |
| Subscription plans    | Name, monthly price, listing limit, featured-listing credits, benefits, active/inactive, display order |
| Verification services | Name, yearly price, active/inactive                                |
| Advertisement slots   | Placement, price, duration, active/inactive                        |

**Rules for price changes:**
- Prices are stored in the database (`PromotionPackages`, `SubscriptionPlans`, etc.), never hard-coded in Angular or the API.
- Each purchase stores a **price snapshot** (amount, duration, limits) in `ListingPromotions` / `UserSubscriptions` / `Payments`, so history and invoices stay accurate after a price change.
- New prices apply to **new purchases and renewals** only. Active promotions/subscriptions keep their original price and benefits until they expire or renew.
- Plans and packages are **deactivated, not deleted**, if anyone has bought them, so past records stay intact.
- Every pricing change is logged (who changed it, old value, new value, when) in a `PricingChangeHistory` table.
- Only the `Admin` role can change pricing; this is enforced on the backend.

---

## 11. Future Enhancements

- Verified agent badges
- Real estate agency accounts
- Subscription plans for agents
- Featured and promoted property listings
- Online booking for property viewings
- Messaging between buyers and sellers
- Property comparison
- Saved searches and alerts
- Advanced map search
- Analytics for property owners
- Payment integration for premium listings

---

## 12. Initial Development Goal (MVP)

The first release focuses on:

1. User registration and login
2. Role-based access control and seller verification on first post (Levels 1–2)
3. Property listing CRUD
4. Property image uploads *(storage provider configured later; use a local/placeholder implementation)*
5. Admin listing approval
6. Public property browsing
7. Property search and filtering
8. Property details page
9. Seller dashboard
10. Buyer inquiries

**Objective:** Launch a functional multi-user real estate marketplace before introducing subscriptions, payments, and advanced features.

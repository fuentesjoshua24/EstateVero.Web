# CLAUDE.md – EstateVero development guide

EstateVero is a real estate marketplace for the Philippines: members search, save and inquire about properties,
and post their own listings after verification; administrators moderate listings, verify sellers and agents, and
manage plans and prices. **What** to build is in [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) (in the
EstateVero.Web repository). This file says **how**: the standards every change follows. When code conflicts with
these rules, the code is probably wrong.

> This file is kept identical in `EstateVero.Web` and `EstateVero.API`.

The authentication entry point (sign-in, registration, email verification, sessions, lockout, rate limiting, CSRF,
Cloudflare Worker, test harness) was ported from ClothingHub and reduced to two roles. Do not rewrite it; extend it.

---

## 1. Working rules

1. Work **one batch at a time** (REQUIREMENTS.md, phased rollout). A batch is done only when it builds, its tests
   pass, and it has been checked.
2. Report status precisely: *compiled* ≠ *unit-tested* ≠ *tested against SQL Server* ≠ *tested in a browser*
   ≠ *tested with real SMTP / payment gateway* ≠ *tested in production*.
3. No placeholder business logic, no fabricated listings, prices, statistics, reviews or notifications in the UI.
   Seed data must be clearly marked as sample data.
4. Behaviour comes from data and settings (property types, plans, prices, limits). Never branch on a plan, city or
   property-type name in code. **Every price, plan and limit is editable by administrators**; a price change applies
   only to new purchases and renewals, and every purchase keeps a price snapshot.
5. Business rules live in services and pure domain classes, never in controllers or components. **The API computes
   every price, fee and limit check**; the web app only displays them.
6. New feature = new tests in both repositories.
7. **Any change to the database, operational seed data, or an application flow ships with both of these, in the
   same change:**
   - `UML.md` updated (ER and sequence diagrams, "last updated" line), and `OVERVIEW.md` when a screen or business
     flow changes. Both live only in `documentation/` (EstateVero.API); the web repository keeps only `docs/REQUIREMENTS.md`. Every
     Mermaid block still parses.
   - The deploy script regenerated with `EstateVero.API/deploy/generate-migration-script.ps1` (never
     `dotnet ef migrations script` alone: it lacks the SET options). Test with `sqlcmd -b` on local
     `estatevero_test` only: apply once to a fresh test database, then rerun to verify idempotency. Never use
     `estatevero_db` for these checks. Production applies migrations at startup (`Database:ApplyMigrationsOnStartup`);
     the script is the manual alternative.
   The deploy script includes migration-seeded roles and non-secret operational starter data, but never creates
   users or embeds passwords. The first administrator is created at API startup from `Bootstrap:*` secrets; remove
   those settings after the first account is provisioned.

## 2. Stack

| Concern | Choice |
|---|---|
| Frontend | Angular 21, standalone components, signals, TypeScript strict, SCSS design tokens |
| Frontend tests | Vitest via `@angular/build:unit-test` (`npm test`) |
| Edge | Cloudflare Worker (`src/worker.ts`) serves the SPA and proxies `/api/*` |
| Backend | ASP.NET Core (.NET 10) Web API, controllers, ProblemDetails, built-in rate limiter |
| Data | EF Core 10 + SQL Server in **every** environment (SQL Express locally) |
| Auth | JWT (HS256) in an HttpOnly cookie `estatevero_auth`, revoked via `SessionVersion` |
| Hashing | `PasswordHasher<User>` (no Identity stores/UI) |
| Email | SMTP via MailKit, configured through `Email:*` secrets |
| Payments | PayMongo / Xendit (GCash, cards) – later batch, setup only |
| Backend tests | xUnit + `WebApplicationFactory` against a real `estatevero_test` SQL Server database |

Local ports: API `http://localhost:5100`, web `http://localhost:4200`.

Do not add packages for what the framework already does (validation, mapping, mediator, rate limiting).

## 3. Accounts, roles and sessions

* Two system roles (`RoleDefaults`): **Member** (everyone, buying and selling) and **Admin**. Registration never
  asks whether someone is a buyer or a seller. Selling is unlocked by seller verification on the first
  "Post a property" (Level 1 basic, Level 2 PRC-licensed agent/broker, Level 3 optional ID / ownership proof) –
  that is verification data, not a role.
* Admin endpoints carry `[Authorize(Policy = Policies.Admin)]`. Roles are reloaded from the database per request
  (`OnTokenValidated`), and granting or removing Admin bumps `SessionVersion`.
* Nobody changes their own admin access or status through admin endpoints (`IUserService.EnsureCanManageAsync`).
* Administrative changes record an audit entry with `IAuditTrail.Record(...)` **before** the same `SaveChanges`
  (never a separate save). Never put secrets (reset links, tokens) in audit summaries.
* `AccountStatus`: Active, Suspended (with `SuspendedUntil`), Banned, Deactivated. `UserRules.CanSignIn`
  (SQL expression + in-memory twin) is the single definition of "may sign in / keep using a token".
* Members sign in with **email** (unique, stored trimmed + lower-case). Profile: first name, last name, optional
  Philippine mobile number (stored `+639XXXXXXXXX`, `UserRules.NormalizePhone`), marketing opt-in.
* Every token carries `session_version`; `OnTokenValidated` rejects it unless the account can sign in and the
  version matches. Logout, password change/reset, admin access change and non-active status bump the version.
* Email verification and password reset use random tokens stored as SHA-256 hashes, sent in the URL fragment.
  `Auth:RequireEmailVerification` is **false** locally until SMTP is configured; admins can mark an email verified
  and issue a one-hour reset link.
* The first administrator is created (or promoted) at startup from `Bootstrap:AdminEmail` / `Bootstrap:AdminPassword`
  (user secrets / environment variables only) while no administrator exists.
* Secrets (`Jwt:Secret`, bootstrap password, SMTP, proxy secret, payment keys) are **never** committed: user
  secrets locally, environment variables on hosts. EstateVero never shares secrets with ClothingHub.

## 4. API conventions

* Layout: `Common/` (claims, auth, policies, exceptions, extensions, middleware, logging, options, rate limiting,
  validation), `Controllers/`, `Data/` (DbContext, configurations, migrations, seeder, queries),
  `Domain/Entities/` and pure domain rules, `Dtos/`, `Services/`.
* Controllers are thin: bind, call one service method, return. No try/catch in controllers.
* Services take the DbContext directly (no repository layer). One interface per service only where it is a seam
  for tests or substitution.
* Throw `AppException` subclasses (400/401/403/404/409/429); `GlobalExceptionHandler` writes ProblemDetails.
  Unexpected errors return a generic 500.
* Never trust a user id from the route or body for "self" operations: use `User.GetUserId()`. Never trust a
  price or fee from the client. Another member's listing, inquiry or saved item is a 404.
* Requests are classes with DataAnnotations; responses are immutable records; never return entities. Project to
  DTOs in SQL (`SelectDto()`), so sensitive columns are never read.
* IDs are application-generated GUIDs; timestamps are UTC `datetime2` read back as `DateTimeKind.Utc`; money is
  `decimal(18,2)` (PHP).
* Tables lower snake case, keys `{Entity}Id`, routes kebab case, JSON camelCase, enums as strings.
* Columns with database defaults use `.HasDefaultValue(x).ValueGeneratedNever()` (`RegisterSqlTests`).
* SQL Server uses `EnableRetryOnFailure`: write related rows in a **single `SaveChanges`**; use idempotency keys
  and `rowversion` / atomic conditional updates for concurrent writes (payments, listing quotas).
* Notifications: `INotificationService.Stage` adds the row to the caller's save (never a separate save). Emails are
  sent after the save, best effort.
* Settings (`StoreSetting` definitions) hold admin-editable limits such as `listings.max-images`; each definition
  validates its own range.
* Images: never in SQL Server. Store through `IImageStorage`, accept only JPEG/PNG/WebP detected from the bytes
  (`ImageStorage.Detect`), without their metadata (`ImageMetadata.Remove`: GPS), within the size setting, served from `/api/media/*`. Delete the file only after the row
  is gone. Verification documents are private and never served from the public media path.
* Migrations run at startup only when `Database:ApplyMigrationsOnStartup` is `true` (on in Development and Production,
  off by default elsewhere; see `documentation/DEPLOYMENT.md` in EstateVero.API). Responses under
  private API prefixes are `no-store` (`SecurityHeadersMiddleware`).
* Security events go through `SecurityLog` (`[LoggerMessage]`, EventIds 5001–5099). Log ids, never passwords,
  tokens, email addresses or phone numbers.

## 5. Web conventions

* Standalone components, `ChangeDetectionStrategy.OnPush`, `inject()`, signals/`computed()`,
  `input()`/`output()`, `@if/@for/@switch`. No NgModules, no constructor injection, no `any`.
* Typed `nonNullable` reactive forms. Validators mirror the API rules; the API stays authoritative.
* Every route lazy-loads its component and sets a `title` (`… · EstateVero`). Guards: `authGuard`, `adminGuard`
  (members are sent to `/`), `guestGuard`. Each admin page has a matching `ADMIN_NAV_ITEMS` entry.
* Layouts: `StoreLayout` (public header/footer) for the public site and account; `AdminShell` (sidebar + top bar)
  for `/admin`.
* Never store tokens or user objects in browser storage. Role checks in the UI only control visibility.
* All colours come from the tokens in `src/styles.scss`. Component styles never hard-code colours. Shared
  primitives: `.panel`, `.btn`, `.form-field`, `.alert`, `.badge`, `.checkbox-field`.
* Prices are formatted as `₱`; never compute fees or totals in the browser.
* Responsive: phone < 600px, tablet 600–899px, desktop ≥ 900px; tables become cards below 640px; 16px inputs on
  mobile; no horizontal scroll at 320px; respect `prefers-reduced-motion`.
* Accessibility: labels for every input, `role="alert"` for errors, `role="status"` for confirmations, visible
  focus, `aria-label` on icon-only buttons, colour never the only signal.

## 6. Tests

* API: `dotnet test` (needs local SQL Express; the test database `estatevero_test` is dropped and migrated per
  run and guarded by `TestDatabaseGuard`). Cover every endpoint's success and 400/401/403/404/409/429 paths.
* Web: `npm test` and `npm run build` must both pass.

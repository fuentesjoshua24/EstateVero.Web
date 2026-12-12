# EstateVero

EstateVero is a real estate marketplace for the Philippines. Members search, save and inquire about properties for
sale or rent, and post their own listings after seller verification. Administrators moderate listings, verify
sellers and agents, and manage plans, prices and promotions. The product plan is
[`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) (EstateVero.Web repository); coding standards are in `CLAUDE.md`.
The purpose, main steps, flows, architecture, domain model and security review are in `documentation/OVERVIEW.md` (EstateVero.API repository).

> This README is kept identical in `EstateVero.Web` and `EstateVero.API`.

| Repository | Purpose | Hosting (planned) |
|---|---|---|
| `EstateVero.Web` | Angular SPA + Cloudflare Worker that proxies `/api/*` | Cloudflare Workers (`estatevero-web`) |
| `EstateVero.API` | ASP.NET Core Web API, EF Core, SQL Server | To be decided |

## Status

**Batches 1 (foundation), 2 (post a property), 3 (moderation), 4 (public search and saved properties), 5 (inquiries, dashboard, reports), 6 (map, analytics, SEO), 7 (featured listings, payments), 8 (subscription plans) and 9 (advertising, verified badges, lead tools, seller analytics) are built.** Batch 1 was ported from ClothingHub and reduced to
the marketplace's needs. Nothing is deployed yet.

| Works now | Notes |
|---|---|
| Register (email, first and last name, optional PH mobile, marketing opt-in, terms) | No buyer/seller question; everyone is a Member |
| Sign in, sign out, 15-minute token with refresh, 10-minute idle timeout | Sign-out revokes every session |
| Email verification, forgot password, reset password | Emails need `Email:*` secrets (see below) |
| Account lockout (5 failures → 15 minutes), rate limits, CSRF origin check | |
| Account page: name, phone, marketing opt-in, password change, email verification status; notifications | |
| Two roles: Member and Admin | Admins invite administrators, make/remove administrators, suspend, ban, deactivate |
| Admin area: Overview, Users, Audit log, Settings | Settings: listing image limits, minimum description length, announcement |
| Audit log of account and setting changes | Written in the same transaction as the change |
| First administrator created from `Bootstrap:*` settings | See setup below |
| Seller profile on first "Post a property": owner, or PRC-licensed broker / salesperson with PRC ID photo | PRC ID stored privately (`Storage:PrivatePath`); only administrators can open it |
| Listing drafts: sale or rent, category-driven required fields, address and manual map pin, amenities | Pin placed on a map, or typed as latitude/longitude. A member can keep 20 unfinished listings (admin setting; archived drafts count) |
| Photos and floor plans: upload, cover, order, delete | JPEG/PNG/WebP detected from the bytes; limits from admin settings. GPS position and other hidden data are removed before the file is stored |
| Submit for review with ownership declaration; withdraw, archive, restore, delete never-submitted drafts; My listings | A listing is public only after approval |
| Admin moderation: review queue, approve, reject or remove with a reason; overview counts | Decisions carry the reviewed version (409 if the seller changed it); never your own listing; seller notified, audited |
| Agent verifications: PRC details and private ID photo, verify, reject or revoke | A rejected agent cannot post until they correct the license or upload a new ID |
| Categories and amenities admin | Required specifications per category; anything in use can only be deactivated |
| Public search: keyword, sale/rent, type, province and city, price, rooms, areas, furnishing, amenities, sorting | Filters live in the URL; only approved listings of sellers in good standing |
| Property page: photos, details, amenities, location, seller and PRC license state | Hidden addresses show only the area; the seller's number needs an account |
| Saved properties | One that is no longer public stays in the list without its details |
| Inquiries: message the seller from the property page, conversations with replies, read state | Verified email needed; one conversation per property; daily limit in Settings; only the two members can read it |
| Member overview: listings by status, times saved, received and sent inquiries | |
| Notification emails for inquiries, replies, moderation, license and report decisions | Verified addresses only; sent in the background, not retried; need `Email:*` secrets |
| Report a property; admin Reports page | The seller is not told who reported; removing a listing closes its reports |
| Map view of the search, and a map on each property page | OpenStreetMap tiles with Leaflet, no key needed; a hidden address shows only an area of about 1 km |
| Admin analytics: totals, daily activity for 7, 30 or 90 days, listings by type and city | Counted from live data, in Philippine days |
| SEO: titles, descriptions and link previews for property and search pages, sitemap.xml, robots.txt | Written by the Cloudflare Worker, so only there and not with `npm start` |
| Promote a published listing: packages, hosted PayMongo checkout (GCash, Maya, cards), billing history | Off until `Payments:PayMongo:SecretKey` is set. **Tested against a stand-in only, not with PayMongo itself** |
| Featured listings lead the default search order and appear on the home page, always labelled | End by themselves; how many the home page shows is a setting |
| Admin promotions and prices with full price history; admin payments list | A change applies to new purchases only; refunds are made in PayMongo's dashboard |
| Plans limit how many listings are waiting for review or published: free 2; paid monthly plans for more, bought through the same checkout | Nothing renews automatically: reminder before the end, then a grace period (both in Settings), then extra listings are paused until a new plan starts. **Same PayMongo caveat as above** |
| Featured credits of a plan promote a listing without another payment | The starter plans include none; set them in Admin → Plans |
| Admin plans: price, listing limit, credits, benefits text, order, active or not | A change applies to new purchases and renewals only; same price history as promotions. Team accounts for agencies are not built |
| Verified badges for agents and agencies, yearly, through the same checkout | Can be bought only after our check (PRC license; for agencies also the DTI or SEC registration), and hidden while the check does not hold. **Same PayMongo caveat as above** |
| Lead tools: stage, private note and follow-up date per inquiry, filters and search | Part of a plan (starter plans: Professional and Agency) |
| Monthly limit of new inquiries per plan | Built, but every starter plan has no limit; set one in Admin → Plans. Inquiries above it stay locked for the seller until a bigger plan |
| Seller analytics: views, saves and inquiries per day and listing; answer times and lead stages | Part of a plan (Professional and Agency; lead numbers only Agency). Views are counted without storing anything about visitors |
| Advertising on the home page, search and property pages, always labelled | Campaigns are entered by administrators, who record the payment they received themselves; views and clicks are counted |

The first release (free listings) was complete with Batch 6. What is left before going live is the launch checklist in
`documentation/DEPLOYMENT.md` (EstateVero.API repository).

Batch 9 was the last batch of the plan. Ideas for later are under "Future enhancements" in `docs/REQUIREMENTS.md`.

## Local setup

Prerequisites: .NET 10 SDK, Node 24 + npm, SQL Server Express (`.\SQLEXPRESS`, Windows authentication).

### API (`EstateVero.API`)

```powershell
cd EstateVero.API\EstateVero.API
dotnet user-secrets set "Jwt:Secret" "<at least 32 random characters>"
dotnet user-secrets set "Bootstrap:AdminEmail" "<your email>"
dotnet user-secrets set "Bootstrap:AdminPassword" "<password: 8+ chars, a letter and a number>"
dotnet run
```

* Runs on `http://localhost:5100`. Pending migrations are applied to `estatevero_db` on startup because
  `Database:ApplyMigrationsOnStartup` is `true` in appsettings.Development.json (and in Production); set it to `false` to stop that.
* `Jwt:Secret` is never in appsettings. Production refuses to start without `Jwt__Secret`. In Development a random
  key is made per run when the secret is missing (local sign-ins end when the API restarts).
* The bootstrap settings are used only while no administrator exists (optional: `Bootstrap:AdminFirstName` /
  `AdminLastName`). If an account with that email already exists it is promoted. Remove the password secret
  afterwards.

To add local accounts without the bootstrap settings (for example a test administrator and a test member), open
`deploy/user-insert-script.sql` (EstateVero.API repository) in SSMS, fill in the email, names, optional phone, password and
`@IsAdmin` (1 = administrator, 0 = member), and execute it. Type the password itself: the script hashes it exactly
like the API and stores only the hash. The account is active, its email is verified and the terms are accepted, so
it can sign in at once. Run it again with other values for more accounts; an existing email is refused and nothing
changes.

* The database needs the EstateVero tables first: start the API once, or run `deploy/estatevero-migrations.sql`.
  The script uses `estatevero_db`; change its `USE` line for another name.
* It refuses connections that do not come from this computer. Never use it for production accounts: there the
  first administrator comes from the `Bootstrap__*` settings, and everyone else registers or is invited.
* Do not commit the file with a real password filled in.

To send real email locally, add SMTP secrets (for Gmail, an app password):

```powershell
dotnet user-secrets set "Email:Host" "smtp.gmail.com"
dotnet user-secrets set "Email:UserName" "<sender address>"
dotnet user-secrets set "Email:Password" "<app password>"
dotnet user-secrets set "Email:FromAddress" "<sender address>"
```

Without them, emails are logged and dropped, and administrators can mark emails verified or create reset links
from the Users page.

To sell promotions, plans and badges locally, add the **test** secret key of a PayMongo account (`sk_test_…`):

```powershell
dotnet user-secrets set "Payments:PayMongo:SecretKey" "<sk_test_ key>"
```

PayMongo cannot reach `localhost`, so no webhook arrives there. Payments are still confirmed when you return from the
checkout, or by the regular check within 5 minutes.

### Web (`EstateVero.Web`)

```powershell
npm ci
npm start
```

Open `http://localhost:4200`. In development the app calls the API at `http://localhost:5100` directly.

## Tests

| Command | Where | Notes |
|---|---|---|
| `dotnet test` | `EstateVero.API` | Needs SQL Express; drops and migrates `estatevero_test` each run |
| `npm test` | `EstateVero.Web` | Vitest unit tests |
| `npm run build` | `EstateVero.Web` | Production build (must pass) |

## Configuration

| Setting | Where | Purpose |
|---|---|---|
| `ConnectionStrings:Default` | appsettings.Development.json / env `ConnectionStrings__Default` | SQL Server |
| `Jwt:Secret` | user secrets / env `Jwt__Secret` | Token signing key (≥ 32 chars) |
| `Database:ApplyMigrationsOnStartup` | appsettings.Development.json and appsettings.Production.json (`true`), base appsettings (`false`) / env `Database__ApplyMigrationsOnStartup` | `true` applies pending migrations at startup; `false` leaves the schema to the deploy script |
| `Bootstrap:Admin*` | user secrets / env `Bootstrap__Admin*` | First administrator |
| `Auth:RequireEmailVerification` | appsettings | Keep `false` until SMTP works |
| `Email:*` | user secrets / env `Email__*` | SMTP |
| `App:FrontendUrl`, `Cors:Origins` | appsettings.{Environment}.json | Links in emails, allowed web origin |
| `RateLimiting:ProxySecret` | env `RateLimiting__ProxySecret` + Worker secret `PROXY_SECRET` | Real client IP through the Worker |
| `Storage:LocalPath` | appsettings.Development.json / env `Storage__LocalPath` | Folder for uploaded images, served at `/api/media/*` |
| `Storage:PrivatePath` | appsettings.Development.json / env `Storage__PrivatePath` | Folder for PRC ID photos and agency registrations, never served; not inside `LocalPath` |
| `Payments:PayMongo:SecretKey` | user secrets / env `Payments__PayMongo__SecretKey` | Sells promotions, plans and badges; without it nothing is for sale |
| `Payments:PayMongo:WebhookSecret` | user secrets / env `Payments__PayMongo__WebhookSecret` | Checks PayMongo's webhooks; without it they are refused |
| `Payments:PayMongo:PaymentMethods` | optional, env `Payments__PayMongo__PaymentMethods` | Default `gcash,paymaya,card`; each must be active on the PayMongo account |
| `mapTileUrl`, `mapAttribution` | `EstateVero.Web/src/environments/*.ts` | Map tile provider; its host must also be in `img-src` in `public/_headers` |

`appsettings.Production.json` names `estatevero-web.myproject24.workers.dev`; `wrangler.jsonc` has a placeholder
`API_ORIGIN`. Set both when hosting is chosen.

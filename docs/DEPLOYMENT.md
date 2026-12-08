# EstateVero – deployment, backups and launch checklist

> Kept identical in `EstateVero.Web/docs` and `EstateVero.API/docs`.

**Status:** nothing has been deployed. Hosting is still an open decision; this guide assumes ClothingHub's
setup — Cloudflare Workers for the web app and MonsterASP (or any Windows/IIS or Linux host with .NET 10) for the API
and SQL Server. Every step below was written against the code; none has been run against a real host yet.

## 1. What runs where

| Part | Where | Notes |
|---|---|---|
| Web (Angular build + `src/worker.ts`) | Cloudflare Workers, static assets | Proxies `/api/*`; writes the SEO tags, `sitemap.xml` and `robots.txt` |
| API (`EstateVero.API`) | .NET 10 host, HTTPS only | `ASPNETCORE_ENVIRONMENT=Production`; applies pending migrations on startup (`Database:ApplyMigrationsOnStartup` is `true` in appsettings.Production.json) |
| Database | SQL Server (any edition) | Schema from `deploy/estatevero-migrations.sql` (in the API repository) |
| Listing photos | Folder on the API host (`Storage:LocalPath`) | Must be backed up with the database (move to object storage later) |
| PRC ID photos and agency registrations (private) | Another folder on the API host (`Storage:PrivatePath`) | Never served publicly; back up encrypted |
| Map tiles | OpenStreetMap's public tile server | Free for light use with the attribution shown, no uptime promise. Switch to a paid tile provider when traffic grows (`src/environments/*.ts` and `img-src` in `public/_headers`) |

## 2. Database

1. Create an empty database and a login with `db_datareader`, `db_datawriter` and `db_ddladmin` (or run the script as an
   administrator and give the app login only reader/writer).
2. Run `EstateVero.API/deploy/estatevero-migrations.sql`. It is **idempotent**: it applies only the migrations the
   database does not have yet, so the same script is safe on a new or an existing database.
3. After every release with a new migration, regenerate and run it:
   ```powershell
   powershell -ExecutionPolicy Bypass -File EstateVero.API\deploy\generate-migration-script.ps1
   ```
   The script adds the SET options SQL Server needs for filtered indexes (`QUOTED_IDENTIFIER ON` etc.); a plain
   `dotnet ef migrations script` output fails in sqlcmd with error 1934.
   Back up the database first (section 6).

The script seeds the built-in roles (Member, Admin), the starter categories and amenities, three starter promotion
packages (₱199, ₱399, ₱699; change them in Admin → Promotions) and four plans (free with 2 listings, ₱499 with 10, ₱999
with 30, ₱1,999 with 100; change them in Admin → Plans), the two yearly badges (₱499 and ₱1,499; Admin → Badges) and three
advertising slots (₱2,000 for 30 days each; Admin → Advertising). It contains no accounts,
listings or secrets.

**Automatic updates (the default in production):** `appsettings.Production.json` sets
`Database:ApplyMigrationsOnStartup` to `true`, so after you publish a build with a new migration, the API applies it
itself when it restarts; you do not need to run the script. **Back up the database before publishing a release that
contains a migration** (section 6). To go back to applying changes by hand, set the host variable
`Database__ApplyMigrationsOnStartup=false` (no redeploy needed) and run the script as above.

## 3. API

```powershell
cd EstateVero.API\EstateVero.API
dotnet publish -c Release -o ..\publish
```

Upload `publish/` and set these as **environment variables on the host** (never in appsettings or the repository):

| Variable | Value |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `ConnectionStrings__Default` | SQL Server connection string (encrypted connection) |
| `Database__ApplyMigrationsOnStartup` | Optional. Production already uses `true` (appsettings.Production.json); set `false` here to switch to the deploy script without a redeploy |
| `Jwt__Secret` | 64+ random characters; the API refuses to start without it. Changing it signs everyone out |
| `App__FrontendUrl` | Public web address, e.g. `https://estatevero.example` (links in emails) |
| `Cors__Origins__0` | The same web address |
| `RateLimiting__ProxySecret` | Random string, same value as the Worker's `PROXY_SECRET` |
| `Storage__LocalPath` | Writable folder outside the web root for listing photos. Without it photos cannot be uploaded |
| `Storage__PrivatePath` | A second writable folder outside the web root, not inside `Storage__LocalPath`, for PRC ID photos and agency registrations. Without it agents cannot finish their seller profile |
| `Bootstrap__AdminEmail` / `Bootstrap__AdminPassword` | Only for the first API start; **remove both** after the account is created |
| `Email__*` | SMTP settings (Gmail for now, below). Leave `Auth__RequireEmailVerification` false until email works |
| `Payments__PayMongo__SecretKey` | PayMongo secret key. Without it promotions, plans and badges are not for sale |
| `Payments__PayMongo__WebhookSecret` | Secret of the PayMongo webhook (below) |
| `Payments__PayMongo__PaymentMethods` | Optional, default `gcash,paymaya,card`. Remove any method your PayMongo account does not have |

**Email through Gmail (production only).** Set these five on the host; leave `Email__FromName` at its default
("EstateVero"):

| Variable | Value |
|---|---|
| `Email__Host` | `smtp.gmail.com` |
| `Email__Port` | `587` (STARTTLS) — or `465` together with `Email__UseSsl=true` |
| `Email__UseSsl` | `false` for 587, `true` for 465 (the pair must match, or connecting hangs and fails) |
| `Email__UserName` | `estatevero.notifications@gmail.com` (the full address) |
| `Email__Password` | A 16-character Google **app password** (Google Account → Security → 2-Step Verification → App passwords), never the account password |
| `Email__FromAddress` | `estatevero.notifications@gmail.com` (same account; Gmail rewrites any other sender) |

Registration verification, password recovery and administrator invitations use six-digit codes that expire after one hour.
Password recovery also exchanges a verified code for a one-time reset grant, valid for one hour. Code hashes use the
existing `Jwt__Secret`; no additional secret is needed. An administrator can invite others
from Admin → Users; the invitee sets their own password and accepts the terms. The invitation email links to the web
app's `/accept-invitation` page, so `App__FrontendUrl` must be correct.
Members who close registration before verification can request a new code from the login screen using their email;
the resend response is generic and does not reveal whether the account exists or needs verification. Expiring an OTP
does not delete the pending account; no automatic cleanup policy is currently configured.

The migration script deliberately does **not** create an administrator or contain a password. After applying it,
set `Bootstrap__AdminEmail` and `Bootstrap__AdminPassword` as host environment variables, then start the API.
`DbSeeder` creates (or promotes) the first administrator at startup; it does not require an existing user to be
signed in. Once you confirm that account can sign in, remove the two bootstrap variables. Removing them does not
delete the account. In Development, use user secrets rather than committing bootstrap credentials.

Gmail sends at most about 500 messages a day from one account; move to a transactional provider before that becomes
a limit. To check it after a restart: `GET /api/auth/settings` shows `"emailDeliveryEnabled": true`; then use “Forgot
password” for an account whose inbox you can read. If nothing arrives, the API log shows “Password reset email delivery
failed.” with the SMTP error underneath (wrong app password, blocked port). Only then set
`Auth__RequireEmailVerification=true`; when enabled it blocks unverified members at sign-in and on existing sessions.

**Payments through PayMongo.** Start with the test key (`sk_test_…`) and go live only after a complete test purchase:

1. In the PayMongo dashboard, copy the secret key into `Payments__PayMongo__SecretKey`.
2. Create a webhook for `https://<api>/api/payments/webhooks/paymongo` with the event `checkout_session.payment.paid`, and
   copy its secret (`whsk_…`) into `Payments__PayMongo__WebhookSecret`. Test and live mode have separate keys and webhooks.
3. `App__FrontendUrl` must be correct: PayMongo sends the buyer back to `/account/payments/…` there.
4. Restart, buy a promotion and pay with a PayMongo test method. The payment page says "Payment received", and the PayMongo
   dashboard shows the webhook answered with 200. A 401 means the webhook secret is wrong (or PayMongo signs differently
   than its documentation says: the signature check has not been tried with a real webhook yet). Payments are then still
   confirmed on return and by the regular check every 5 minutes, but fix it: PayMongo disables a webhook that keeps failing.

The regular checks (payments every 5 minutes; plan and badge reminders, ends and pausing every 15 minutes) run inside the API, so they
stop while the host puts an idle app to sleep and catch up when it wakes. Refunds are made in the
PayMongo dashboard; EstateVero does not record them and does not end the promotion, the plan or the badge. The payment page is no official
invoice: ask an accountant how to issue BIR-registered invoices before charging real money.

Check `https://<api>/health` returns `{"status":"healthy"}`.

## 4. Web (Cloudflare Worker)

1. In `wrangler.jsonc`, set `vars.API_ORIGIN` to the API's https address.
2. Set the shared secret (prompted, never committed): `npx wrangler secret put PROXY_SECRET`
3. Build and deploy:
   ```powershell
   npm ci
   npm run build
   npx wrangler deploy
   ```
4. Attach the custom domain in Cloudflare. `public/_headers` sets the security headers (CSP, HSTS, frame and referrer
   policy) on every page.

## 5. After deploying

- [ ] `/health` on the API is healthy; the home page loads through the Worker.
- [ ] Sign in as the administrator; remove the `Bootstrap__*` variables; restart the API.
- [ ] Response headers: pages have `Content-Security-Policy` and `Strict-Transport-Security`; `/api/admin/*` and
      `/api/account/*` answer with `Cache-Control: no-store`.
- [ ] Register a member, verify the email from a real inbox, reset a password.
- [ ] Post a listing with a photo, approve it, send an inquiry; the seller's notification email arrives.
- [ ] Upload a PRC ID as an agent and open it in Admin → Agent verifications; its file is not reachable under `/api/media/`.
- [ ] Promote a listing and pay (test mode first); it leads the search results with a "Featured" label.
- [ ] The map on `/search?view=map` shows tiles (no CSP error in the browser console).
- [ ] `/robots.txt` and `/sitemap.xml` open; "view source" of a property page shows its title and `og:image`; an unknown
      property id answers 404. Share a property link in a chat app to see the preview.
- [ ] Add the site to Google Search Console and submit `https://<site>/sitemap.xml`.

## 6. Backups

| What | How often | Keep | Notes |
|---|---|---|---|
| SQL Server full backup | Daily (host's automatic backups, or the job below) | 30 days | Plus a backup right before every migration |
| SQL Server log/differential | Hourly if the host supports point-in-time restore | 7 days | Optional; depends on the plan |
| Image folder (`Storage__LocalPath`) | Daily | 30 days | Without it, listing photos are lost |
| Private folder (`Storage__PrivatePath`) | Daily, encrypted | 30 days | PRC ID photos and agency registrations: personal data |
| Restore test | Monthly | — | Restore into a scratch database and open a few listings |

Self-managed SQL Server example (SQL Agent job or scheduled task):

```sql
BACKUP DATABASE [estatevero] TO DISK = N'D:\Backups\estatevero-full.bak'
WITH COMPRESSION, CHECKSUM, INIT, NAME = N'EstateVero daily full backup';
RESTORE VERIFYONLY FROM DISK = N'D:\Backups\estatevero-full.bak' WITH CHECKSUM;
```

Copy backup files off the server (e.g. to Cloudflare R2 or another provider). Backups contain personal data (RA 10173):
store them encrypted and limit who can read them.

## 7. Launch checklist

- [ ] Hosting confirmed and the steps above run end to end.
- [ ] PayMongo merchant account approved; a full test-mode purchase including the webhook done; then live key and live webhook set.
- [ ] Refund policy in the terms, and BIR-registered invoicing arranged, before promotions, plans, badges or advertising are sold.
- [ ] SMTP configured; then turn on `Auth:RequireEmailVerification`.
- [ ] Image storage decision (local folder is fine for launch if backed up).
- [ ] Real Terms of Service, Privacy Policy and retention policy written (the /terms page is a marked draft).
- [ ] Plans, prices, listing limits, badges and advertising slots checked in the admin area.
- [ ] Administrator accounts are personal; no shared logins.
- [ ] Sample data archived or deleted; the dev/test databases are never copied to production.

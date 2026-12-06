# Bookit – multi-tenant service-booking SaaS (Next.js 15 + Tailwind + Prisma)
Each entrepreneur signs up, gets a tenant and a public page at `/your-slug`, adds services and hours, and customers book without an account.

## Run it
1. `cp .env.example .env` → set `DATABASE_URL` (Neon/Supabase), `AUTH_SECRET` (`openssl rand -base64 32`), `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_NAME`
2. Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in your local environment for the first platform administrator. Use a unique email and a long, unique password; do not commit `.env`.
3. `npm install --legacy-peer-deps` (only if peer-dependency errors appear)
4. `npx prisma migrate dev` (applies the checked-in migrations and generates Prisma Client)
5. `npx tsx prisma/seed-admin.ts`
6. `npm run dev` → `/admin/login` for the platform console; `/register` creates a tenant business.
Deploy: Vercel, same env vars, build command `npm run build`, then `npx prisma migrate deploy` against production.

## Platform administration
The platform console is available at `/admin/login` and uses a separate `bookit_admin_session` cookie (8-hour lifetime). Tenant sessions cannot grant platform access, and signing into either type of account clears the other session cookie. Admin access is never granted by public registration: seed the first `SUPER_ADMIN` using the local-only `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` environment variables, then sign in. The seed script is idempotent for an existing SUPER_ADMIN and refuses to promote an existing tenant account automatically.

`SUPER_ADMIN` can manage tenant status and slugs, platform roles and platform settings. `SUPPORT` can view platform data and audit logs, but cannot change records or reveal customer contacts. Customer contact details are hidden unless a SUPER_ADMIN supplies an access reason; each reveal is audit logged. CSV audit export is SUPER_ADMIN-only and escapes spreadsheet formulas. Failed admin logins use a 5-attempt/15-minute account lockout and an in-process IP rate limit. The in-memory limit is per server process and is not shared across instances; use Upstash or another shared rate-limit service in production.

Platform settings control whether registration is open and configure new tenant timezones, slot intervals and business hours. Tenant suspension blocks the public profile and booking flow and sends tenant members to a page showing the recorded suspension reason. Admin pages are noindex and `/robots.txt` disallows `/admin`.

The seed credentials are read only from environment variables and are not written into source files, client bundles, or documentation. Required setup variables: `DATABASE_URL`, `AUTH_SECRET`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`. Keep the admin password private and rotate it through a secure account-management process.

## Tenant password reset
Tenant members who cannot sign in can choose **Forgot your password?** on `/login` or visit `/forgot-password`. Bookit sends a single-use link to the account email address. Links expire after 30 minutes. Resetting the password signs out all existing tenant and platform-admin sessions for that user. The response is the same whether the email is registered, and reset emails use the configured Resend or Gmail provider described below.

The request and token-submission rate limits are in-memory and apply per server process. Use Upstash or another shared rate-limit service when running multiple production instances. Apply the migration with `npx prisma migrate dev` locally or `npx prisma migrate deploy` in production.

## Subscription plans
New businesses start on a 14-day Starter trial. Existing businesses are migrated as `LEGACY`: their access remains active without a subscription charge or plan limits. The plan catalog is Starter (KES 299/month or 2,990/year, 50 bookings/month and 1 team member), Professional (KES 699/month or 6,990/year, 250 bookings/month and 3 team members), and Business (KES 1,499/month or 14,990/year, 1,000 bookings/month and 10 team members). Team limits include the owner. Monthly usage counts bookings by creation time in the tenant's timezone, including cancelled bookings.

Owners can review usage and submit a payment reference at `/dashboard/subscription`. Bookit does not collect or verify money automatically: a `SUPER_ADMIN` must check the reference and approve or reject it under `/admin/subscriptions`. Configure the payment instructions in Platform settings first. Trial or paid-period expiry is notice-only: it does not block the dashboard or booking flow, while the selected plan's booking and team limits continue to apply. Use `npx prisma migrate dev` locally and `npx prisma migrate deploy` in production to apply the subscription migration.

## What exists
Registration and login · tenant creation with default hours (Mon–Fri 08:00–18:00, Sat 09:00–15:00) · email-based tenant password reset · signed-in multi-tenant switching · owner/staff roles · public profile `/[slug]` · service management with search, filters, pagination, booking counts and activate/deactivate · weekly hours and blocked time · tenant-timezone-aware slot engine (`src/lib/slots.ts`) · public booking flow and confirmation pages · manually created bookings, date/status/service/customer search, detail views, rescheduling and status management · customer directory, manual customer entry, editing, search and booking history · daily, weekly and monthly calendar views · dashboard status/service summaries and date filters · manual payment-status tracking and CSV booking reports · account details and password updates · business profile, timezone, operating hours and booking preferences · QR code and WhatsApp share link.

Run the focused automated tests with `npm test`; run type-checking with `npx tsc --noEmit`.

## Booking notifications
Booking alerts, status updates, 30-minute reminders and daily summaries are tenant-specific. Owners configure recipients and channels at `/dashboard/settings/notifications`; delivery history is available at `/dashboard/notifications`. Email uses Resend and WhatsApp uses Meta Cloud API approved message templates. Provider acceptance is recorded as `SENT`; delivery receipts/webhooks are not configured.

Platform email alerts use the same configured email provider and go to all `SUPER_ADMIN` accounts. They cover new business registrations, subscription payment references awaiting review, and a platform admin account locked after repeated failed logins. Routine tenant booking messages are not copied to platform admins. A failed platform alert is logged and does not undo a successful registration or payment-reference submission; configure the email provider to receive these alerts.

Set `EMAIL_PROVIDER` to `resend` (default) or `gmail`. Resend requires `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL` and optionally `NOTIFICATION_FROM_NAME`. Gmail requires `GMAIL_USER` and `GMAIL_APP_PASSWORD`; create an App Password in your Google account after enabling 2-Step Verification. Use the App Password, not your regular Google password. Gmail sends from the configured Gmail account over SMTP and does not require a custom sending domain. For WhatsApp, set `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and the template names/language in `.env.example`. The approved template body placeholders must follow these positional orders:

- `WHATSAPP_TEMPLATE_NEW_BOOKING`: business, customer, service, date, start time, end time, customer phone, booking reference, status (9 values).
- `WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER`: business, customer, service, date, start time, duration minutes, customer phone, booking reference (8 values).
- `WHATSAPP_TEMPLATE_DAILY_SUMMARY`: business, date, total count, confirmed count, pending count, schedule text, dashboard URL (7 values).
- `WHATSAPP_TEMPLATE_BOOKING_STATUS`: business, customer, service, date, status, booking reference (6 values).

Set a high-entropy `CRON_SECRET`; the Vercel cron endpoint is scheduled every minute and requires it as a bearer token. After configuring environment variables, apply database changes with `npx prisma migrate deploy`. Provider delivery requires valid credentials, sender setup and approved Meta templates.

The staff directory can add and remove existing Bookit accounts as staff. It does not send invitations or support staff-specific schedules. Business page slugs are intentionally read-only so existing links are not silently invalidated.

## How the important parts work
- **Tenant isolation:** `requireTenant()` (`src/lib/auth.ts`) derives the tenant from the signed session and verifies membership on every dashboard request. Actions and private APIs scope database operations to that tenant; a tenant id from a form or URL is never trusted. Owner-only actions use `requireOwner()`. Staff can access bookings, customers and read-only services. Public pages look tenants up by slug and only read public fields.
- **Double booking:** Public and staff-created bookings, and reschedules, recheck `getSlots` inside Serializable transactions. Service buffers are included in availability checks. Availability changes are rejected if they would make existing pending/confirmed bookings fall outside working hours, and blocked periods cannot overlap active appointments. For an additional database-level overlap constraint, add an exclusion constraint in a migration:
  ```sql
  CREATE EXTENSION IF NOT EXISTS btree_gist;
  ALTER TABLE "Booking" ADD CONSTRAINT booking_no_overlap EXCLUDE USING gist ("tenantId" WITH =, tstzrange("startsAt","endsAt") WITH &&) WHERE ("status" IN ('PENDING','CONFIRMED'));
  ```
  (This assumes one resource per business; remove or scope by staff when you add staff calendars.)
- **Time zones:** all times are stored in UTC; each tenant has an IANA `timezone` (default Africa/Nairobi) used for booking inputs, calendars and display. Owners can change the timezone in the business profile.
- **Payments and subscriptions:** payment status is manually tracked on bookings. Tenant plans include trials, manual payment-reference review and booking/team limits. No payment gateway or verified transaction integration exists; do not treat booking statuses marked `PAID` as verified gateway transactions or revenue.
- **Integrations and uploads:** email/WhatsApp booking notifications and tenant password-reset emails use the configured providers described below; there is no shared rate-limit provider or image-storage configuration. The project does not send staff invitations, upload logos/service images, or assign staff schedules.

## If something does not work
- `Module '@prisma/client' has no exported member…` or many "implicitly any" type errors → run `npx prisma generate`.
- Schema errors → `npx prisma validate`, fix the line it names, then migrate again.
- Cannot log in on a deployed site → confirm `AUTH_SECRET` is set in Vercel and redeploy.
- Booking says "time was just taken" repeatedly → check the slot interval and minimum notice in Profile & settings.
- Next 15 / React 19 notes: `params`, `searchParams` and `cookies()` are Promises (already handled); forms use `useActionState` from `react`.

## Remaining work / integration requirements
Email verification, password reset and session revocation · SMS notifications · real payment processing (for example M-Pesa Daraja) and verified transaction records · invitations · staff-specific availability and assignments · logo/service image upload (requires configured object storage) · multiple working intervals per day · public endpoint rate limiting (requires shared infrastructure such as Upstash or an edge/WAF provider) · customer reports/complaints triage · tenant impersonation · admin 2FA · database-backed integration tests.

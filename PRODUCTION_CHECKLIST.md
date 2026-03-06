# Birdie Social Production Checklist

Reference docs:
- `DEPLOYMENT_ARCHITECTURE.md`
- `ENVIRONMENT_MATRIX.md`
- `CI_CD_RUNBOOK.md`
- `OBSERVABILITY_SECURITY_BASELINE.md`
- `RELEASE_OPERATIONS.md`

## Environments

- Create separate Supabase projects: `local`, `staging`, `production`.
- Use unique keys and database URLs for each environment.
- Enforce least-privilege key use:
  - client: anon key only
  - server: service role key only
- Validate host runtime env before promotion:
  - staging: `npm run validate:env:staging`
  - production: `npm run validate:env:production`

## Source Of Truth

- Supabase Auth is the only identity source.
- PostgreSQL is the only source of truth for app entities.
- In-memory storage is development fallback only.
- Premium entitlement must be derived from billing records, not client flags.

## Security

- Restrict CORS to explicit allowlist.
- Require bearer token verification on protected API routes.
- Enforce phone verification before onboarding and core app routes.
- Add rate limits for auth and OTP endpoints.
- Never return password or secret fields in API responses.

## Data & Migrations

- Apply schema changes through Drizzle migrations before release.
- Add unique/foreign key constraints before importing real data.
- Add indexes for profile feed, matches, messages, swipe usage, and entitlements.
- Validate rollback strategy for each migration batch.

## Billing

- Verify and store app-store webhook events idempotently.
- Persist full entitlement event history (active/grace/expired/revoked).
- Use entitlement status for premium feature gating.
- Keep `ENABLE_MOCK_IAP_VERIFY=false` in production.
- Require webhook secrets (`APPLE_WEBHOOK_SECRET`, `GOOGLE_WEBHOOK_SECRET`).
- Never store raw payment card details; store receipts + entitlement metadata only.

## Mobile Runtime

- Use dedicated app runtime host (`app.trybirdiesocial.com`) separate from marketing site.
- Set mobile env `EXPO_PUBLIC_SERVER_URL` to runtime host.
- Configure Expo/EAS project ID and push credentials (APNs + FCM).
- Confirm push tokens are stored and invalid tokens are deactivated on delivery errors.

## Observability

- Add structured logs for auth, OTP, payments, and webhook processing.
- Add error monitoring (server + client).
- Track OTP send/verify success and failure rates.
- Ensure uptime checks for `/api/health` run every 60s from at least 2 regions.
- Confirm alert routing works with a staged test event prior to release.

## Backups & Restore

- Verify automated backups are enabled for production data stores.
- Execute and document monthly restore drill in isolated staging environment.
- Confirm restore RTO/RPO target is met before launch.

## Launch Gates

- All critical flows pass staging regression:
  - auth + phone verification
  - onboarding/profile
  - swipes/matches/messages
  - tee times create/invite/respond
  - premium entitlement gates
- No production route depends on mock data.
- E2E smoke command passes in staging: `npm run e2e:mobile:smoke`.

## Hard Go / No-Go

Go only when all are true:
- `staging-gates` CI workflow is green for the release ref.
- Production env validation passes (`npm run validate:env:production`).
- `ENABLE_MOCK_IAP_VERIFY=false` and webhook secrets are configured.
- Sentry and uptime alerts are active and test-verified.
- Backup restore drill completed in the last 30 days.

No-Go triggers:
- auth/OTP regression in staging smoke;
- entitlement mismatch in premium routes;
- sustained 5xx spike or missing alert coverage;
- any secret leakage incident not yet remediated.

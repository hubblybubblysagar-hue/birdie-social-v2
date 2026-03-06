# Birdie Social Observability and Security Baseline

This baseline is the minimum required before public launch.

## 1) Error monitoring (Sentry)

- Enable Sentry for:
  - Node API runtime (`server/*`)
  - Web client (`client/*`)
  - Optional: mobile shell (`mobile/*`) for native WebView/push failures
- Required settings:
  - separate DSNs per environment (staging/production);
  - release names tied to commit SHA;
  - alert routing to on-call channel/email.
- Release gate:
  - each release must emit a controlled test event in staging and confirm alert delivery.

## 2) Logs, metrics, and uptime checks

- API logs must include:
  - method, path, status, duration;
  - request correlation id;
  - auth/webhook event outcomes without leaking secrets or tokens.
- Uptime monitors:
  - `GET /api/health` from at least 2 regions every 60s.
  - Alert on 2 consecutive failures.
- Recommended dashboard slices:
  - 5xx rate;
  - p95/p99 latency for `/api/auth/*`, `/api/swipe`, `/api/matches/*`, `/api/tee-times*`, billing webhook routes;
  - OTP send/verify success-failure counters.

## 3) Secret management and key rotation

- Secrets must live only in provider secret stores (Render, Supabase, GitHub Actions, EAS).
- No secrets in committed files, screenshots, or chat logs.
- Key usage policy:
  - `SUPABASE_SERVICE_ROLE_KEY`: server only;
  - `SUPABASE_ANON_KEY`: client/mobile allowed;
  - webhook secrets: server-only request verification.
- Rotation cadence:
  - quarterly scheduled rotation;
  - immediate rotation for suspected leakage;
  - post-rotation smoke test required.

## 4) Least privilege controls

- Enforce CORS allowlists using `ALLOWED_ORIGINS` and `ALLOWED_MOBILE_ORIGINS`.
- Keep `ENABLE_MOCK_IAP_VERIFY=false` in staging/production.
- Keep `LOCAL_UI_AUTH_BYPASS=false` in staging/production.
- Keep `E2E_BYPASS_AUTH=false` in production.
- Validate runtime env with:
  - `npm run validate:env:staging`
  - `npm run validate:env:production`

## 5) Backup and restore drills

- Weekly: verify backup completion and retention policy.
- Monthly: execute restore drill into isolated staging project.
- Capture:
  - restore start/end timestamps;
  - RTO and RPO achieved;
  - any schema/data anomalies and remediation steps.

## 6) Incident response baseline

- Severity model:
  - Sev1: auth outage, data loss risk, payment verification outage.
  - Sev2: partial API degradation, elevated 5xx or webhook delays.
- For Sev1:
  - freeze deploys;
  - rollback to last known-good deploy;
  - status update every 30 minutes until mitigated;
  - complete postmortem within 48 hours.


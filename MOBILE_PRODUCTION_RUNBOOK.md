# Birdie Social Mobile Production Runbook

This runbook covers the production setup for a mobile-only launch where the native app loads a hosted WebView app.

## 1) Host Setup (Render + Custom Subdomain)

1. Create a Render account and connect this GitHub repo.
2. Create a new **Web Service** from `render.yaml`.
3. Set sensitive env vars in Render dashboard:
   - `DATABASE_URL`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `APPLE_SHARED_SECRET` (if enabling iOS billing)
4. Deploy and verify health endpoint:
   - `https://<render-service>.onrender.com/api/health`
5. Add custom domain:
   - `app.trybirdiesocial.com` -> Render service
6. In DNS provider for `trybirdiesocial.com`, add the CNAME/A record Render provides.

## 2) Domain Split (Marketing vs App Runtime)

- Keep `trybirdiesocial.com` for marketing landing page.
- Use `app.trybirdiesocial.com` for runtime app host loaded by mobile WebView.

## 3) Required Production Env Values

Backend (`Render`):
- `NODE_ENV=production`
- `STORAGE_BACKEND=database`
- `ALLOWED_ORIGINS=https://app.trybirdiesocial.com,https://trybirdiesocial.com`
- `ALLOWED_MOBILE_ORIGINS=exp://,https://app.trybirdiesocial.com`
- `DATABASE_URL` and Supabase keys

Mobile (EAS env):
- `EXPO_PUBLIC_SERVER_URL=https://app.trybirdiesocial.com`
- `EAS_PROJECT_ID=<your-eas-project-id>`

Staging (recommended):
- Runtime host: `https://app-staging.trybirdiesocial.com`
- EAS preview env: `EXPO_PUBLIC_SERVER_URL=https://app-staging.trybirdiesocial.com`
- Enable `E2E_BYPASS_AUTH=true` only in staging when running `npm run e2e:mobile:smoke`

## 4) Final App IDs (Store Identifiers)

Choose and keep these stable forever:
- iOS bundle id: `com.trybirdiesocial.app`
- Android package: `com.trybirdiesocial.app`

If unavailable, use `com.trybirdiesocial.mobile`.

## 5) EAS Bootstrap

From `mobile/`:

1. `npx expo login`
2. `npx eas login`
3. `npx eas init`
4. Copy generated EAS `projectId` into `mobile/app.json` under `expo.extra.eas.projectId`.
5. Build:
   - `npm run eas:build:preview`
   - `npm run eas:build:prod`

Reference env matrix: `ENVIRONMENT_MATRIX.md`

## 6) Push Delivery Stages

Current status:
- Device push tokens are collected and stored in backend.

Still required:
- Server-side delivery service to send notifications (match/message/tee time).
- APNs + FCM credentials configured through Expo/EAS.

## 7) Payments Security Rules

- Never store card numbers on your backend.
- Mobile stores (Apple/Google) handle payment method data.
- Backend should only store receipts, webhook events, and entitlement state.

## 8) Pre-Launch Test Gates

1. New user signup + phone verification
2. Onboarding/profile creation
3. Swipe -> mutual right swipe -> match creation
4. Match messaging between two real test accounts
5. Tee time create/invite/respond
6. Push token registration after login
7. Premium gating behavior (without requiring payment at phase 1)

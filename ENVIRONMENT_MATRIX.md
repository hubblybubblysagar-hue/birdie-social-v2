# Birdie Social Environment Matrix

This is the canonical environment matrix for local, staging, and production.

## Environment separation policy

- Use **separate Supabase projects** for local, staging, and production.
- Never reuse `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or webhook secrets across environments.
- Client bundle only receives `VITE_*` and `EXPO_PUBLIC_*` values.
- Keep `E2E_BYPASS_AUTH=false` and `LOCAL_UI_AUTH_BYPASS=false` outside local development.

## Local

### API host (local Node/Express)
- `NODE_ENV=development`
- `API_PORT=5000`
- `DATABASE_URL`
- `STORAGE_BACKEND=auto` (or `memory` for UI-only dev)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5000`
- `ALLOWED_MOBILE_ORIGINS=`
- `AUTH_RATE_LIMIT_WINDOW_MS`
- `AUTH_RATE_LIMIT_MAX`
- `GOOGLE_PLAY_PACKAGE_NAME=com.trybirdiesocial.app`
- `APPLE_SHARED_SECRET`
- `APPLE_WEBHOOK_SECRET`
- `GOOGLE_WEBHOOK_SECRET`
- `ENABLE_MOCK_IAP_VERIFY=false`
- `E2E_BYPASS_AUTH=false`
- `E2E_TEST_SECRET=change-me`
- `LOCAL_UI_AUTH_BYPASS=false`

### Web client build (Vite local)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_PROFILE_MEDIA_BUCKET=profile-media`

### Mobile (Expo local)
- `EXPO_PUBLIC_SERVER_URL=http://localhost:5000` (or LAN URL when testing on device)
- `EAS_PROJECT_ID`

## Staging

### API host (Render staging service)
- `NODE_ENV=production`
- `API_PORT` (host supplied)
- `DATABASE_URL` (staging DB)
- `STORAGE_BACKEND=database`
- `SUPABASE_URL` (staging project)
- `SUPABASE_ANON_KEY` (staging project)
- `SUPABASE_SERVICE_ROLE_KEY` (staging project)
- `ALLOWED_ORIGINS=https://app-staging.trybirdiesocial.com`
- `ALLOWED_MOBILE_ORIGINS=exp://,https://app-staging.trybirdiesocial.com`
- `AUTH_RATE_LIMIT_WINDOW_MS`
- `AUTH_RATE_LIMIT_MAX`
- `GOOGLE_PLAY_PACKAGE_NAME=com.trybirdiesocial.app`
- `APPLE_SHARED_SECRET` (staging/test value)
- `APPLE_WEBHOOK_SECRET`
- `GOOGLE_WEBHOOK_SECRET`
- `ENABLE_MOCK_IAP_VERIFY=false`
- `E2E_BYPASS_AUTH=true` (only if running smoke harness)
- `E2E_TEST_SECRET` (required when bypass is enabled)
- `LOCAL_UI_AUTH_BYPASS=false`

### Web host
- Option B (current): no separate web host; Vite bundle served by API host.
- Option A (future split):
  - `VITE_SUPABASE_URL` (staging project)
  - `VITE_SUPABASE_ANON_KEY` (staging project)
  - `VITE_SUPABASE_PROFILE_MEDIA_BUCKET=profile-media`
  - API base URL points at staging API host.

### Mobile EAS preview profile
- `EXPO_PUBLIC_SERVER_URL=https://app-staging.trybirdiesocial.com`
- `EAS_PROJECT_ID`

## Production

### API host (Render production service)
- `NODE_ENV=production`
- `API_PORT` (host supplied)
- `DATABASE_URL` (production DB)
- `STORAGE_BACKEND=database`
- `SUPABASE_URL` (production project)
- `SUPABASE_ANON_KEY` (production project)
- `SUPABASE_SERVICE_ROLE_KEY` (production project)
- `ALLOWED_ORIGINS=https://app.trybirdiesocial.com,https://trybirdiesocial.com`
- `ALLOWED_MOBILE_ORIGINS=exp://,https://app.trybirdiesocial.com`
- `AUTH_RATE_LIMIT_WINDOW_MS`
- `AUTH_RATE_LIMIT_MAX`
- `GOOGLE_PLAY_PACKAGE_NAME=com.trybirdiesocial.app`
- `APPLE_SHARED_SECRET`
- `APPLE_WEBHOOK_SECRET`
- `GOOGLE_WEBHOOK_SECRET`
- `ENABLE_MOCK_IAP_VERIFY=false`
- `E2E_BYPASS_AUTH=false`
- `E2E_TEST_SECRET` (optional, unused)
- `LOCAL_UI_AUTH_BYPASS=false`

### Web host
- Option B (current): no separate web host.
- Option A (future split):
  - `VITE_SUPABASE_URL` (production project)
  - `VITE_SUPABASE_ANON_KEY` (production project)
  - `VITE_SUPABASE_PROFILE_MEDIA_BUCKET=profile-media`
  - API base URL points at production API host.

### Mobile EAS production profile
- `EXPO_PUBLIC_SERVER_URL=https://app.trybirdiesocial.com`
- `EAS_PROJECT_ID`


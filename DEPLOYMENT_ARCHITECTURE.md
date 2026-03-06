# Birdie Social Deployment Architecture

## Decision

Birdie Social uses **Option B (Unified API + Web host on Render + Supabase)** for pre-launch and early beta.

This matches the current production artifact in `render.yaml`, the mobile WebView runtime contract in `mobile/eas.json`, and the operations guidance in `MOBILE_PRODUCTION_RUNBOOK.md` and `PRODUCTION_CHECKLIST.md`.

## Option A (Future): Vercel Web + Separate API Host + Supabase

```mermaid
flowchart LR
  webUser["WebUserBrowser"] -->|"HTTPS"| vercelWeb["VercelStaticWeb"]
  mobileUser["ExpoWebViewApp"] -->|"HTTPS(EXPO_PUBLIC_SERVER_URL)"| apiHost["NodeApiHost(RenderOrEquivalent)"]
  vercelWeb -->|"HTTPS /api"| apiHost
  vercelWeb -->|"SupabaseAnon"| supabase["SupabaseAuthDbStorage"]
  apiHost -->|"SupabaseServiceRole"| supabase
  uptime["UptimeChecks"] -->|"GET /api/health"| apiHost
```

Use this after beta if:
- frontend release frequency requires independent deploy cadence from API;
- web traffic needs edge-heavy optimization/CDN behavior beyond unified host;
- team has capacity for dual-host operational complexity.

## Option B (Current): Unified Render Host + Supabase

```mermaid
flowchart LR
  webUser["WebUserBrowser"] -->|"HTTPS"| runtimeHost["RenderNodeService(App + API)"]
  mobileUser["ExpoWebViewApp"] -->|"HTTPS(EXPO_PUBLIC_SERVER_URL)"| runtimeHost
  runtimeHost -->|"Serve client + /api"| runtimeHost
  runtimeHost -->|"SupabaseServiceRole"| supabase["SupabaseAuthDbStorage"]
  webUser -->|"SupabaseAnon in client"| supabase
  uptime["UptimeChecks"] -->|"GET /api/health"| runtimeHost
```

Why this is current default:
- one deployment unit and one rollback surface;
- lowest pre-launch complexity;
- aligned with existing code paths and runbooks.

## Host and domain contract

- `trybirdiesocial.com`: marketing site.
- `app.trybirdiesocial.com`: app runtime host used by browser users and mobile WebView.
- Mobile `EXPO_PUBLIC_SERVER_URL` must always target runtime host.

## Reliability expectations by stage

- Pre-launch: single instance is acceptable with strict health checks, Sentry, and backups.
- Pre-beta: enforce CI staging gates and scripted smoke tests.
- Post-beta: add stronger SLOs, autoscaling profile, and optional Option A split.


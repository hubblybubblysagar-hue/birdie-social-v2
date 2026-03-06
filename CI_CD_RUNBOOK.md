# Birdie Social CI/CD Runbook

This runbook operationalizes branch strategy, preview/staging gates, production promotion, and rollback.

## Branch strategy

- `feature/*` -> pull request into `develop`.
- `develop` -> staging integration branch.
- `main` -> production release branch.
- No direct pushes to `main`.

## Workflows

- `.github/workflows/ci.yml`
  - Runs on PRs to `develop`/`main` and feature branch pushes.
  - Required checks: `npm run check`, `npm run build`.
- `.github/workflows/staging-gates.yml`
  - Runs on pushes to `develop` and manual dispatch.
  - Required checks: `npm run check`, `npm run build`, `npm run e2e:mobile:smoke` against staging URL.
- `.github/workflows/production-promote.yml`
  - Manual promotion workflow.
  - Re-runs preflight checks, validates staging smoke, triggers Render prod deploy hook, verifies production health endpoint.

## Required GitHub Secrets

- `STAGING_E2E_BASE_URL` (e.g. `https://app-staging.trybirdiesocial.com`)
- `STAGING_E2E_TEST_SECRET`
- `RENDER_PROD_DEPLOY_HOOK_URL`
- `PROD_HEALTHCHECK_URL` (e.g. `https://app.trybirdiesocial.com/api/health`)

## Preview policy

- Option B (current): no full per-PR runtime deploy by default.
- Use staging integration environment as primary preview surface.
- For high-risk infrastructure changes, create temporary isolated staging service manually.

## Promotion flow

1. Merge feature PRs into `develop`.
2. Ensure `Staging Gates` workflow passes.
3. Open PR `develop` -> `main` and review release notes/risk list.
4. Run `Production Promote` workflow from approved ref.
5. Verify production `/api/health`, Sentry error rate, and critical user journey smoke checks.

## Rollback flow

1. Trigger rollback to previous healthy Render deploy.
2. Verify `/api/health` and critical flows.
3. If rollback blocked by incompatible schema change, apply documented hotfix migration from `RELEASE_OPERATIONS.md`.
4. Post-incident: add action items and update release checklist.


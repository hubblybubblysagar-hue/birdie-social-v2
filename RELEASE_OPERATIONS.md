# Birdie Social Release Operations

This document defines migration workflow, deploy ordering, no-downtime rules, and rollback procedure.

## 1) Migration workflow

1. Create migration from schema updates:
   - `npm run db:generate`
2. Validate migration in local/staging:
   - `npm run db:migrate`
3. Confirm application compatibility with migrated schema in staging:
   - `npm run check`
   - `npm run build`
   - `npm run e2e:mobile:smoke`
4. Apply migration in production change window.

## 2) Safe deployment ordering

Always deploy in this order:

1. **Expand schema** (additive, backward-compatible migration only).
2. **Deploy API/Web runtime** (Render deploy from release ref).
3. **Deploy mobile env/profile changes** (EAS profile updates if needed).
4. **Post-deploy validation**:
   - `/api/health`
   - core flow smoke checks
   - Sentry/error-rate watch window.

## 3) No-downtime expand/contract standard

- Expand release:
  - add new columns/tables/indexes;
  - keep old fields and old read paths active.
- Compatibility release:
  - API writes both old and new formats when needed.
- Contract release:
  - remove old fields only after at least one stable release cycle.

Never combine destructive schema changes with same-release runtime assumptions.

## 4) Production promotion checklist

Before running `.github/workflows/production-promote.yml`:

- `develop` branch staging gates are green.
- `npm run validate:env:production` passes in host env.
- `ENABLE_MOCK_IAP_VERIFY=false`.
- `STORAGE_BACKEND=database`.
- webhook secrets are configured.
- backup/restore drill completed in the last 30 days.

## 5) Rollback strategy

### App rollback
- Roll back Render service to previous healthy deploy.
- Re-check:
  - `/api/health`
  - auth + OTP
  - swipe/match/message
  - tee-time invitation flow.

### Migration rollback
- Prefer forward-fix over destructive rollback.
- If rollback required:
  - apply pre-reviewed compensating migration;
  - restore from backup only when data integrity is at risk.

### Incident logging
- Record timeline, affected services, blast radius, and recovery actions.
- Add permanent runbook update from incident learnings.


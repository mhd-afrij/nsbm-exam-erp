# Deployment Guide

This guide describes configuring `.github/workflows/deployment.yml` without hardcoding any hosting provider or credentials.

## 1. GitHub Environments

In **Repository Settings → Environments**, create:
- `staging`
- `production` (enable **Required reviewers** for manual approval before production deploys)

## 2. Required Environment Secrets

For `staging`:
- `STAGING_DATABASE_URL`
- `STAGING_HEALTHCHECK_URL`

For `production`:
- `PROD_DATABASE_URL`
- `PROD_HEALTHCHECK_URL`

Never commit real `.env` files, database passwords, JWT secrets, or `SETTINGS_ENCRYPTION_KEY` values.

## 3. Non-Destructive Database Migrations

Always apply schema changes with:
```bash
npx prisma migrate deploy --schema=database/prisma/schema.prisma
```
Never run `prisma migrate reset`, `prisma db push --force-reset`, or `--accept-data-loss` in staging or production.

## 4. Triggering a Deployment

1. Confirm all CI checks pass on `main`.
2. Go to **Actions → Deployment → Run workflow**.
3. Select `staging` or `production`.
4. Type `DEPLOY` in `confirm_deploy`.
5. For `production`, approve the pending environment gate.

## 5. Rollback Strategy

- Application rollback: re-run the deployment workflow from the previous known-good release commit SHA (or restore the previous container image tag).
- Database rollback: take a PostgreSQL snapshot before migrations and use forward-compatible SQL patches rather than destructive rollbacks.

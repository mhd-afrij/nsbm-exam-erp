# CI/CD Baseline Audit

Audit date: 2027-01-01
Repository: `nsbm-exam-erp` (npm workspaces monorepo: `frontend`, `backend`, `shared`)

## 1. Existing Stack Confirmed

- **Frontend (`@nsbm/frontend`)**: React `18.3.0`, TypeScript `5.5.0`, Vite `5.4.0`, Tailwind CSS `3.4.4`, Radix UI, TanStack Table `8.20.0`, Recharts `3.11.3`, ECharts `6.1.0`, Framer Motion `15.1.0`.
- **Backend (`@nsbm/backend`)**: Node.js (`>=22`), NestJS `10.0.0`, TypeScript `5.5.0`, Prisma `5.0.0`, Argon2, Helmet, Zod, `otplib`.
- **Shared (`@nsbm/shared`)**: TypeScript compiled to `shared/dist/` (`npm run build --workspace=@nsbm/shared`).
- **Database**: PostgreSQL 16 (Docker Compose) / PostgreSQL 17 (local Windows dev service), 61 Prisma models in `database/prisma/schema.prisma`, migrations in `database/prisma/migrations/`.
- **Infrastructure**: Redis 7, MinIO, Mailpit, Nginx (`docker-compose.yml`, `infrastructure/docker/Dockerfile.backend`, `infrastructure/docker/Dockerfile.frontend`).
- **Note on BullMQ / Socket.IO**: Not yet installed in `backend/package.json` dependencies. Integration tests verify Redis/DB/API boundaries cleanly without inventing fake endpoints or unrequested dependencies.

## 2. Measured Baseline Checks

| Check | Command | Baseline Status |
| --- | --- | --- |
| Frontend typecheck | `npm run typecheck --workspace=@nsbm/frontend` | PASS |
| Frontend lint | `npm run lint --workspace=@nsbm/frontend` | PASS (0 errors, 0 warnings) |
| Frontend build | `npm run build --workspace=@nsbm/frontend` | PASS (`3359` modules) |
| Backend lint | `npm run lint --workspace=@nsbm/backend` | PASS (0 errors, 0 warnings) |
| Backend typecheck | `npm run typecheck --workspace=@nsbm/backend` | PASS |
| Prisma schema validation | `npx prisma validate --schema=database/prisma/schema.prisma` | PASS |
| Backend Jest unit tests | `npm test --workspace=@nsbm/backend` | PASS (`10/10` suites, `104/104` tests) |
| Frontend unit tests (Vitest) | *Not configured* | MISSING |
| E2E tests (Playwright) | *Not configured* | MISSING |
| Dependency audit | `npm audit --json` | **33 vulnerabilities** (`1` critical, `11` high, `18` moderate, `3` low) |
| Docker CLI on local host | `docker --version` | Not installed on Windows dev machine (validated via GitHub Actions `docker-build.yml`) |

## 3. Existing Test Inventory (Backend)

- `backend/test/analytics-dashboard.spec.ts`
- `backend/test/faculty-theme-rbac.spec.ts`
- `backend/test/phase1-modules.spec.ts`
- `backend/test/phase2-modules.spec.ts`
- `backend/test/phase3-conduct.spec.ts`
- `backend/test/phase3-papers.spec.ts`
- `backend/test/phase4-grading.spec.ts`
- `backend/test/phase5-modules.spec.ts`
- `backend/test/phase6-modules.spec.ts`
- `backend/test/settings-enterprise.spec.ts`

## 4. Gaps Identified

1. **Single monolithic CI workflow**: Only `.github/workflows/ci.yml` exists — no dedicated `frontend-ci`, `backend-ci`, `integration-tests`, `e2e-tests`, `security-audit`, `docker-build`, or `deployment` workflows.
2. **No frontend unit test runner**: `@nsbm/frontend` has no Vitest configuration or `.test.ts` / `.test.tsx` tests.
3. **No Playwright E2E suite**: Critical user flows (login, dashboard, faculty switching, settings, students) lack browser automation.
4. **No dedicated database/API integration suite**: Needs isolated PostgreSQL + Redis service container testing in CI.
5. **No coverage reporting or JUnit/HTML artifacts**: Jest and Vitest coverage thresholds and artifact uploads are not configured.
6. **33 npm audit advisories**: Tracked via `security-audit.yml` without applying risky breaking automatic upgrades.
7. **Deployment pipeline missing**: Needs a gated staging/production workflow using GitHub Environments with non-destructive `prisma migrate deploy`.

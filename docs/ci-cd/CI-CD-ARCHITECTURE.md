# CI/CD Architecture

## Workflows (`.github/workflows/`)

| Workflow | Purpose | Trigger | Key Steps |
| --- | --- | --- | --- |
| `frontend-ci.yml` | Frontend quality gate | Push/PR on `frontend/**`, `shared/**` | `npm ci`, build `@nsbm/shared`, ESLint, `tsc --noEmit`, Vitest + coverage, Vite build, upload artifact |
| `backend-ci.yml` | Backend quality gate | Push/PR on `backend/**`, `shared/**`, `database/**` | `npm ci`, Prisma generate & validate, build `@nsbm/shared`, ESLint, `tsc --noEmit`, Jest + coverage, Nest build, upload artifact |
| `integration-tests.yml` | Isolated DB & Redis tests | Push/PR on `main`, `develop` | PostgreSQL 16 + Redis 7 service containers, `prisma migrate deploy`, seed, Redis `PING`, Jest integration suite |
| `e2e-tests.yml` | Browser E2E flows | Push/PR on `main`, `develop` | Isolated Postgres + Redis, migrate + seed, Playwright Chromium, HTML report + failure traces |
| `security-audit.yml` | Dependency & secret scan | Push/PR + weekly cron | `npm audit --json`, fail on critical prod advisories, regex secret scan, upload JSON report |
| `docker-build.yml` | Container validation | Push/PR on Docker/app paths | `docker compose --profile app config --quiet`, multi-stage Buildx builds for backend & frontend |
| `deployment.yml` | Gated deploy | Manual `workflow_dispatch` | Requires `confirm_deploy=DEPLOY`, builds artifacts, gates on GitHub Environments (`staging`, `production`) |

## Security & Hygiene Controls

- **Least-privilege permissions**: Every workflow sets `permissions: contents: read`.
- **Concurrency control**: Feature branch pushes cancel stale runs automatically.
- **No `continue-on-error` masking failures**: Real test/build errors fail the check.
- **Zero production secrets in CI**: Integration and E2E workflows use isolated, ephemeral service containers with test-only credentials.

## Recommended Branch Protection (`main`)

Require all of the following status checks before merging pull requests:
- `Lint, Typecheck, Test & Build` (`frontend-ci.yml`)
- `Lint, Typecheck, Prisma, Jest & Build` (`backend-ci.yml`)
- `PostgreSQL & Redis Integration Suite` (`integration-tests.yml`)
- `Playwright E2E Suite` (`e2e-tests.yml`)
- `Dependency Audit & Secret Scan` (`security-audit.yml`)
- `Build backend Image` & `Build frontend Image` (`docker-build.yml`)

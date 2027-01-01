# Test Strategy

## Pyramid

1. **Unit Tests (Fast, Isolated)**
   - **Backend (Jest)**: 10 existing suites (104 tests) covering auth, RBAC, faculty isolation, students, lecturers, courses, halls, schedule, registration, question papers, conduct, grading, results, appeals, analytics, audit, and enterprise settings.
   - **Frontend (Vitest)**: Pure utility, theme contrast, and settings metadata tests (`faculty-theme.test.ts`, `utils.test.ts`, `settings-defaults.test.ts`).
2. **Integration Tests (Real PostgreSQL + Redis)**
   - `backend/test/integration/database-redis.integration.spec.ts` validates Prisma connectivity, seeded records, transaction rollback atomicity, and Redis `PING`/`PONG` against isolated test instances.
3. **E2E Tests (Playwright Chromium)**
   - `tests/e2e/auth/login.spec.ts`
   - `tests/e2e/dashboard/dashboard.spec.ts`
   - `tests/e2e/faculty/faculty-switching.spec.ts`
   - `tests/e2e/students/students.spec.ts`

## Coverage Targets

- Backend business logic target: **80%** overall, **90%** critical modules (grading, auth, RBAC).
- Frontend utilities & components target: **70%**.
- Measured baselines are generated via:
  - `npm run test:coverage --workspace=@nsbm/backend` (`backend/coverage/`)
  - `npm run test:coverage --workspace=@nsbm/frontend` (`frontend/coverage/`)

## Data Isolation Rules

- Never run automated tests against production databases or credentials.
- Wrap mutating integration tests in rolled-back transactions or clean up explicitly.
- Preserve immutable academic records and grade-lock triggers.

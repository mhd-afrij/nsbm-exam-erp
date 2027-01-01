# NSBM Examination & Grading ERP — Architecture

This document describes the repository layout, frontend and backend architecture, database design, shared contracts, infrastructure, and development/CI commands for **NSBM Exam ERP** (`nsbm-exam-erp`).

---

## 1. Monorepo Folder Structure & Responsibilities

The repository is an **npm workspaces** monorepo (`workspaces: ["frontend", "backend", "shared"]`, Node.js `>=22`, TypeScript `^5.5.0`):

```text
nsbm-exam-erp/
├── .github/
│   └── workflows/ci.yml          # GitHub Actions CI (typecheck, lint, test, build)
├── backend/                      # @nsbm/backend — NestJS 10 REST API (/api/v1)
│   ├── src/
│   │   ├── common/               # Global filter, guard, interceptor, decorators, HTTP types
│   │   ├── config/               # Environment & app configuration
│   │   ├── modules/              # 19 domain & platform NestJS modules
│   │   ├── prisma/               # PrismaModule & PrismaService
│   │   ├── app.module.ts         # Root NestJS module
│   │   └── main.ts               # Bootstrap, CORS, cookies, global prefix & pipes/guards
│   └── test/                     # Jest integration/unit specs (phase1–phase4)
├── database/
│   └── prisma/
│       ├── migrations/
│       │   └── 0001_init/        # Initial PostgreSQL 16 DDL, GiST constraints & triggers
│       ├── schema.prisma         # Prisma data model (61 models)
│       └── seed.ts               # Roles, permissions, role-permission matrix & initial data
├── docs/                         # Product, technical, UI/UX, schema & planning docs
├── frontend/                     # @nsbm/frontend — Vite + React 18 + Tailwind SPA
│   └── src/
│       ├── app/                  # App.tsx, router.tsx, RoleGuard.tsx
│       ├── components/           # Shared UI primitives (ui/) and data-table/
│       ├── features/             # 12 domain feature modules
│       ├── layouts/              # Role-specific shells, Sidebar, TopBar, PageHeader
│       └── lib/                  # api-client.ts, auth-context.tsx, utils.ts
├── infrastructure/
│   ├── deploy/                   # Deployment notes
│   ├── docker/                   # Dockerfile.backend & Dockerfile.frontend
│   ├── nginx/nginx.conf          # Reverse proxy (/api -> backend:3001, / -> frontend:80)
│   ├── postgres/init.sql         # Enables btree_gist extension on DB init
│   └── redis/redis.conf          # Redis 7 AOF + LRU memory configuration
├── scripts/                      # Helper/maintenance scripts
├── shared/                       # @nsbm/shared — Roles, permissions & Zod contracts
│   └── src/
│       ├── constants/            # roles.ts, permissions.ts
│       ├── schemas/              # common.ts (Zod primitives & DTO schemas)
│       └── index.ts
├── storage/                      # Local dev object storage fallback (papers, appeals, transcripts, admission-cards)
├── tests/
│   └── e2e/                      # End-to-end specs (registration, grading, publication, appeal)
├── .env.example                  # Environment variable template
├── docker-compose.yml            # Local & containerized stack orchestration
└── package.json                  # Workspace scripts & shared devDependencies
```

---

## 2. Frontend Architecture

**Stack:** Vite 5, React 18, TypeScript, React Router DOM v6 (`createBrowserRouter`), Tailwind CSS 3.4, Radix UI primitives, TanStack Table v8, React Hook Form + Zod (`@hookform/resolvers`).

### Core Application Shell (`frontend/src/app/`)
- **`App.tsx`**: Wraps the application in `ToastProvider`, `AuthProvider`, and `RouterProvider`.
- **`router.tsx`**: Defines public routes (`/login`), root redirect (`HomeRedirect` -> `/dashboard` or `/login`), and authenticated routes nested under a top-level `<RoleGuard />`.
- **`RoleGuard.tsx`**: Checks `useAuth()` loading/authenticated state, optional `roles`, and `permissions` (`hasAnyPermission`). Redirects unauthenticated users to `/login` and renders an "Access restricted" view when permissions are insufficient.

### Layouts & Navigation (`frontend/src/layouts/`)
- **`AppShell.tsx`**, **`Sidebar.tsx`**, **`TopBar.tsx`**, **`PageHeader.tsx`**: Shared structural chrome using the Tailwind design tokens in `frontend/tailwind.config.ts` (brand colors `#1B5FA8` / `#7CC242`, surface `#F4F7FB`, semantic status tokens for `approved`, `review`, `rejected`, `submitted`, `verified`).
- **Role-grouped layouts**:
  - `AdminLayout`: `/dashboard`, `/university`, `/courses`, `/users`, `/audit`, `/settings`
  - `StudentLayout`: `/students`
  - `LecturerLayout`: `/lecturers`
  - `ExamLayout`: `/halls`, `/schedule`, `/registration`, `/papers`, `/conduct`, `/grading`, `/verification`

### Feature Modules (`frontend/src/features/`)
Each domain lives in its own feature folder (`academic`, `audit`, `auth`, `conduct`, `dashboard`, `examinations`, `grading`, `papers`, `settings`, `students`, `users`, `verification`).

### Shared Client Utilities (`frontend/src/lib/`)
- **`auth-context.tsx`**: Manages the current authenticated user, roles, permissions, and helper checks (`hasRole`, `hasAnyPermission`).
- **`api-client.ts`**: Typed HTTP client communicating with `/api/v1` (proxied in Vite dev server from `/api` to `http://localhost:3001`, or via Nginx in production) with cookie credentials and CSRF header handling.
- **`vite.config.ts`**: Resolves `@` to `./src` and `@nsbm/shared` to `../shared/src/index.ts`.

---

## 3. Backend Architecture

**Stack:** NestJS 10, Express platform, Prisma Client 5, Argon2, `otplib` (TOTP MFA), `cookie-parser`, Zod.

### Bootstrap & Request Pipeline (`backend/src/main.ts`)
- Global API prefix: `api/v1`
- Cookie parsing enabled (`cookie-parser`) and CORS configured with `credentials: true` (`WEB_URL` / `APP_URL`, defaulting to `http://localhost:3000`).
- **Global Filter**: `HttpExceptionFilter`
- **Global Guard**: `PermissionsGuard`
- **Global Interceptor**: `AuditInterceptor`

### Cross-Cutting Infrastructure (`backend/src/common/`)
- **`HttpExceptionFilter`** (`common/filters/http-exception.filter.ts`): Normalizes all thrown errors into a consistent JSON envelope `{ error: { code, message, fields? } }`. Handles:
  - `ZodError` -> `400 VALIDATION_ERROR` with field-level error arrays
  - `HttpException` -> mapped status code & message
  - `Prisma.PrismaClientKnownRequestError` -> `P2002` (`409 UNIQUE_VIOLATION`), `P2025` (`404 NOT_FOUND`), `P2003` (`400 FOREIGN_KEY_VIOLATION`)
- **`PermissionsGuard`** (`common/guards/permissions.guard.ts`):
  1. Allows routes decorated with `@Public()`.
  2. Reads `nsbm_session` cookie and validates the session via `AuthService.validateSession()`, attaching `request.user` (`AuthenticatedUser`).
  3. On mutating HTTP methods (`POST`, `PATCH`, `PUT`, `DELETE`), verifies `x-csrf-token` against `AuthService.generateCsrfToken(sessionToken)` when provided.
  4. Grants full access to `SUPER_ADMIN`.
  5. Enforces `@RequirePermission(code)` metadata against `request.user.permissions`.
- **`AuditInterceptor`** (`common/interceptors/audit.interceptor.ts`): Intercepts successful mutating HTTP requests (`POST`, `PATCH`, `PUT`, `DELETE`) and writes an `AuditLog` record (`actorId`, `action`, `entityType`, `entityId`, sanitized `after` payload with sensitive keys such as `password`, `passwordHash`, `mfaSecret`, `token`, `sessionToken`, `csrfToken`, `mfaCode` redacted, and normalized `ipAddress`).

### Auth & MFA (`backend/src/modules/auth/`)
- Passwords hashed/verified with **Argon2**.
- Sessions stored in PostgreSQL (`sessions` table) using SHA-256 `token_hash`; issued as `HttpOnly`, `SameSite=Strict` cookies (`nsbm_session`), paired with an HMAC-SHA256 CSRF token (`nsbm_csrf` cookie + `x-csrf-token` header).
- **TOTP MFA** via `otplib` (`authenticator`), required for `MFA_REQUIRED_ROLES` (`SUPER_ADMIN`, `HEAD_OF_EXAMINATIONS`) or users with `mfa_required = true`.

### Domain Modules (`backend/src/modules/`)
Registered in `AppModule` (alongside `ConfigModule.forRoot({ isGlobal: true })` and `PrismaModule`):
- **Identity & Admin**: `auth`, `users`, `audit`, `settings`
- **Academic**: `university`, `students`, `lecturers`, `courses`
- **Examinations**: `halls`, `schedule`, `registration`, `papers`, `conduct`
- **Grading & Outcomes**: `grading`, `results`, `appeals`, `documents`, `reports`, `notifications`

---

## 4. Database Architecture

**Engine:** PostgreSQL 16 (`postgres:16-alpine`), managed with **Prisma** (`database/prisma/schema.prisma`) and raw SQL migrations (`database/prisma/migrations/0001_init/migration.sql`).

### Extensions & Schema Scope
- Extensions enabled: `pgcrypto` (`gen_random_uuid()`) and `btree_gist` (for range exclusion constraints).
- **61 Prisma models** spanning:
  - Auth & RBAC: `User`, `Session`, `PasswordResetToken`, `Role`, `Permission`, `RolePermission`, `UserRole`
  - Academic structure & people: `Faculty`, `Department`, `Programme`, `AcademicYear`, `Semester`, `Student`, `Lecturer`, `Course`, `CoursePrerequisite`, `CourseOffering`, `StudentEnrollment`, `AttendanceRecord`
  - Examinations & conduct: `ExamSession`, `ExamSchedule`, `Hall`, `HallAllocation`, `ExamRegistration`, `EligibilityRecord`, `AdmissionCard`, `SeatingAllocation`, `InvigilatorAssignment`, `ExamAttendance`, `ExamIncident`
  - Question papers: `QuestionPaper`, `QuestionPaperVersion`, `PaperReview`, `PaperApproval`, `PrintAuthorisation`
  - Grading, results & appeals: `GradeScale`, `GradeScaleEntry`, `Mark`, `GradeSheet`, `GradeSheetRow`, `GradeVerification`, `GradeApproval`, `GradeCorrection`, `Result`, `GpaCalculation`, `ClassRankSnapshot`, `ResultPublication`, `PublicationChecklistItem`, `ResultAppeal`, `AppealAttachment`, `AppealAssignment`, `AppealInfoRequest`, `AppealDecision`
  - Documents, notifications & system: `TranscriptRequest`, `Transcript`, `Certificate`, `PastPaper`, `Notification`, `NotificationQueue`, `AuditLog`, `SystemSetting`

### Exclusion Constraints (`EXCLUDE USING gist`)
1. `academic_years_no_overlap`: Prevents overlapping active academic year date ranges (`daterange("start_date", "end_date", '[]') WITH && WHERE ("deleted_at" IS NULL)`).
2. `hall_allocations_no_overlap`: Prevents double-booking a hall across overlapping exam time windows (`"hall_id" WITH =, tstzrange("starts_at", "ends_at", '[)') WITH && WHERE ("deleted_at" IS NULL)`).
3. `grade_scales_no_overlap`: Prevents overlapping effective date ranges for grade scales sharing the same `name`.

### Partial Unique Indexes
Active-record uniqueness is enforced while supporting soft deletes (`deleted_at IS NULL`) and cancellations:
- `users_email_active_uq` (`lower(email) WHERE deleted_at IS NULL`)
- `faculties_code_active_uq`, `departments_code_active_uq`, `programmes_code_active_uq`, `courses_code_active_uq`
- `students_registration_no_active_uq`, `lecturers_staff_no_active_uq`
- `exam_registrations_active_uq` (`WHERE status <> 'cancelled' AND deleted_at IS NULL`)
- `admission_cards_active_uq` (`WHERE revoked_at IS NULL AND deleted_at IS NULL`)

### PL/pgSQL Triggers
1. `trg_hall_allocations_capacity` (`check_hall_allocation_capacity()`): Ensures `hall_allocations.allocated_capacity` does not exceed `halls.capacity` and the hall is not soft-deleted.
2. `trg_seating_allocations_capacity` (`check_seating_allocation_capacity()`): Ensures seating assignments for a `(exam_schedule_id, hall_id)` do not exceed the hall's `allocated_capacity`.
3. `trg_grade_sheet_rows_immutable` (`prevent_locked_grade_sheet_row_mutation()`): Blocks `INSERT`, `UPDATE`, or `DELETE` on `grade_sheet_rows` once the parent `grade_sheets.status` is `'approved'` or `'locked'`.

### Seed (`database/prisma/seed.ts`)
Seeds the 13 roles, 26+ permission codes, `ROLE_PERMISSION_MATRIX` (with `full`, `scoped`, `assigned`, `own` access scopes), and initial baseline data.

---

## 5. Shared Contracts, Infrastructure & Commands

### Shared Contracts (`@nsbm/shared`)
Exported from `shared/src/index.ts` and consumed by both `@nsbm/frontend` and `@nsbm/backend`:
- **`constants/roles.ts`**: `ROLES` (13 roles), `MFA_REQUIRED_ROLES` (`SUPER_ADMIN`, `HEAD_OF_EXAMINATIONS`), `SCOPE_TYPES` (`university`, `faculty`, `department`, `programme`).
- **`constants/permissions.ts`**: `PERMISSIONS` map and `ALL_PERMISSIONS` array.
- **`schemas/common.ts`**: Shared Zod schemas (`uuid`, `isoDate`, `paginationSchema`, `loginSchema`, `mfaVerifySchema`, `passwordSchema`, `roleAssignmentSchema`, `createUserSchema`, `updateUserSchema`, and academic structure CRUD schemas).

### Infrastructure (`docker-compose.yml` & `infrastructure/`)
- **Core services (always on in Compose)**:
  - `postgres` (`postgres:16-alpine`, port `5432`, mounts `infrastructure/postgres/init.sql`)
  - `redis` (`redis:7-alpine`, port `6379`, mounts `infrastructure/redis/redis.conf`)
  - `minio` (`minio/minio`, S3 API `9000`, console `9001`, bucket `nsbm-erp-private`)
  - `mailpit` (`axllent/mailpit`, SMTP `1025`, web UI `8025`)
- **App profile (`--profile app`)**:
  - `backend` (built from `infrastructure/docker/Dockerfile.backend`, port `3001`, mounts `./storage:/app/storage`)
  - `frontend` (built from `infrastructure/docker/Dockerfile.frontend`, served via Nginx)
  - `nginx` (`nginx:1.27-alpine`, port `80`, `infrastructure/nginx/nginx.conf` routing `/api` -> `backend:3001`, `/` -> `frontend:80`, and `/healthz`)

### CI Pipeline (`.github/workflows/ci.yml`)
Runs on pushes and PRs to `main` and `develop` on `ubuntu-latest` with Node.js 22:
`npm ci` -> `npx prisma generate --schema=database/prisma/schema.prisma` -> `npm run typecheck` -> `npm run lint` -> `npm run test` -> `npm run build`.

### Dev, Test, Build & Database Commands

```bash
# Install dependencies (from repo root)
npm ci

# Generate Prisma client
npx prisma generate --schema=database/prisma/schema.prisma

# Start local backing services (Postgres, Redis, MinIO, Mailpit)
docker compose up -d

# Start full containerized stack including Nginx, frontend & backend
docker compose --profile app up -d --build

# Database migrations & seed
npm run db:migrate          # prisma migrate deploy --schema=database/prisma/schema.prisma
npm run db:seed             # runs backend seed script (database/prisma/seed.ts)

# Development servers
npm run dev                 # all workspaces
npm run dev:api             # NestJS watch mode (@nsbm/backend, port 3001)
npm run dev:web             # Vite dev server (@nsbm/frontend, port 5173)

# Verification & build
npm run typecheck           # tsc --noEmit across workspaces
npm run lint                # ESLint across workspaces
npm run test                # Jest in @nsbm/backend (jest --config test/jest.config.js)
npm run build               # Build all workspaces
```

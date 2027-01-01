# NSBM Examination and Grading ERP architecture

This document covers the repository layout, frontend and backend modules, database schema, shared contracts, infrastructure, and build commands for `nsbm-exam-erp`.

## Monorepo folder structure and responsibilities

The repository uses npm workspaces (`frontend`, `backend`, `shared`) on Node.js 22+ and TypeScript 5.5+.

```text
nsbm-exam-erp/
├── .github/
│   └── workflows/ci.yml          # CI checks: typecheck, lint, test, build
├── backend/                      # @nsbm/backend: NestJS 10 REST API (/api/v1)
│   ├── src/
│   │   ├── common/               # Exception filter, permissions guard, audit interceptor, decorators
│   │   ├── config/               # Environment and app configuration
│   │   ├── modules/              # 16 domain and platform NestJS modules
│   │   ├── prisma/               # PrismaModule and PrismaService
│   │   ├── app.module.ts         # Root NestJS module
│   │   └── main.ts               # Express bootstrap, CORS, cookies, global pipes and guards
│   └── test/                     # Jest specs (phase1 through phase6, analytics-dashboard)
├── database/
│   └── prisma/
│       ├── migrations/
│       │   └── 0001_init/        # Initial PostgreSQL DDL, GiST constraints, and triggers
│       ├── schema.prisma         # Prisma schema (61 models)
│       └── seed.ts               # 13 roles, permissions, role matrix, and seed records
├── docs/                         # Product, technical, UI/UX, schema, and planning docs
├── frontend/                     # @nsbm/frontend: Vite 5 + React 18 + Tailwind SPA
│   └── src/
│       ├── app/                  # App.tsx, router.tsx, RoleGuard.tsx
│       ├── components/           # Shared UI primitives and TanStack DataTable
│       ├── features/             # 18 domain feature directories
│       ├── layouts/              # Role layouts, grouped Sidebar, TopBar, AppShell
│       └── lib/                  # api-client.ts, auth-context.tsx, utils.ts
├── infrastructure/
│   ├── deploy/                   # Deployment notes
│   ├── docker/                   # Dockerfile.backend and Dockerfile.frontend
│   ├── nginx/nginx.conf          # Reverse proxy (/api to backend:3001, / to frontend:80)
│   ├── postgres/init.sql         # Enables btree_gist on database initialization
│   └── redis/redis.conf          # Redis 7 AOF and LRU memory config
├── scripts/                      # Maintenance scripts
├── shared/                       # @nsbm/shared: roles, permissions, and Zod schemas
│   └── src/
│       ├── constants/            # roles.ts, permissions.ts
│       ├── schemas/              # common.ts
│       └── index.ts
├── storage/                      # Local storage directories (papers, appeals, transcripts, admission-cards)
├── tests/
│   └── e2e/                      # Playwright specs (registration, grading, publication, appeal)
├── .env.example                  # Environment variable template
├── docker-compose.yml            # Service orchestration
└── package.json                  # Workspace scripts
```

## Frontend architecture

The frontend runs on Vite 5, React 18, TypeScript, React Router DOM v6 (`createBrowserRouter`), Tailwind CSS 3.4, Radix UI, TanStack Table v8, Recharts, Apache ECharts, Framer Motion, and React Hook Form with Zod (`@hookform/resolvers`).

### Application shell (`frontend/src/app/`)

- `App.tsx`: Wraps the app in `ToastProvider`, `AuthProvider`, and `RouterProvider`.
- `router.tsx`: Defines `/login`, `HomeRedirect` (`/dashboard` or `/login`), and authenticated routes nested under `RoleGuard`.
- `RoleGuard.tsx`: Checks `useAuth()` loading state, roles, and `hasAnyPermission`. Unauthenticated users redirect to `/login`; unauthorized users see an access restricted screen.

### Layouts and navigation (`frontend/src/layouts/`)

- `AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, and `PageHeader.tsx` use the Light Executive palette in `frontend/tailwind.config.ts` (`#F5F7FA` background, `#FFFFFF` cards and sidebar, `#163B65` navy, `#2563EB` blue, `#172B4D` primary text, `#718096` secondary text, `#E7ECF2` borders).
- `Sidebar.tsx` groups navigation into Overview, Academic and People, Examinations, Grading and Results, and Insights and Admin, with Radix tooltips in collapsed mode and a mobile drawer.
- `TopBar.tsx` renders breadcrumbs, global student search, the notification popover, and the user account menu.
- Role layout wrappers: `AdminLayout`, `StudentLayout`, `LecturerLayout`, and `ExamLayout`.

### Feature modules (`frontend/src/features/`)

Feature directories organize pages, components, hooks, services, and types for `academic`, `analytics`, `appeals`, `audit`, `auth`, `conduct`, `dashboard`, `examinations`, `grading`, `notifications`, `papers`, `reports`, `results`, `settings`, `students`, `transcripts`, `users`, and `verification`.

### Shared client utilities (`frontend/src/lib/`)

- `auth-context.tsx`: Stores the current user, roles, and permissions, and exposes `hasRole` and `hasAnyPermission`.
- `api-client.ts`: Wraps `fetch` for `/api/v1` with cookie credentials and the `x-csrf-token` header on mutating requests.
- `vite.config.ts`: Maps `@` to `./src`, `@nsbm/shared` to `../shared/src/index.ts`, and proxies `/api` to `http://localhost:3001`.

## Backend architecture

The backend runs on NestJS 10, Express, Prisma Client 5, Argon2, `otplib` for TOTP MFA, `cookie-parser`, and Zod.

### Request pipeline (`backend/src/main.ts`)

- Global prefix: `api/v1`.
- CORS enabled with `credentials: true` for `http://localhost:5173`, `http://localhost:3000`, and `WEB_URL` or `APP_URL`.
- Global `HttpExceptionFilter` normalizes `ZodError` (`400 VALIDATION_ERROR`), `HttpException`, and Prisma errors (`P2002`, `P2025`, `P2003`) into `{ error: { code, message, fields? } }`.
- Global `PermissionsGuard` skips `@Public()` routes, validates the `nsbm_session` cookie via `AuthService.validateSession()`, checks `x-csrf-token` on mutating requests, grants `SUPER_ADMIN` access, and enforces `@RequirePermission(code)`.
- Global `AuditInterceptor` records `POST`, `PATCH`, `PUT`, and `DELETE` requests to `audit_logs` with `password`, `passwordHash`, `mfaSecret`, `token`, `sessionToken`, `csrfToken`, and `mfaCode` redacted.

### Auth and MFA (`backend/src/modules/auth/`)

- Passwords hash and verify with Argon2. Five failed logins lock the account for 15 minutes.
- Sessions store a SHA-256 `token_hash` in PostgreSQL (`sessions`), issued via an `HttpOnly`, `SameSite=Strict` `nsbm_session` cookie paired with `nsbm_csrf` and `x-csrf-token`.
- TOTP MFA via `otplib` applies when `ENFORCE_MFA=true` for `SUPER_ADMIN`, `HEAD_OF_EXAMINATIONS`, or accounts with `mfa_required = true`.

### Domain modules (`backend/src/modules/`)

`AppModule` imports `ConfigModule`, `PrismaModule`, and 16 domain modules:

- Identity and admin: `auth`, `users`, `audit`, `settings`
- Academic: `university`, `students`, `lecturers`, `courses`
- Examinations: `halls`, `schedule`, `registration`, `papers`, `conduct`
- Grading and outcomes: `grading`, `results`, `appeals`, `documents`, `reports`, `notifications`

## Database architecture

PostgreSQL 16+ runs with Prisma (`database/prisma/schema.prisma`, 61 models) and SQL migration `database/prisma/migrations/0001_init/migration.sql`.

### Extensions and constraints

- Extensions: `pgcrypto` (`gen_random_uuid()`) and `btree_gist`.
- Exclusion constraints (`EXCLUDE USING gist`): `academic_years_no_overlap`, `hall_allocations_no_overlap`, and `grade_scales_no_overlap`.
- Partial unique indexes (`WHERE deleted_at IS NULL`) on `users.email`, `faculties.code`, `departments.code`, `programmes.code`, `courses.code`, `students.registration_no`, `lecturers.staff_no`, `exam_registrations` (non-cancelled), and `admission_cards` (non-revoked).
- PL/pgSQL triggers: `trg_hall_allocations_capacity`, `trg_seating_allocations_capacity`, and `trg_grade_sheet_rows_immutable` (blocks mutations when parent `grade_sheets.status` is `approved` or `locked`).

### Seed (`database/prisma/seed.ts`)

Seeds 13 roles, 26+ permissions, `ROLE_PERMISSION_MATRIX`, a 4.00 GPA `GradeScale`, default `SystemSetting` records (`attendance.minimum_percent = 75`, `appeal.deadline_days = 14`), sample academic hierarchy, and dev user accounts.

## Shared contracts, infrastructure, and commands

### Shared contracts (`@nsbm/shared`)

- `shared/src/constants/roles.ts`: `ROLES` (13 roles), `MFA_REQUIRED_ROLES`, and `SCOPE_TYPES` (`university`, `faculty`, `department`, `programme`).
- `shared/src/constants/permissions.ts`: `PERMISSIONS` map and `ALL_PERMISSIONS` list.
- `shared/src/schemas/common.ts`: Shared Zod schemas for auth, pagination, users, and academic entities.

### Infrastructure (`docker-compose.yml` and `infrastructure/`)

- Core Compose services: `postgres` (port `5432`), `redis` (port `6379`), `minio` (ports `9000` and `9001`), and `mailpit` (SMTP `1025`, UI `8025`).
- App Compose profile (`--profile app`): `backend` (`Dockerfile.backend`, port `3001`), `frontend` (`Dockerfile.frontend`), and `nginx` (`nginx.conf`, port `80`).
- CI (`.github/workflows/ci.yml`): runs `npm ci`, `prisma generate`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` on Node 22.

### Commands

```bash
# Install dependencies
npm ci

# Generate Prisma client
npx prisma generate --schema=database/prisma/schema.prisma

# Build shared package (required before running backend in Node)
npm run build --workspace=@nsbm/shared

# Start local services (Postgres, Redis, MinIO, Mailpit)
docker compose up -d

# Database migrations and seed
npm run db:migrate
npm run db:seed

# Development servers
npm run dev:api             # NestJS watch mode on port 3001
npm run dev:web             # Vite dev server on port 5173

# Verification and build
npm run typecheck
npm run lint
npm run test
npm run build
```

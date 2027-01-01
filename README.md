# NSBM Exam and Grading ERP

Monorepo for the NSBM Green University examination, grading, and analytics system.

## Layout

- `frontend/`: Vite, React 18, TypeScript, Tailwind CSS, and React Router application (`@nsbm/frontend`).
- `backend/`: NestJS 10 REST API under `/api/v1` with Prisma and RBAC guards (`@nsbm/backend`).
- `database/`: PostgreSQL schema (61 models), SQL migrations, and seed script.
- `shared/`: Shared TypeScript constants, roles, permissions, and Zod schemas (`@nsbm/shared`).
- `storage/`: Local fallback directories for papers, appeals, transcripts, and admission cards.
- `infrastructure/`: Dockerfiles, Nginx config, PostgreSQL init script, Redis config, and deployment notes.
- `docs/`: Product, technical, schema, UI/UX, and implementation specs.
- `tests/e2e/`: Playwright end-to-end specs.

## Quick start

1. Copy `.env.example` to `.env` and set local database and session secrets.
2. Start PostgreSQL, Redis, MinIO, and Mailpit (`docker compose up -d` or local services).
3. Install dependencies with `npm install`.
4. Build `@nsbm/shared` with `npm run build --workspace=@nsbm/shared`.
5. Run migrations and seed the database with `npm run db:migrate` and `npm run db:seed`.
6. Start the backend (`npm run dev:api` on port `3001`) and frontend (`npm run dev:web` on port `5173`).

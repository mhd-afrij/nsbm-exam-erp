# NSBM Exam & Grading ERP

Monorepo scaffold for the NSBM Green University examination and grading system.
Planning reference: "NSBM Exam & Grading ERP: planning pack" (Docs).

## Layout
- apps/web       Next.js frontend (role-based screens)
- apps/api       NestJS API (one module per domain, guards for RBAC)
- apps/worker    BullMQ worker (email, PDFs, bulk uploads, scheduled jobs)
- packages/shared Zod schemas, roles, permissions, constants shared by all apps
- tests/e2e      Playwright end-to-end tests
- docs           Architecture, decisions, API notes
- infra          Docker and deployment files
- scripts        Setup and maintenance scripts

## Status
Scaffold only. No business logic is implemented yet. Phase 0 (repository discovery) comes first.

## Quick start (after Phase 0)
1. cp .env.example .env and fill values from your secret manager
2. docker compose up -d postgres redis minio
3. npm install
4. npm run db:migrate
5. npm run dev

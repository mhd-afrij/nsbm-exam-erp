# NSBM Exam ERP — Infrastructure & Deployment Guide

## 1. Local Development Backing Services

Start PostgreSQL 16 (with `btree_gist`), Redis 7, MinIO (S3-compatible object storage), and Mailpit (SMTP test inbox):

```bash
docker compose up -d
```

Services & ports:
- **PostgreSQL**: `localhost:5432` (initialized with `infrastructure/postgres/init.sql`)
- **Redis**: `localhost:6379` (configured via `infrastructure/redis/redis.conf`)
- **MinIO**: `localhost:9000` (S3 API), `localhost:9001` (Web Console)
- **Mailpit**: `localhost:1025` (SMTP), `localhost:8025` (Web UI)

Run Prisma migrations and seed data from the repository root:

```bash
npm run db:migrate
npm run db:seed
```

## 2. Full-Stack Containerised Preview (`app` profile)

To build and run the Backend API, Vite Frontend, and Nginx reverse proxy alongside the backing services:

```bash
docker compose --profile app up --build -d
```

Traffic routing through Nginx (`http://localhost:80`):
- `/` -> `frontend:80` (Vite static bundle served by Nginx)
- `/api` -> `backend:3001` (NestJS API)
- `/healthz` -> Nginx liveness check

## 3. Production Checklist

- Copy `.env.example` to `.env` (or inject via secret manager) and replace all `change-me` credentials.
- Set `NODE_ENV=production`, `ENFORCE_MFA=true`, and a strong `APP_URL` / `API_URL`.
- Terminate TLS at the edge load balancer or extend `infrastructure/nginx/nginx.conf` with SSL certificates.
- Back up the `pgdata` and `miniodata` Docker volumes (or managed RDS / S3 buckets) on a scheduled basis.

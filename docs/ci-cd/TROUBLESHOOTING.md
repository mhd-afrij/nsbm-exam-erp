# CI/CD Troubleshooting

## `ERR_MODULE_NOT_FOUND` on `@nsbm/shared`
Run `npm run build --workspace=@nsbm/shared` before running backend or tests outside Jest's `moduleNameMapper`.

## `DATABASE_URL must be set` in integration tests
Run integration tests with an isolated test database:
```bash
DATABASE_URL=postgresql://erp:change-me@localhost:5432/nsbm_erp REDIS_URL=redis://localhost:6379 npm run test:integration --workspace=@nsbm/backend
```

## Playwright browser missing locally
Install Chromium once before running `npm run test:e2e`:
```bash
npm install -D @playwright/test
npx playwright install chromium
```

## `docker: command not found` locally
Docker CLI is not installed on this Windows host. Use the `docker-build.yml` workflow on GitHub Actions to validate `docker-compose.yml` and build multi-stage images.

## `npm audit` findings
The baseline audit reported `33` advisories (`1` critical, `11` high, `18` moderate, `3` low). Do not run `npm audit fix --force` blindly; review breaking changes individually on a feature branch.

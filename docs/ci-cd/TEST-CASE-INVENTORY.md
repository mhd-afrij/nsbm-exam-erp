# Test Case Inventory

Maps core ERP test IDs to executable automated specs.

| Domain | IDs | Spec File | Runner |
| --- | --- | --- | --- |
| Authentication | `TC-AUTH-001`, `TC-AUTH-002`, `TC-AUTH-004` | `tests/e2e/auth/login.spec.ts` | Playwright |
| Authentication & RBAC | `TC-AUTH-003..010`, `TC-RBAC-001..010` | `backend/test/phase1-modules.spec.ts`, `backend/test/settings-enterprise.spec.ts` | Jest |
| Faculty Isolation & Theme | `TC-FAC-001..010` | `backend/test/faculty-theme-rbac.spec.ts`, `frontend/src/lib/faculty-theme.test.ts`, `tests/e2e/faculty/faculty-switching.spec.ts` | Jest / Vitest / Playwright |
| Students, Lecturers, Courses | Creation, updates, duplicates, mapping | `backend/test/phase1-modules.spec.ts`, `backend/test/phase2-modules.spec.ts`, `tests/e2e/students/students.spec.ts` | Jest / Playwright |
| Registration & Scheduling | Deadlines, conflicts, hall capacity | `backend/test/phase2-modules.spec.ts` | Jest |
| Question Papers & Conduct | Approval workflow, attendance | `backend/test/phase3-papers.spec.ts`, `backend/test/phase3-conduct.spec.ts` | Jest |
| Grading, Results & Appeals | Marks validation, GPA, publication | `backend/test/phase4-grading.spec.ts`, `backend/test/phase5-modules.spec.ts` | Jest |
| Reports & Analytics | KPIs, filters, empty states | `backend/test/analytics-dashboard.spec.ts`, `tests/e2e/dashboard/dashboard.spec.ts` | Jest / Playwright |
| Settings & Audit | 21 sections, encryption, history | `backend/test/settings-enterprise.spec.ts`, `frontend/src/features/settings/data/settings-defaults.test.ts` | Jest / Vitest |
| Database & Redis Integration | Connection, rollback, Redis PING | `backend/test/integration/database-redis.integration.spec.ts` | Jest Integration |
| Frontend Utilities | Tailwind merge, formatting | `frontend/src/lib/utils.test.ts` | Vitest |

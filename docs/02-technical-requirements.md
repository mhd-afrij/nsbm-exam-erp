# 2. Technical Requirements Document (TRD)

**Product:** NSBM Exam & Grading ERP
**Version:** 0.1 (draft, 2027-01-01)
**Status:** Recommendation. Hosting and email provider are to be confirmed by university IT.

---

## 2.1 Summary

The system is a TypeScript monorepo with three runtime parts: a web application, an API, and a background worker. All data is stored in PostgreSQL 16. Files are stored in a private S3-compatible bucket. Only the API writes to the database.

---

## 2.2 Technology stack

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React with TypeScript, Next.js (App Router) | Component reuse, typed routes, one codebase for all roles |
| UI styling | Tailwind CSS with accessible primitives (Radix UI) | Consistent tokens; keyboard and screen-reader support |
| Tables | TanStack Table | Server-side paging, sorting and filters |
| Forms | React Hook Form with Zod | Shared validation rules |
| Charts | Recharts | Dashboard statistics |
| Backend | Node.js 22 LTS, TypeScript, NestJS | One module per domain; guards for role checks |
| Shared validation | Zod schemas in a shared package | One rule set for frontend and backend |
| Database | PostgreSQL 16 | Foreign keys, constraints, transactions, exclusion constraints |
| ORM and migrations | Prisma, with versioned migrations and raw SQL for triggers | Migration history and typed queries |
| Background jobs | BullMQ on Redis 7 | Email, PDF generation, bulk uploads, scheduled jobs |
| File storage | S3-compatible private bucket (MinIO in development) | Private documents; short-lived signed links |
| PDF generation | pdfkit on the server | Transcripts and admission cards |
| Unit and integration tests | Vitest, Supertest | Fast feedback per layer |
| End-to-end tests | Playwright | Real browser journeys |
| Continuous integration | GitHub Actions | Lint, type check, tests, build on every change |

---

## 2.3 Architecture

The system has six layers. Each request passes through the same steps.

1. **Web client.** Role-based screens. Calls the API over HTTPS only. Holds no business rules.
2. **API.** One NestJS module per domain. Each request passes the session check, the permission guard, the scope check, input validation, the domain service, the database write, and the audit record.
3. **Domain services.** The only place for business rules: eligibility, GPA, timetable conflicts, seat checks, grade locking, appeal deadlines.
4. **Worker.** Runs the same domain services for email sends, PDF generation, bulk grade imports and scheduled jobs. It does not run raw SQL against domain tables.
5. **Data.** PostgreSQL is the source of truth. Redis holds queues and rate-limit counters. Private object storage holds uploaded documents and generated PDFs.
6. **External.** The SMTP provider, reached only from the worker.

**Rules that prevent conflicting layers**

- The web client never queries the database or object storage directly.
- A module reads another module's data through its service interface, not its tables.
- Scheduled jobs and the worker call services, so each rule lives in one place.
- Approved grades and published results change only through the correction workflow.

### Module map

| API module | Covers (master prompt modules) | Main tables |
|---|---|---|
| auth | 1 | users, roles, permissions, user_roles, sessions |
| university | 2 | faculties, departments, programmes, academic_years, semesters |
| students | 3 | students, lecturers |
| courses | 4 | courses, course_offerings, enrolments |
| schedule | 5 | exam_sessions, exam_schedules |
| registration | 6 | exam_registrations, eligibility_records |
| papers | 7 | question_papers, paper_versions, paper_reviews, paper_approvals |
| halls | 8 | exam_halls, hall_allocations, seating_allocations |
| conduct | 9 | invigilators, exam_attendance, exam_incidents |
| grading | 10, 11 | marks, grade_scales, grade_sheets, grade_verifications, grade_approvals |
| results | 12, 14 | results, gpa_calculations, result_publications |
| appeals | 13 | appeals, appeal_attachments, appeal_decisions |
| documents | 15, 16 | transcripts, certificates, past_papers |
| notifications | 18 | notifications, notification_queue |
| reports | 19 | report definitions (read-only queries) |
| audit | 20 | audit_logs, system_settings |
| payments | 17 | Deferred (see 1.7) |

---

## 2.4 API design

### Conventions

- Base path: `/api/v1`. JSON request and response bodies.
- Authentication: session cookie (HTTP-only, Secure, SameSite=Strict). No tokens in URLs or local storage.
- Every state-changing request carries an anti-CSRF token header and may carry an `Idempotency-Key` header.
- Lists use cursor-free page parameters: `page` (default 1) and `pageSize` (default 25, max 100). Responses include `total`.
- Errors use one shape: `{ "error": { "code": "string", "message": "string", "fields": { } } }`.
- Dates are ISO 8601 (`YYYY-MM-DD`) and timestamps are UTC (`2027-01-01T08:30:00Z`).
- Every route names its permission. A missing permission returns `403`. A valid permission outside the user's scope also returns `403`.

### Endpoints by module

The list below is the v1 contract. Each endpoint is also tested in Phase 1 onward.

**auth**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | /auth/login | Public (rate limited) | Sign in with email and password |
| POST | /auth/mfa/verify | Public (rate limited) | Complete sign-in with an MFA code |
| POST | /auth/logout | Signed in | End the session |
| POST | /auth/password/reset-request | Public (rate limited) | Send a reset link |
| POST | /auth/password/reset | Public (token) | Set a new password |
| GET | /auth/me | Signed in | Current user, roles and scopes |
| GET | /users | auth.manage_users | List users |
| POST | /users | auth.manage_users | Create a user |
| PATCH | /users/:id | auth.manage_users | Update a user |
| PUT | /users/:id/roles | auth.manage_users | Replace a user's roles and scopes |

**university**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET, POST | /faculties | university.manage (write), signed in (read) | List and create faculties |
| PATCH, DELETE | /faculties/:id | university.manage | Update or soft-delete |
| GET, POST | /departments | university.manage (write), signed in (read) | List and create departments |
| GET, POST | /programmes | university.manage (write), signed in (read) | List and create programmes |
| GET, POST | /academic-years | university.manage (write), signed in (read) | Academic years |
| GET, POST | /semesters | university.manage (write), signed in (read) | Semesters |

**students**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /students | student.read (scoped) | Search and filter students |
| POST | /students | student.write | Create a student record |
| GET | /students/:id | student.read (scoped; own record for Student role) | Student profile |
| PATCH | /students/:id | student.write | Update a student record |
| GET | /lecturers | student.read | List lecturers |
| POST | /lecturers | student.write | Create a lecturer record |

**courses**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /courses | Signed in (scoped) | Search courses |
| POST | /courses | course.manage | Create a course (code checked for uniqueness) |
| PATCH | /courses/:id | course.manage | Update a course |
| DELETE | /courses/:id | course.manage | Soft-delete a course |
| GET, POST | /course-offerings | course.manage | Offerings per semester |
| POST | /course-offerings/:id/enrolments | course.manage | Enrol students |

**schedule**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET, POST | /exam-sessions | schedule.create (write), signed in (read) | Exam sessions |
| GET | /exam-schedules | Signed in (scoped) | Timetable, filtered by faculty, degree and year |
| POST | /exam-schedules | schedule.create | Create a schedule; runs conflict checks |
| PATCH | /exam-schedules/:id | schedule.create | Edit while in draft |
| POST | /exam-schedules/:id/submit | schedule.create | Submit for approval |
| POST | /exam-schedules/:id/approve | schedule.approve | Approve a schedule |
| POST | /exam-schedules/publish | schedule.approve | Publish the timetable |
| GET | /exam-schedules/conflicts | schedule.create | Check a proposed slot |

**registration**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /registration/eligibility | Student (own) | Eligibility for each open exam |
| POST | /registrations | registration.create (own, for Student) | Register for an exam |
| DELETE | /registrations/:id | registration.create (own, before deadline) | Cancel a registration |
| GET | /registrations | registration.approve | Queue of registrations |
| POST | /registrations/approve | registration.approve | Approve a batch |
| POST | /admission-cards/generate | registration.approve | Generate admission cards |

**papers**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET, POST | /papers | paper.submit (write), scoped (read) | List and submit papers |
| POST | /papers/:id/versions | paper.submit | Upload a new version |
| POST | /papers/:id/reviews | paper.review | Record a review |
| POST | /papers/:id/approve | paper.approve | Approve a version |
| POST | /papers/:id/reject | paper.approve | Reject with a comment |
| POST | /papers/:id/print-authorisation | paper.print_authorize | Authorise printing |
| GET | /papers/:id/versions/:v/file | paper.review or paper.print_authorize | Signed link to the file (audited) |

**halls**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET, POST | /halls | hall.allocate (write), signed in (read) | Halls and capacity |
| POST | /hall-allocations | hall.allocate | Allocate a hall; checks capacity |
| POST | /seating-plans/generate | hall.allocate | Generate seats without duplicates |
| GET | /seating-plans/:scheduleId | hall.allocate or invigilator (assigned) | View the seating plan |

**conduct**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | /invigilator-assignments | hall.allocate | Assign invigilators |
| POST | /exam-attendance | conduct.record | Record attendance |
| POST | /exam-incidents | conduct.record | Log an incident |
| POST | /exam-schedules/:id/complete | conduct.record | Record completion |

**grading**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /grade-sheets | Scoped | List grade sheets and status |
| PUT | /grade-sheets/:id/marks | marks.enter (assigned course) | Save marks as a draft |
| POST | /grade-sheets/:id/import | marks.enter | Queue a bulk upload (worker) |
| POST | /grade-sheets/:id/submit | marks.enter | Submit for verification |
| POST | /grade-sheets/:id/verify | grade.verify | Verify |
| POST | /grade-sheets/:id/approve | grade.approve | Approve |
| POST | /grade-sheets/:id/lock | grade.approve | Lock the approved version |
| POST | /grade-sheets/:id/corrections | grade.correct | Create a correction version with a reason |
| GET | /grade-scales | Signed in | Active and past scales |
| POST | /grade-scales | settings.manage | Create a new scale version |

**results**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /results | Student (own) or scoped staff | Results list |
| GET | /gpa | Student (own) or scoped staff | GPA and CGPA with scale version |
| GET | /publication/checklist | result.publish | Checklist status |
| POST | /publication/publish | result.publish | Publish if checklist passes |

**appeals**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | /appeals | Student (own result, before deadline) | Submit an appeal |
| POST | /appeals/:id/attachments | Student (own appeal) | Upload a file (type and size checked) |
| GET | /appeals | Student (own) or appeal.review | List appeals |
| POST | /appeals/:id/assign | appeal.review | Assign a reviewer |
| POST | /appeals/:id/request-info | appeal.review | Ask the student for more information |
| POST | /appeals/:id/decision | appeal.decide | Approve or reject with a written reason |

**documents**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | /transcript-requests | Student (own) | Request a transcript |
| GET | /transcripts/:id | Student (own) or transcript.issue | Download a transcript (signed link) |
| POST | /transcripts/:id/issue | transcript.issue | Issue a transcript |
| GET | /past-papers | Signed in (scoped) | Search past papers |
| POST | /past-papers | paper.submit | Add a past paper |

**notifications**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /notifications | Signed in (own) | In-app notifications |
| PATCH | /notifications/:id/read | Signed in (own) | Mark as read |

**reports**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /reports | report.view | List report definitions |
| GET | /reports/:id/run | report.view | Run a report with filters |
| POST | /reports/:id/export | report.view | Export CSV or PDF (audited) |

**audit and settings**

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | /audit-logs | audit.view | Search the audit log |
| GET | /settings | Signed in | Read settings |
| PATCH | /settings/:key | settings.manage | Change a setting (history kept) |

---

## 2.5 Security

| Area | Requirement |
|---|---|
| Authorisation | Permission and scope checked on every request, in the API |
| Sessions | Server-side sessions. Idle timeout 30 minutes (configurable) |
| Passwords | argon2id. Minimum 12 characters. Breached-password check on set |
| MFA | Required for Head of Examinations and Super Admin. Offered to all others |
| Input validation | Zod schemas on every request body and query |
| SQL injection | Parameterised queries only, through Prisma |
| XSS | Framework escaping; strict Content-Security-Policy; no raw HTML from users |
| CSRF | Anti-CSRF token plus SameSite=Strict cookies |
| Rate limits | Sign-in, reset and registration endpoints limited per IP and per account |
| Uploads | Type checked by file signature; 10 MB limit; private bucket; signed links valid 5 minutes; malware scan before use (tool to be chosen) |
| Secrets | Secret manager only. Never in the repository. Rotated after any suspected exposure |
| Audit | Sign-ins, permission denials, grade changes, approvals, publications, setting changes, exports |
| Transport | HTTPS only. HSTS enabled |

---

## 2.6 Deployment

### Environments

| Environment | Purpose | Data |
|---|---|---|
| Development | Developers' machines and shared test server | Synthetic data only |
| Staging | Mirrors production; user acceptance testing | Copy of anonymised data, or synthetic |
| Production | Live use | Real data |

### Containers

- Web app, API, worker and scheduler, each in its own container image.
- One TLS reverse proxy in front of the web app and the API.
- Images are built by CI and tagged with the commit hash.

### Data services

- Managed PostgreSQL 16 with daily backups and point-in-time recovery.
- Redis 7 and object storage in the same region as the database.
- A restore drill runs once per quarter. Its result is recorded in the test report.

### Configuration

- All settings come from environment variables (see the `.env.example` in the scaffold).
- Production values come from the secret manager at start-up.
- Missing required values stop the service from starting.

### Hosting

Hosting provider and region are not chosen. University IT decides them before Phase 0 closes.

---

## 2.7 Observability

- Structured JSON logs with request ID, user ID (when signed in) and route.
- Error tracking in the web app and the API (tool to be chosen).
- Uptime check on the login page and a health endpoint (`GET /health`).
- Alerts for failed backups, failed worker jobs and sign-in lockout spikes.

---

## 2.8 Performance targets

| Measure | Target |
|---|---|
| Page load, 95th percentile, on campus network | Under 2 seconds |
| API response, 95th percentile, list endpoints | Under 500 ms at 2,800 students |
| Timetable conflict check | Under 1 second for one exam |
| Bulk grade import (500 rows) | Completes in the background; user sees progress |

These are proposed targets. Load testing in Phase 6 confirms or revises them.

---

## 2.9 Third-party services

| Service | Use in v1 | Status |
|---|---|---|
| SMTP or transactional email provider | Notifications, password reset, result emails | Provider to be chosen by the university |
| Error tracking (for example Sentry) | Exceptions in the web app and API | Optional; decide in Phase 0 |
| Malware scanning service | Uploaded files | Tool to be chosen in Phase 0 |
| University single sign-on | Staff and student sign-in | Later phase |
| Payment gateway | Fees and payments | Out of v1 |

---

## 2.10 AI models

None in v1. The system does not call a language model. GPA, grade and eligibility calculations use fixed, tested code.

---

## 2.11 Open technical decisions

| # | Decision | Needed by |
|---|---|---|
| T1 | Hosting provider and region | Phase 0 |
| T2 | Email provider | Phase 0 |
| T3 | Malware scanning tool | Phase 0 |
| T4 | Error tracking tool | Phase 0 |
| T5 | Existing repository: keep, refactor or replace | Phase 0 |

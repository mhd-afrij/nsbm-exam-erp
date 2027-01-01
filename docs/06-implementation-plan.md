# 6. Implementation Plan

**Product:** NSBM Exam & Grading ERP
**Version:** 0.1 (draft, 2027-01-01)

---

## 6.1 Approach

- Build in phases. Each phase ends when its exit criteria pass. No phase starts before the previous one's exit criteria are met, except where noted.
- Security and grade integrity come before new features.
- No module is marked complete without automated tests and a recorded test result.
- Each phase delivers working database migrations, API endpoints and screens together. No screen ships with placeholder data.
- Durations are not set here. Phase 0 produces the estimate, once the repository and the team are known.

---

## 6.2 Team

| Role | Responsibility | Needed from |
|---|---|---|
| Technical lead | Architecture, code review, decisions | Phase 0 |
| Backend developers (2) | API, services, database, worker | Phase 1 |
| Frontend developer (1) | Web app, components, design system | Phase 1 |
| Designer (1, part-time) | Screens, design system, accessibility review | Phase 0 |
| QA engineer (1) | Test plan, end-to-end tests, release checks | Phase 2 |
| DevOps engineer (part-time) | Environments, CI, deployment, backups | Phase 0 |
| Product owner (Examinations office) | Rules, approvals, user acceptance | Phase 0 |

Team sizes are a proposal. Phase 0 confirms them against the estimate.

---

## 6.3 Phases

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Discovery | Inspect the existing repository; run its tests and record the baseline; confirm hosting, email, malware scanning and error tracking; obtain the configurable values from the university; choose durations | Baseline recorded. Decisions T1 to T5 closed. Open questions Q1 to Q6 answered or logged with an owner |
| 1. Foundation | Authentication, MFA, roles, permissions and scopes, university structure, students, lecturers, courses, audit log, settings | Role tests pass for all 13 roles. No route lacks a permission check. Audit records written for sign-in and for denied access |
| 2. Scheduling and registration | Exam sessions, schedules, conflict checks, eligibility, registration, admission cards, halls, seating | Conflict and seat tests pass, including concurrent requests. Registration blocked for ineligible students |
| 3. Papers and conduct | Paper submission, versions, review, approval, print authorisation, secure archive; invigilators, attendance, incidents, completion | Paper files reachable only by allowed roles and audited. Attendance locked after completion |
| 4. Grading | Marks entry and upload, grade scales, verification, approval, locking, corrections, GPA and CGPA | Calculations match the sample set approved by the Examinations office. Approved grade rows cannot change in place |
| 5. Results and appeals | Appeals with files, decisions, grade correction, recalculation; publication checklist; transcripts; past papers; email notifications | Publication blocked until every checklist item passes. Transcript matches published results. Appeal decision creates a correction version |
| 6. Reports, security and release | Standard reports and exports; security review; load test; user acceptance testing; deployment; handover | Security review issues closed. Load test meets section 2.8 targets. User acceptance signed by the Head of Examinations. Restore drill passed |
| Later | Finance and payments; certificates; university single sign-on | Scoped after the university approves the policy |

### Phase gates

A phase gate is a review with the product owner. The gate passes when:

1. All exit criteria are met and evidenced (test report, screenshot or recording).
2. Open defects of severity "blocker" or "critical" are zero.
3. Migrations have been applied to staging without manual steps.
4. The product owner signs the phase record.

---

## 6.4 Milestones

Milestones are set after Phase 0. The table below is the order of delivery, not a date plan.

| Milestone | Delivers | Depends on |
|---|---|---|
| M0 | Repository baseline, environments running, CI green on an empty project | Phase 0 |
| M1 | Sign-in with MFA; role and scope checks; audit log | M0 |
| M2 | University structure, students, courses loaded from the university's data | M1 |
| M3 | Exam schedule with conflict checks; registration with eligibility | M2 |
| M4 | Halls and seating; invigilators and attendance | M3 |
| M5 | Paper workflow; grade entry, verification and locking | M4 |
| M6 | GPA and CGPA; appeals; publication; transcripts | M5 |
| M7 | Reports; security review; load test; user acceptance | M6 |
| M8 | Production release; handover; support period begins | M7 |

---

## 6.5 Work breakdown by module

| Module (master prompt) | Phase | API module | Screens |
|---|---|---|---|
| 1. Authentication and user management | 1 | auth | Sign-in, MFA, user list, role assignment |
| 2. University structure | 1 | university | Faculties, departments, programmes, years, semesters |
| 3. Student information | 1 | students | Student list, profile |
| 4. Academic course management | 1 | courses | Course list, offerings, enrolments |
| 5. Exam scheduling and calendar | 2 | schedule | Schedule list, wizard, calendar |
| 6. Student exam registration | 2 | registration | Registration portal, registration admin, admission cards |
| 7. Examination paper management | 3 | papers | Paper list, paper review, archive |
| 8. Examination hall management | 2 | halls | Halls, allocation, seating plan |
| 9. Examination conduct | 3 | conduct | Invigilator sessions, attendance, incidents |
| 10. Grading and marks management | 4 | grading | Marks entry, grade sheets |
| 11. Grade verification and approval | 4 | grading | Verification queue, approval, locking |
| 12. Student results management | 4 | results | Student results, GPA view |
| 13. Appeals and re-evaluation | 5 | appeals | Appeal form, tracking, review queue |
| 14. Results publication | 5 | results | Checklist, publication |
| 15. Transcript and certificate management | 5 | documents | Transcript request, queue, download |
| 16. Past papers | 5 | documents | Past paper search and upload |
| 17. Finance and payments | Later | payments | Not in v1 |
| 18. Notifications | 5 | notifications | Notification centre, email templates |
| 19. Reports and analytics | 6 | reports | Report list, run, export |
| 20. Audit, security and compliance | 1 and 6 | audit | Audit log, settings |

---

## 6.6 Testing plan

### Test types

| Type | Tool | Scope | Owner |
|---|---|---|---|
| Unit | Vitest | Pure logic: GPA, grade mapping, eligibility, seat assignment, conflict checks | Developers |
| Integration | Supertest with a test database | Every API route: valid input, invalid input, missing permission, wrong scope, duplicate record | Developers |
| Concurrency | Integration suite with parallel requests | Two approvals on one sheet; two registrations for the last seat; two seat assignments to one seat | Developers |
| End-to-end | Playwright | Registration, grading, appeal, publication, sign-in with MFA | QA |
| Role matrix | Automated test generated from the matrix in section 5.3 | Each of the 13 roles: allowed and denied actions | QA |
| Accessibility | Automated scan plus manual check | Every screen against WCAG 2.2 AA | QA and designer |
| Responsive | Browser checks | 360, 768 and 1280 px widths | QA |
| Performance | Load test tool (to be chosen) | Targets in section 2.8 at 2,800 students | DevOps |
| Security | Dependency scan; manual review of permission checks, uploads and sessions | Section 2.5 | Technical lead and an external reviewer |
| Restore | Restore drill on staging | Database and files restore within the recovery target | DevOps |

### Test data

- Synthetic data generated from the structure of the real data.
- A fixed sample set of marks and expected grades approved by the Examinations office. Used for GPA and grade tests.
- Test accounts for each of the 13 roles, with known scopes.

### Failure tests

- Database error in the middle of a transaction rolls back every write in that transaction.
- Worker job failure is retried three times, then recorded.
- Network timeout on a save does not produce a duplicate record.
- Invalid file types and sizes are rejected before storage.

### Defect severity

| Severity | Meaning | Release rule |
|---|---|---|
| Blocker | Cannot sign in; data loss; grade changed in place | Must be fixed before any release |
| Critical | A core journey fails; permission check missing | Must be fixed before phase gate |
| Major | A feature works incorrectly with a workaround | Fixed before release, or accepted in writing |
| Minor | Cosmetic or wording issue | Scheduled |

---

## 6.7 Release checks

Every release candidate must pass these checks:

1. All backend and frontend tests pass.
2. Lint and type checks pass. Production build succeeds.
3. Migrations apply cleanly to an empty database and to a staging copy.
4. Every navigation link opens a real screen.
5. No placeholder data in production code paths.
6. No console errors on the main journeys.
7. Calculations match the approved sample set.
8. Role matrix tests pass.
9. Audit records exist for each sensitive action in the release's scope.

---

## 6.8 Deployment

### Pipeline

1. Pull request opens. CI runs lint, type check, unit and integration tests.
2. Merge to main builds images tagged with the commit hash.
3. Images deploy to staging. Migrations run. End-to-end tests run.
4. Product owner approves the staging build for user acceptance.
5. Release to production uses the same image. Migrations run with a backup taken first.
6. Smoke test on production: sign-in, one read from each main module, health check.

### Rollback

- Application rollback: redeploy the previous image.
- Database rollback: migrations are written to be forward-only. A fix is a new migration. A restore from backup is the last resort, and requires the product owner's approval.

### Cut-over

- Existing prototype screens are not live. Cut-over is the first production use.
- Exam data is entered or imported by the Examinations office before the first exam session opens.
- A read-only period is agreed before any import of historical results.

---

## 6.9 Support and handover

- Support period after release: agreed with the university. Proposed: four weeks of on-call cover.
- Runbook: backup and restore, worker restart, sign-in lockout reset, email resend, report export.
- Documentation delivered: API reference (generated from section 2.4), environment variable list, installation guide, development setup guide, production deployment guide, role matrix, test reports, security review report, known limitations list.
- Training: one session each for the Head of Examinations, Examination Officers, Heads of Department and Lecturers. Recorded for later use.

---

## 6.10 Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Grade rules not confirmed before Phase 4 | Medium | Phase 4 delayed | Phase 0 collects rules; Phase 4 starts only after sign-off |
| Hosting not available in time | Medium | Phase 1 delayed | Decide hosting in Phase 0; local and staging environments work without it |
| Prototype data conflicts found in real data | High | Reports and figures wrong | Prototype figures checked in Phase 0 (see decision log) |
| Scope creep into finance | Medium | Delivery delayed | Finance stays in "Later" unless the university approves a policy |
| Key staff unavailable for approvals | Medium | Phase gates delayed | Named alternate approver for each gate |
| Performance at exam peaks | Medium | Registration slow | Load test in Phase 6; queueing for heavy jobs |
| Security gap in uploads or permissions | Low | Serious exposure | Permission tests in every phase; external review in Phase 6 |

---

## 6.11 Open implementation questions

| # | Question | Needed by |
|---|---|---|
| I1 | Team size and start date | Phase 0 |
| I2 | Support period length and hours | Phase 6 |
| I3 | Acceptance test owner and sign-off process | Phase 0 |
| I4 | Whether the existing repository is kept | Phase 0 |

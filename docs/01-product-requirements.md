# 1. Product Requirements Document (PRD)

**Product:** NSBM Exam & Grading ERP (working name)
**Owner:** Head of Examinations, NSBM Green University
**Version:** 0.1 (draft, 2027-01-01)
**Status:** For review. Open items are listed in section 11.

---

## 1.1 Purpose and pitch

The system runs the full examination lifecycle for NSBM Green University, from exam scheduling to published results, in one role-controlled application.

**One-line pitch:** Schedule exams, verify eligibility, approve papers, verify and lock grades, decide appeals and publish results in one system.

**Problem today:** The current prototype is a set of screens with placeholder data and no backend. Exam administration depends on separate steps that are not linked to each other, so grade status, eligibility and publication cannot be checked against one source of truth.

---

## 1.2 Goals and success measures

Each goal has a measure. Targets marked *to confirm* are set by the Examinations office before Phase 1 closes.

| # | Goal | Measure | Target |
|---|---|---|---|
| G1 | One source of truth for exam data | Share of exam screens that read live data from the database | 100% at v1 release; no placeholder data in production |
| G2 | Protect grade integrity | Approved or published grades changed in place | 0 |
| G3 | Prevent invalid registrations | Registrations accepted for students who fail eligibility | 0 |
| G4 | Prevent hall and seat conflicts | Hall overcapacity or duplicate seat assignments | 0 |
| G5 | Controlled publication | Results published before the checklist passes | 0 |
| G6 | Traceable decisions | Sensitive actions missing an audit record | 0 |
| G7 | Faster grade cycle | Time from final grade submission to approval | *to confirm* |
| G8 | Fewer appeal errors | Appeal decisions reversed through a second review | *to confirm* |
| G9 | Reliable access | Monthly availability during the examination period | *to confirm*, proposed 99.5% |

---

## 1.3 Target users

| Role | Main job in the system | v1 |
|---|---|---|
| Super Admin | University-wide configuration and access | Yes |
| Admin | Operational administration | Yes |
| Head of Examinations | Schedules, paper and grade approvals, appeals, publication | Yes |
| Examination Officer | Registration, hall allocation, reporting | Yes |
| Dean | Faculty-level approvals | Yes, basic |
| Head of Department | Course, paper and grade verification | Yes |
| Lecturer | Course management, paper submission, marks entry | Yes |
| Internal Examiner | Paper and grade verification | Yes |
| External Examiner | Independent review, read-only within scope | Yes, basic |
| Invigilator | Attendance, seating, incident reports | Yes, basic |
| Academic Officer | Student records, programmes, eligibility rules | Yes |
| Student | Records, registration, results, appeals, transcript requests | Yes |
| Finance Officer | Fees, payment verification, invoices | No (see 1.7) |

---

## 1.4 User stories

**Students**
- As a student, I want to see my eligibility before I register, so that I do not attempt an exam I cannot sit.
- As a student, I want to see my results and GPA once published, so that I know my standing.
- As a student, I want to file an appeal with supporting files before the deadline, so that my grade can be re-evaluated.
- As a student, I want to request a transcript, so that I can use it for applications.

**Lecturers and examiners**
- As a lecturer, I want to submit a question paper and its versions, so that review can start.
- As a lecturer, I want to enter or upload marks and submit them, so that verification can start.
- As an internal examiner, I want to verify a paper or a grade sheet, so that errors are caught before approval.

**Examination administration**
- As an Examination Officer, I want to assign students to halls without exceeding capacity, so that every seat is valid.
- As an Examination Officer, I want to generate admission cards after registrations are approved, so that students can sit exams.
- As an invigilator, I want to record attendance and incidents during an exam, so that the record is complete.

**Approvals and publication**
- As the Head of Examinations, I want to approve grades and publish results only after the checklist passes, so that published results are final.
- As the Head of Examinations, I want to decide appeals with a written reason, so that every decision can be explained.

**Administration and audit**
- As an admin, I want every grade change audited, so that a correction can be traced.
- As the Super Admin, I want to set grade scales, attendance thresholds and deadlines, so that the rules match the university's regulations.

---

## 1.5 Core features (v1)

| Area | Feature |
|---|---|
| Structure | Faculties, departments, programmes, academic years, semesters |
| Students | Student records, lecturer records, linked user accounts |
| Courses | Courses, course offerings, enrolments |
| Scheduling | Exam sessions, exam schedules, hall and time conflict checks, timetable publication |
| Registration | Registration portal, automatic eligibility check, approval, admission cards |
| Papers | Paper submission, versions, review, approval, print authorisation, secure archive |
| Halls | Hall allocation with capacity checks, seating plans |
| Conduct | Invigilator assignment, attendance, incident log, completion record |
| Grading | Marks entry and upload, grade scales, verification, approval, locking |
| Results | GPA and CGPA calculation, results view, publication checklist, publication |
| Appeals | Appeal submission with files, review, decision, grade amendment, recalculation |
| Documents | Transcript generation and requests, past paper repository |
| Notifications | Email notifications for registration, results and appeal decisions |
| Reports | Standard reports with export (CSV, PDF) |
| Audit | Audit log, role checks, settings history, backups |

---

## 1.6 MVP scope (v1)

- Modules 1 to 16 from the master development prompt.
- Email notifications only (module 18).
- Standard reports and exports (module 19).
- Audit logging, role and scope checks, backups (module 20).
- Transcript PDFs generated from approved results.
- Past paper repository.

---

## 1.7 Out of v1

| Item | Reason | Later phase |
|---|---|---|
| Finance and payments (module 17) | No fee policy or payment gateway has been defined | After the university approves the policy |
| Certificates beyond transcripts | Templates are not approved | After templates are approved |
| SMS notifications | Not requested; adds cost | Later, if requested |
| Mobile apps | Web is responsive; native apps add a second codebase | Later, if requested |
| University single sign-on (SAML or OIDC) | Depends on university IT | Later phase |
| Public third-party API | No external consumer is defined | Later, if requested |
| AI features | No requirement; grades must use fixed, tested code | Not planned |
| Hard-coded university regulations | Regulations are not provided; all thresholds and scales are configuration | Values supplied by the university |

---

## 1.8 Assumptions

- The university will supply grade scales, attendance thresholds, appeal deadlines and approval rules before each relevant phase.
- Students and staff already have institutional email addresses.
- The existing prototype is not reused as data. Its screens may be reused where the flows are sound.
- Exam volumes are in the range of the prototype (about 2,800 registered students and about 25 exams per semester). Load testing confirms this.

---

## 1.9 Dependencies

- Hosting provider and region, confirmed by university IT.
- Email provider, chosen by the university.
- Approved grade scale and attendance rule from the Examinations office.
- Named approvers for each decision step in section 3.

---

## 1.10 Open questions

| # | Question | Owner |
|---|---|---|
| Q1 | What is the official grade scale, and how are grade points summed? | Examinations office |
| Q2 | What attendance threshold applies, and is it per course or per semester? | Academic regulations office |
| Q3 | Who may request an appeal after the deadline, if anyone? | Academic regulations office |
| Q4 | What is the class rank cohort (programme, year, or semester)? | Academic office |
| Q5 | Are course codes following one pattern across faculties? | Faculty registry |
| Q6 | Which document formats must transcripts follow? | Registry |

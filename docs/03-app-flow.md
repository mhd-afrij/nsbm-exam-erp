# 3. App Flow and User Journeys

**Product:** NSBM Exam & Grading ERP
**Version:** 0.1 (draft, 2027-01-01)

---

## 3.1 Principles

- Each role has one home screen and sees only the screens its permissions allow.
- Hidden navigation is not security. The API refuses every action the role does not hold.
- Every screen has four states: loading, empty, error and ready.
- Every destructive or approval action asks for confirmation and shows its consequence.

---

## 3.2 Sign-in and redirects

1. A signed-out visitor who opens a protected page goes to the sign-in page. The requested page is kept as `next`.
2. After sign-in, the user goes to `next` if their role may see it. Otherwise they go to their role home.
3. Role homes:

| Role | Home screen |
|---|---|
| Student | Student dashboard |
| Head of Examinations | Examinations overview |
| Examination Officer | Exam schedule |
| Lecturer | My courses and marks |
| Head of Department, Internal Examiner | Grade verification queue |
| Invigilator | My sessions |
| Other roles | Dashboard for their scope |

4. A user without permission for a page sees a 403 page with a link home. The system never sends them into a redirect loop.
5. A session ends after 30 minutes idle (configurable). Unsaved form input is kept in the browser for 30 minutes and restored after sign-in.
6. Password reset links work once and expire after 30 minutes.
7. Five failed sign-ins lock the account for 15 minutes (configurable).
8. Head of Examinations and Super Admin must complete MFA before any other page loads.

---

## 3.3 Navigation

The sidebar lists only the screens the user may open.

| Group | Screens |
|---|---|
| Overview | Dashboard |
| Examinations | Exam schedule, Paper management, Registration, Halls and seating, Invigilation |
| Grading | Marks entry, Grade verification |
| Results | Appeals, Results publication, Transcripts |
| Resources | Past papers, Reports |
| Administration | Users, Settings, Audit log |

Breadcrumbs show the path from the group to the current screen. The top bar holds global search, the notification centre and the profile menu.

---

## 3.4 Screens by role

| Screen | Roles | Main actions | Empty state |
|---|---|---|---|
| Sign-in and password reset | All | Sign in, reset password, enter MFA code | Not applicable |
| Head dashboard | Head of Examinations, Super Admin, Admin | Review pending approvals, upcoming exams, results awaiting publication, faculty statistics | Zero counts, each with a link to its next action |
| Student dashboard | Student | View GPA and CGPA, course results, timetable, eligibility, appeals, transcript requests | "No results are published yet" |
| Exam schedule | Examination Officer (create), Head of Examinations (approve) | Create, edit, filter by faculty, degree and year; submit; publish | Create button shown only with permission |
| Schedule wizard | Examination Officer, Head of Examinations | Course, date and time, hall, conflict check, approval, publish | Not applicable |
| Paper management | Lecturer, Head of Department, Internal Examiner, Head of Examinations, Examination Officer | Submit version, review, approve or reject with comment, authorise printing | Lecturer sees "Submit a paper" |
| Registration portal | Student | Review Available, Registered and Ineligible tabs; register; cancel before deadline | "No exams are open. The next registration opens on [date]" |
| Registration administration | Examination Officer | Open registration, review eligibility, approve, generate admission cards | "No registrations awaiting approval" |
| Hall and seating | Examination Officer | Assign halls, check capacity, generate seating plan | "Add a hall to start allocating" |
| Invigilation | Invigilator | Record attendance, log incidents, record completion | Shows only sessions assigned to the invigilator |
| Marks entry | Lecturer | Enter or upload marks, save draft, submit | Shows only assigned courses |
| Grade verification | Head of Department, Internal Examiner, Head of Examinations | Verify, approve, lock | "No grade sheets awaiting verification" |
| Appeals (student) | Student | Start an appeal, upload files, track status | Start-appeal card with the deadline |
| Appeals (review) | Reviewer, Head of Examinations | Assign, review, request information, decide | "No appeals awaiting review" |
| Results publication | Head of Examinations | Run checklist, publish, notify students | Checklist shows each missing item |
| Transcripts | Student | Request, download | "No transcript requested yet" |
| Past papers | All signed-in users within scope | Search, filter, download | "No papers match this filter" |
| Reports | Admin, Head of Examinations, Examination Officer | Run, filter, export | Not applicable |
| Audit log | Admin, Super Admin | Search by actor, entity and date | "No events in this range" |
| Settings | Super Admin | Grade scales, attendance thresholds, appeal deadlines, approval rules | Not applicable |

---

## 3.5 Key journeys

### 3.5.1 Exam scheduling

1. Examination Officer creates an exam: course, date, time, duration.
2. The system checks for conflicts: hall clash, student clash, invigilator clash. A conflict names the exam and the time.
3. Examination Officer allocates a hall. The system checks capacity.
4. Examination Officer submits the schedule for approval.
5. Head of Examinations approves or returns it with a comment.
6. Head of Examinations publishes the timetable. Students see it on their dashboard.

### 3.5.2 Student registration

1. Registration opens for an exam session. Students see it in the portal.
2. Each exam card shows its eligibility: eligible, ineligible, or already registered. An ineligible card gives the reason, for example "Attendance below 75%".
3. The student registers. The service checks eligibility and seat availability again before it writes the row.
4. A repeated tap returns "Already registered" and writes no second row.
5. Examination Officer reviews the registrations and approves them.
6. The admission card appears on the student's dashboard after approval.

### 3.5.3 Question paper

1. Lecturer submits paper version 1.
2. Head of Department reviews. Comments go back to the lecturer.
3. Internal Examiner verifies.
4. Lecturer submits corrections as a new version if needed. The previous version stays on record.
5. Head of Examinations gives final approval.
6. Examination Officer authorises printing. The paper moves to the secure archive.

### 3.5.4 Examination conduct

1. Head of Examinations or Examination Officer assigns invigilators to each hall.
2. Examination Officer allocates students and generates the seating plan.
3. Invigilator records attendance at the start of the exam.
4. Invigilator logs incidents as they happen.
5. Invigilator records completion. The exam is closed for changes to attendance.

### 3.5.5 Grading

1. Lecturer enters marks by hand or uploads a file. The system calculates grades from the active scale.
2. Lecturer submits the grade sheet. Marks are locked for the lecturer from this point.
3. Head of Department verifies.
4. Internal Examiner verifies.
5. Head of Examinations approves.
6. The grade sheet locks. Any later change needs a correction, with a written reason, and creates a new version.

### 3.5.6 Appeals

1. Student opens the appeal form from a published result. The form asks for the appeal type, course, relevant date and justification.
2. Student attaches files: PDF, JPG or PNG, up to 10 MB each.
3. Head of Examinations or an appeal reviewer is assigned.
4. The reviewer may request more information. The student is notified and may reply.
5. The reviewer records a decision with a written reason.
6. If the appeal is approved, the grade is amended as a new version, GPA is recalculated, and the student is notified.
7. If rejected, the student is notified with the reason.

### 3.5.7 Result publication

1. Head of Examinations opens the publication checklist:
   - All grades approved
   - All appeals resolved
   - Transcripts generated for all students
   - Result emails prepared
   - Academic calendar updated
2. Each item shows pass or fail. The publish button stays disabled until all items pass. Each failed item links to the screen that fixes it.
3. Head of Examinations publishes. Results appear on student dashboards, emails are queued, and transcripts are available.

### 3.5.8 Transcript request

1. Student selects the transcript type and submits the request.
2. Transcript request appears in the queue for the Academic Officer or Examination Officer.
3. When issued, the student sees a download link on the transcripts page. The link is a signed link valid for a short time.

---

## 3.6 Edge cases and error states

| Situation | Behaviour |
|---|---|
| Registration after the deadline | Blocked. The deadline date is shown |
| Hall at capacity | Offers another hall with free seats. Never overfills |
| Time clash for a hall or invigilator | Names the clashing exam and its time |
| Edit to an approved grade | Blocked. A button starts a correction request |
| Appeal after the deadline | Rejected. The deadline is shown |
| File over 10 MB or wrong type | Rejected in the browser before upload |
| Server unreachable on save | Banner: "Changes were not saved." Retry button |
| Two people edit the same record | Second save shows a conflict message and a reload option |
| Double submit after a timeout | Idempotency key stops a duplicate write |
| Action denied by permission | 403 message naming the missing permission in plain words |
| Session expires during a form | Form draft kept for 30 minutes; user signs in and returns |
| Worker job fails (for example, email) | Job retried up to three times; then shown on the admin screen |
| Bulk import has bad rows | Import stops with a row-level error list; no partial write |

---

## 3.7 Notifications

| Event | Recipient | Channel |
|---|---|---|
| Registration approved | Student | Email and in-app |
| Admission card ready | Student | In-app |
| Schedule published | Students in scope | In-app |
| Appeal received | Student | Email |
| More information requested on appeal | Student | Email and in-app |
| Appeal decided | Student | Email and in-app |
| Results published | Students | Email and in-app |
| Transcript issued | Student | In-app |
| Grade sheet returned for correction | Lecturer | Email and in-app |

---

## 3.8 Open flow questions

| # | Question | Owner |
|---|---|---|
| F1 | Does an appeal clock pause while more information is requested? | Academic regulations office |
| F2 | Can a lecturer withdraw a grade sheet after submission? | Examinations office |
| F3 | Who may issue a transcript, and does it need a second approval? | Registry |

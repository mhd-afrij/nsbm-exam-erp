# 4. UI/UX Design Brief

**Product:** NSBM Exam & Grading ERP
**Version:** 0.1 (draft, 2027-01-01)

---

## 4.1 Design direction

The interface is a calm, dense administration tool. It is used for long sessions by staff who check many records. It keeps the prototype's blue-to-green brand, removes the low-contrast text, and replaces placeholder numbers with real data.

Three words guide every choice: **clear**, **exact**, **calm**.

- **Clear:** the next action is always visible.
- **Exact:** numbers, dates and statuses are shown in full, with units.
- **Calm:** no decoration that does not carry meaning.

---

## 4.2 Colour

Colours below were sampled by eye from the prototype screenshots. They are a starting point. The university brand guide replaces them before build.

| Token | Value (approximate) | Use |
|---|---|---|
| brand-primary | #1B5FA8 | Header, primary buttons, links |
| brand-accent | #7CC242 | Gradient end, success highlights |
| surface | #F4F7FB | Page background |
| card | #FFFFFF | Cards and tables |
| text-primary | #1A2433 | Body text; at least 4.5:1 on white |
| text-secondary | #4B5B70 | Captions and helper text |
| status-approved | #1E7B3A | Approved and published badges |
| status-review | #B7791F | Under review and pending badges |
| status-rejected | #B42318 | Rejected and error badges |
| status-submitted | #2563EB | Submitted and information badges |
| status-verified | #7C3AED | Verified badges |
| focus-ring | #2563EB, 2 px | Keyboard focus on every control |

**Rules**

- Colour never carries meaning alone. Every status badge has a text label and an icon.
- The prototype's white text on light green fails contrast. Use dark text on the light end of any gradient.
- Gradients appear only in the header band and the sidebar. Content areas are flat.

---

## 4.3 Typography

- One sans-serif family throughout, such as Inter.
- Sizes:

| Style | Size | Weight | Use |
|---|---|---|---|
| Page title | 24 px | 600 | One per screen |
| Section title | 18 px | 600 | Card and section headings |
| Body | 14 px | 400 | Most text |
| Table text | 13 px | 400 | Dense tables |
| Helper text | 12 px | 400 | Hints and captions |

- Line height: 1.5 for body, 1.3 for headings.
- Numbers in tables use tabular figures so columns align.

---

## 4.4 Spacing, shape and elevation

- Spacing on an 8 px grid: 4, 8, 12, 16, 24, 32, 48 px.
- Cards: 16 px padding, 12 px corner radius, 1 px border in light grey. Shadow: none or very light.
- Buttons and inputs: 8 px corner radius. Input height 36 px. Button height 36 px; large buttons 44 px.
- Focus ring: 2 px solid focus-ring colour, offset 2 px.

---

## 4.5 Layout

### Shell

- Top bar (64 px): logo and system name on the left; breadcrumbs; global search; notification bell; profile menu on the right.
- Sidebar (256 px open, 72 px icons only when collapsed). The state is remembered per user.
- Content area: maximum width 1440 px, centred on very wide screens.
- Footer: university contact details and quick links, as in the prototype, corrected for spelling.

### Page pattern

1. Page title and one-line description.
2. Primary action at top right (for example "Create schedule", "Publish results").
3. Summary metrics in a row of up to four cards.
4. Filters above the table.
5. Data table or content below.

---

## 4.6 Components

| Component | Rules |
|---|---|
| Status badge | Text, colour and icon. Same label everywhere the status appears |
| Metric card | Muted label above, large number below. Number uses the same precision everywhere |
| Data table | Sticky header. Server-side paging, 25 rows per page. Sortable columns. Row action menu on the right |
| Advanced filter | Applied filters shown as removable chips. "Clear all" link |
| Approval timeline | Each step shows the actor, role and date. Current step highlighted. Pending steps greyed |
| Checklist | Each item shows pass or fail. Failed items link to the fixing screen |
| Modal | For short forms. Focus trapped inside. Escape closes it |
| Confirmation dialog | For approvals, publication, deletion and corrections. Names the action and its consequence. The confirm button is labelled with the action, never "OK" |
| Toast | Success and error messages. Success disappears after 4 seconds. Errors stay until dismissed |
| Inline error | Beside the field. Explains what to fix in plain words |
| PDF preview | Side drawer with page navigation and a download button |
| Calendar | Month, week and day views. Day view is the default below 768 px |
| Empty state | Short sentence, and one action if the user holds the permission |
| Loading state | Skeleton rows in tables; spinner only in buttons |

---

## 4.7 Responsive rules

| Width | Layout |
|---|---|
| 1280 px and up | Sidebar open; all table columns visible |
| 1024 to 1279 px | Sidebar closed by default; less important columns hidden |
| 768 to 1023 px | Sidebar becomes an overlay. Wide tables scroll sideways inside their card |
| 360 to 767 px | Bottom navigation for the four most used screens; the rest under a menu. Tables become stacked cards |

Touch targets are at least 44 by 44 px on small screens.

---

## 4.8 Accessibility

- Target: WCAG 2.2 AA on every screen.
- Every control can be reached and used with the keyboard. Tab order follows the visual order.
- Every input has a visible label. Placeholder text is not a label.
- Errors are announced to screen readers and linked to their field.
- Animations respect the reduced-motion setting.
- Tables have headers linked to their cells.
- Dates and numbers are read out in full, for example "25 October 2025".

---

## 4.9 Content and writing

- Sentence case for all headings and labels.
- Button labels are verbs: "Save draft", "Submit for approval", "Publish results".
- Dates: `25 Oct 2025`. Times: `9:00 AM`.
- GPA shows two decimals. Percentages show one decimal. Counts show thousands separators (2,847).
- One term per concept across all screens. For example, "Exam schedule" everywhere.
- Errors say what happened and what to do next. Avoid codes and jargon.

---

## 4.10 Prototype corrections

The prototype screens must not be copied as they are. These items must be fixed or removed:

| Location | Issue | Correction |
|---|---|---|
| Landing page | "Steam line" | "Streamline" |
| Landing page | Average GPA shown as 10; all counters at zero | Remove placeholders; show real values or the empty state |
| Quick links (all screens) | "Exam Schudule" | "Exam schedule" |
| Sidebar | "Managment", "Conducct" | "Management", "Conduct" |
| Header | "Studets" | "Students" |
| Results table | "Grade Ponits" | "Grade points" |
| Results summary | "1 courses" | "1 course" (use the plural rule) |
| Sign-in page | "Don't have in account?", "Forget password ?" | "Don't have an account?", "Forgot password?" |
| Appeal form | "I belive" | Spelling check on every text field |
| Footer | "HomagamaColombo" (missing space) | "Homagama, Colombo" |
| Registration | Seat counts shown as "45/720" in some cards | Confirm the seat count and correct it |

---

## 4.11 Screens to design

The first design pass covers these screens in order. Each needs loading, empty, error and ready states.

1. Sign-in, MFA and password reset
2. Head dashboard
3. Student dashboard
4. Exam schedule list and schedule wizard
5. Registration portal (student) and registration administration
6. Paper management and paper review
7. Marks entry and grade verification
8. Appeals (student) and appeals review
9. Results publication and checklist
10. Transcripts
11. Past papers
12. Reports
13. Settings and audit log

Halls, invigilation and the mobile layouts follow after the first pass.

---

## 4.12 Open design questions

| # | Question | Owner |
|---|---|---|
| D1 | Is the brand colour set final? | University communications |
| D2 | Which logo version is used on the sign-in page? | University communications |
| D3 | Is a dark mode required? | Head of Examinations |

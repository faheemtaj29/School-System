# Gap Actions & Implementation Roadmap

## Local verification and access update (2026-11-13)

### Result card print pagination

- The final result card used a 274 mm portrait minimum height even when its A4 page switched to landscape (about 190 mm printable height after margins). Print CSS now sets separate portrait and landscape card heights, with compact spacing when a card has more than 12 subjects. This applies to term result cards and annual final cards. TypeScript and targeted lint passed; a signed-in browser print preview with real school records remains the final visual check.
- The supplied `print all card.pdf` confirms a second, separate Reports-page cause: 14 result cards were printed across 28 landscape pages, with signatures alone on every even page. `printSection` inferred landscape from the width of the card collection. The Reports page now explicitly prints all cards and individual cards in A4 portrait, where the card height and signatures fit on the same sheet.

### School WhatsApp sender and PDF attachments

- The school's phone in Settings → School Profile is now the single configured WhatsApp sender number for the Twilio channel. Twilio must separately approve/register that number; saving a phone number alone cannot make WhatsApp send from it. Manual click-to-chat still uses the staff member's WhatsApp account.
- Parent Messages accepts an optional PDF up to 5 MB. With Twilio WhatsApp, the app sends the text and then the PDF as media. The uploaded file is stored in MongoDB behind a random link and expires after 48 hours. Automatic media delivery requires `PUBLIC_BASE_URL` to be the school's reachable HTTPS address; localhost cannot be fetched by Twilio. Other SMS/HTTP gateways remain text-only. Manual WhatsApp requires staff to attach the PDF in the opened chat.
- No live gateway message or school phone registration was performed during implementation. Verify sender approval, public URL reachability and an actual test delivery before using PDF messages with parents.

- The existing MongoDB connection answered a read-only ping for database `school-system`: 74 collections exist, including users, students and fees. This confirms connectivity, not that every record or transaction flow has been reconciled. Application data stays in MongoDB; a GitHub push only uploads committed code, not the database.
- The local checkout still has uncommitted work and is not automatically pushed to GitHub. The last local commit matched the remote main branch at the time of inspection. Review and commit the current mixed changes before any push.
- Added owner-managed Accounts, Admissions and Front Desk staff logins with stored password hashes, editable roles and permissions. Existing school staff/teacher/student/parent accounts continue through their current portals. A disabled login or role is rejected on the next request. API routes that have not been explicitly mapped to a custom permission deny custom-role users.
- The sidebar now keeps every navigation group inside an independently scrollable panel, wraps long section and item labels, and retains the theme accent for headings, icons and selected links. Narrow screens keep the drawer behavior.
- Remaining access review: test the new roles with real owner and staff sign-ins; inspect all accounting views for read-only controls, especially direct print pages and non-CRUD actions. Complete an authenticated admissions and fee-posting walkthrough before treating the role map as production-ready.
- The production build and TypeScript checks passed. The refreshed app started at `http://127.0.0.1:3003`; `/login` returned 200, protected pages redirected to login, and protected APIs returned 401 without a session. These checks do not replace authenticated role testing. Targeted ESLint reported two existing React effect warnings in the Fees and Students pages and no errors.
- During access review, the general settings response was found to include messaging gateway configuration. Non-admin responses now omit that configuration and stored campus logo data; administrators retain the full settings response.


This file lists the missing gaps identified during the architecture review and a prioritized action plan to close them with minimal duplication. Each action is expressed as a small, implementable task so we can work module-by-module.

Priority order (initial sprint)
1. Core SIS + Admissions MVP
   - Ensure `Student`, `Admission`, `Enrollment`, `Course`, `Branch` models are consistent.
   - Wire `Admission` into the `workflow` engine for application approvals.
   - Add APIs for application submission, status, and admin review.
2. Fees + Accounting core
   - Verify `Fee` and `LedgerEntry` models; implement fee invoice creation + ledger posting.
   - Implement basic receipts and outstanding balance API.
3. Authentication, Roles & RBAC
   - Ensure `User` model and roles map to permissions; add role-based middleware for APIs.
4. Workflow engine hardening
   - Persist workflow instances (use `WorkflowInstance` model), add step executors and notifications.
5. Custom fields & dynamic forms
   - Expose `CustomField` definitions API and attach JSONB payload storage for entity custom data.
6. Module loader + registration
   - Register existing modules with `moduleLoader` and initialize on app start (or at first DB connect).
7. Background jobs & notifications
   - Add job queue (Bull + Redis) scaffold and a notification service for emails/SMS.
8. Reporting / BI pipeline (event stream)
   - Add an event emitter for domain events; create ETL plan for OLAP store.

Lower priority / later sprints
- LMS features (content, assignments, quizzes)
- Timetable & automatic generator
- Payroll, Tax rules, Payslips
- Inventory, Library, Transport, Hostel modules (plug into platform core)
- AI Layer microservices

Concrete first commit tasks (I'll implement next)
- Create `ARCHITECTURE/GAP_ACTIONS.md` (this file).
- Wire `Admission` model to `workflowEngine` by adding a small service which starts a workflow when an admission is created. (non-breaking, uses existing models)

If this looks good I will implement the admission → workflow wiring as the next PR/change.

---

## Status update (2026-11-11)

Review against the code found that most roadmap items are already implemented for real
(persisted in MongoDB) in `src/backend/services/platform.service.ts`:

- Workflow definitions/instances, multi-step approvals, audit trail, `ADMISSION`, `LEAVE`
  and `FEE_WAIVER` workflows syncing back to their subjects.
- Custom field definitions (`CustomField` model + API under `/api/platform`).

`src/backend/lib/{branch,customFields,workflowEngine,moduleLoader}.ts` are early in-memory
prototypes that nothing imports. They are now lint-clean but should be deleted or replaced
by the persisted services above.

Still open: background job queue + notifications (item 7), domain event emitter / BI
pipeline (item 8), module loader registration (item 6), and shared (Redis) rate limiting
if the app runs on more than one instance.

Added since: login rate limiting (10 attempts / 15 min per IP + email) and a production
check that rejects a weak `JWT_SECRET`.

## Focused audit, 2026-11-12

- Admissions now requires a verified applicant account, photo, and class/course selection. The applicant sees the server-calculated fee heads before submitting. Submission stores an application challan with the current fee and tax snapshot; enrollment links it to a fee voucher. An unavailable messaging gateway has an office verification route, with codes shown only to authorized administrators.
- Admission status and deletion now protect enrolled/student-linked applications. Enrollment claims the application before creating a student, and voucher deletion/update cannot silently detach or change the admission fee snapshot. The separate admission due-days setting is used for application challans.
- Student transfer certificates mark students inactive while retaining their records. The Students screen now starts with the active filter; inactive students remain searchable through status filters. Exam roll numbers are generated per term/date sheet and saved with the schedule. Historical final results include students referenced by saved marks or roll numbers, including inactive students.
- The class result register has more vertical working space. Saving a date sheet now issues missing term roll numbers automatically from 1001, retaining any numbers already issued; the manual numbering screen remains available. A full authenticated applicant-to-payment-to-portal browser test remains outstanding; no live payment or real applicant data was created during this audit.
- Career application signup, CV upload, interview workflow, and applicant tracking are not present in the website navigation or HR module yet. Student applicant access after signup is currently an admission form, not a fee-gated student profile. Those are separate workflows and must be designed around enrollment, fee status, and role permissions before enabling them.
- Local network/domain access and production security still require deployment checks: server binding, reverse proxy/TLS, secure cookies, database backups, and an authenticated role/API review. Localhost checks alone do not establish public access readiness.
- A separate local preview ran at `http://localhost:3001` using webpack and an isolated build directory because port 3000 and the default Next build lock were already in use. The admissions page returned 200, the applicant API returned 200, and the admission fee quote denied an unauthenticated request with 401. TypeScript and targeted ESLint completed successfully (the Students page retains an existing effect warning).

## Session record retention, 2026-11-13

- An academic session now cannot be deleted while classes, exam terms/date sheets, admissions, or semester registrations refer to its academic year. Classes with students, attendance, exams, marks, homework, notices, or timetable rows cannot be deleted from normal class management.
- A student's normal Delete is blocked when linked admission, fee, attendance, exam, roll-slip, semester, or other activity exists; the UI directs staff to Strike off / Leaving so the profile remains archived. The dedicated seed-data reset remains separate.
- Legacy result cards and batch reports now include students found in saved exam results even after promotion or leaving. Closed-term roll slips reprint the issued student list instead of relying on current active enrollment. Term marks/results already stored per academic year and include historical roll/mark references.
- Remaining schema gap: fee vouchers, payroll, accounting entries, and inventory transactions carry dates but no universal academic-session ID. A full per-session financial archive needs year attribution/backfill and filtered reports; dates alone are not a reliable substitute for school session boundaries. The app should not claim that every module is fully session-scoped yet.

## Financial statements and fee subledgers, 2026-11-13

- Income statement and balance sheet already calculate from posted double-entry vouchers and group by COA head. Their print button previously printed the whole admin content container. Dedicated A4 print pages now render only the selected statement, period, campus and school letterhead, including a balance check on the balance sheet.
- Voucher numbers, student admission numbers and employee IDs already have automatic numbering services. Fee heads in Settings and class structures already create COA accounts, and collected fees split revenue across those accounts. Fee creation and bulk generation now also register newly used heads immediately, before collection.
- Student profile and printable fee ledger already show charges as debits, payments/concessions as credits, and a running balance. This is a fee subledger, not yet an account-by-account student receivables ledger in the general ledger.
- **Accounting gap:** issuing an unpaid challan does not post Dr Student Receivables / Cr fee-head income; collection currently posts Dr Cash/Bank / Cr fee-head income. Moving to accrual posting requires per-student receivable identity, discounts, tax and reversal rules, and migration of historical payment vouchers. Simply adding a second posting would double-count income. Implement an audited migration and reconciliation before changing live posting logic.
- Suggested next controls: stable challan numbers, a head-wise student fee statement with explicit payment allocation, drill-through from the COA account to its source challan/receipt, and a month-end check that fee subledger totals equal the receivable control account. Add a financial-year or academic-session tag to each financial transaction before declaring reports fully session-scoped.

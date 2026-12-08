# Sabaq School system map

**Baseline** · Sabaq v0.3.9 production (release commit 23f21b3), reviewed against the local checkout on 5 December 2026. The diagrams trace source relationships. Use the verification table below when an end-to-end check is needed.

**Start here** · Pick a module in the first graph. Find the URL, handler, service or collection in the [generated source inventory](SYSTEM-INDEX.md). Use the domain graph and source links to follow the records it reads or changes. Search the inventory by URL, file name or Mongoose model name.

Solid arrows show existing source paths. Dashed arrows show local candidate or planned paths and carry a status label.

## 1. Whole system

~~~mermaid
flowchart LR
  Public["Public website<br/>Admissions, careers, downloads"]
  Roles["Owner, admin, teacher,<br/>student, parent and operational roles"]
  Setup["School setup<br/>Branches, sessions, classes, sections, subjects and programs"]
  People["School records<br/>Students, guardians, teachers and staff"]
  Academics["Academics and exams<br/>Assessment, attendance, results and documents"]
  Learning["Learning<br/>Interactive lessons, distance learning and homework"]
  Fees["Fees and family payments"]
  HR["HR, staff leave and payroll"]
  Stock["Inventory and stock movements"]
  Finance["Accounting, vouchers and financial statements"]
  Campus["Campus operations<br/>Library, timetable and campus services"]
  Office["Front desk, website and hiring"]
  Portal["Student and parent portal"]
  Reports["Dashboards, reports, approvals and history"]
  Comms["Notices, chat, email and WhatsApp"]
  Platform["Settings, access roles, AI controls and software updates"]
  Public --> Office
  Office --> People
  Roles --> People
  Roles --> Portal
  Roles --> Platform
  Setup --> People
  Setup --> Campus
  Setup --> Academics
  People --> Academics
  People --> Learning
  People --> Fees
  People --> HR
  Academics --> Portal
  Learning --> Portal
  Fees --> Portal
  Comms --> Portal
  Fees --> Finance
  HR --> Finance
  Stock --> Finance
  Finance --> Reports
  Academics --> Reports
  Campus --> Reports
~~~

| Area | Entry points | Source to follow |
| --- | --- | --- |
| Home, operational overview and history | /dashboard, /reports, /approvals, /history, /content-history | [Dashboard](src/backend/services/dashboard.service.ts), [Reports](src/backend/services/reports.service.ts), [Workflow engine](src/backend/lib/workflowEngine.ts), [History](src/backend/services/history.service.ts) |
| School structure | /classes, /subjects, /programs, /settings | [Class and placement](src/backend/models/Class.ts), [Academic session](src/backend/models/AcademicSession.ts), [Programs](src/backend/services/program.service.ts), [Semester registrations](src/backend/models/SemesterRegistration.ts), [Setup history](src/backend/lib/setupHistory.ts) |
| Admissions, student records and promotion | /students, /classes, /frontdesk and the public admission form | [Admission applicants](src/backend/services/admissionApplicant.service.ts), [Student](src/backend/models/Student.ts), [Student services](src/backend/services/student.service.ts), [Student profile](src/backend/services/studentProfile.service.ts), [Imports](src/backend/services/studentImport.service.ts) |
| Staff, teacher self-service and hiring | /teachers, /teachers/me, /staff, /hr, /careers-admin | [Teacher](src/backend/services/teacher.service.ts), [Staff](src/backend/services/staff.service.ts), [HR](src/backend/services/hr.service.ts), [Public website and careers](src/backend/services/site.service.ts) |
| Attendance, exams and academics | /attendance, /exams, /academics and their print routes | [Attendance](src/backend/services/attendance.service.ts), [Student leave](src/backend/services/studentLeave.service.ts), [Exam Center](src/backend/services/examCenter.service.ts), [Exam workflow](src/backend/services/examWorkflow.service.ts), [Academic artifacts](src/backend/models/AcademicArtifact.ts) |
| Learning and families | /visual-lessons, /distance-learning, /homework, /portal | [Course, syllabus, visual lesson and question models](src/backend/models/ELearning.ts), [Homework](src/backend/services/homework.service.ts), [Progress](src/backend/models/LearningProgress.ts), [Mastery](src/backend/services/mastery.service.ts) |
| Finance and reporting | /fees, /accounting, /inventory, /reports | [Fees](src/backend/models/Fee.ts), [Accounting](src/backend/models/Accounting.ts), [Inventory](src/backend/models/Inventory.ts), [Reconciliation](src/backend/services/operationsReconciliation.service.ts) |
| Campus and office | /campus, /frontdesk, /website | [Campus services](src/backend/services/campus.service.ts), [Library](src/backend/services/library.service.ts), [Timetable](src/backend/services/timetable.service.ts), [Front desk](src/backend/services/frontdesk.service.ts) |
| Communication and documents | /notices, /messages, /chat, /portal and print routes | [Notices](src/backend/services/notice.service.ts), [Messaging](src/backend/services/messaging.service.ts), [Chat](src/backend/services/chat.service.ts), [Document delivery](src/backend/controllers/documentSend.controller.ts) |
| Platform and maintenance | /account, /settings, /roles, /ai-control, /release-history, /help | [Platform](src/backend/services/platform.service.ts), [Settings](src/backend/services/settings.service.ts), [Roles](src/backend/services/accessRole.service.ts), [AI](src/backend/services/ai.service.ts), [Release process](RELEASING.md) |

## 2. Request, access and data boundaries

~~~mermaid
flowchart LR
  Page["App Router pages<br/>App, site, portal and print"]
  Proxy["Proxy<br/>Redirect and route gates"]
  Shell["AppShell<br/>Module navigation by permission"]
  Api["App Router HTTP handler"]
  Auth["Session and live access rules"]
  Scope["Branch and record ownership<br/>Student, guardian or teacher"]
  Logic["Controller or inline handler<br/>Input validation and service calls"]
  DB["Mongoose models and MongoDB"]
  History["Audit and workflow-specific history"]
  Page --> Proxy
  Proxy --> Shell
  Page --> Api
  Api --> Auth --> Scope --> Logic --> DB
  Logic --> History
~~~

- [AppShell](src/components/AppShell.tsx) controls navigation visibility. For access decisions start at [proxy](src/proxy.ts), then check the [HTTP session and permission helpers](src/backend/lib/http.ts), [live roles](src/backend/services/accessRole.service.ts) and the requested handler. Public endpoints use their own validation and access rules.
- [Portal identity](src/backend/lib/portal.ts) resolves the signed-in student, assigned teacher or guardian’s linked children. [Branch scoping](src/backend/lib/branch.ts) is applied by individual handlers and services. A branch assignment on one record does not prove every downstream report uses it.
- Schema references and business joins both matter. Check the actual query keys before moving a record. Student, class, section, academic session, course, enrollment and branch carry different scopes. [Source inventory](SYSTEM-INDEX.md)
- [Audit logging](src/backend/lib/audit.ts), [setup revisions](src/backend/models/SetupRevision.ts) and [history service](src/backend/services/history.service.ts) are separate evidence sources. For any workflow, find its writer and the history view that reads the resulting event.

## 3. Academic, learning and exam records

~~~mermaid
flowchart LR
  Places["Student placement<br/>Class, section and session"]
  Staff["Teacher assignments and access"]
  Syllabus["Class and subject syllabus<br/>Topics, visual lessons and questions"]
  Packs["Bundled visual lesson packs"]
  Drafts["Local chapter draft generation"]
  Courses["Course and enrollment"]
  Delivery["Lectures and materials"]
  Quiz["Quiz and attempt"]
  Homework["Homework and graded submissions"]
  Progress["Progress and quiz mastery"]
  Portal["Student dashboard and parent weekly summary"]
  Assistant["School AI assistant and controls"]
  AIDrafts["Planned teacher-reviewed AI drafts"]
  Leave["Approved student leave"]
  Attend["Attendance and excused days"]
  Schedule["Exam datesheet and roll slips"]
  Paper["Academic online paper and review"]
  Grade["Official exam marks and results"]
  Docs["Result card and exam PDFs"]
  Places --> Syllabus
  Places --> Courses
  Places --> Attend
  Places --> Schedule
  Staff --> Syllabus
  Staff --> Courses
  Staff --> Homework
  Packs --> Syllabus
  Syllabus -. local draft workflow .-> Drafts
  Courses --> Delivery
  Courses --> Quiz
  Delivery --> Homework
  Delivery --> Progress
  Syllabus --> Progress
  Quiz --> Progress
  Homework --> Portal
  Progress --> Portal
  Staff --> Assistant
  Assistant -. planned gated workflow .-> AIDrafts
  Leave --> Attend
  Schedule --> Grade
  Paper -->|Reviewed posting| Grade
  Quiz -. local preview and teacher save .-> Grade
  Grade --> Docs
  Grade --> Portal
~~~

| Handoff | Owner and duplicate check |
| --- | --- |
| Admission → placement and roll number | Student create and promotion use the [student service](src/backend/services/student.service.ts). Check placement history and selected-student promotion there. Verify auto/manual roll number behavior on create separately from edit. |
| Student leave → attendance | The [attendance page](<src/app/(app)/attendance/page.tsx>) reads approved [student leave](src/backend/services/studentLeave.service.ts) for the selected date and proposes Excused for the applicable rows. [Attendance service](src/backend/services/attendance.service.ts) stores the sheet. Staff leave is under HR and uses separate records. |
| Academics → official exam schedule | Follow the Exam Center from /academics to /exams. In the local candidate, Term Setup is the only term form and the four Exam Center steps share one working term. The schedules, roll slips, marks and results use [Exam Center](src/backend/services/examCenter.service.ts) and [Exam workflow](src/backend/models/ExamWorkflow.ts). Results History uses one derived row per official source. The [migration](migrations/20261205_001_unique_exam_result_sources.cjs) archives earlier duplicate copies and enforces the source identity. |
| Reviewed online paper → official marks | [Artifacts API](src/app/api/academics/artifacts/route.ts) owns the handoff with a source key derived from the online paper. Trace results from the existing exam workflow before adding another writer. |
| Distance Learning quiz → official component | In the local candidate, [Marks Entry](src/components/exams/ExamCenter.tsx) previews eligible attempts for an explicit term, class, subject and component. Applying the preview fills empty cells. The regular Marks Entry save uses the existing register and correction workflow. |
| Teacher → learner → parent | [Distance Learning](src/backend/services/elearning.service.ts) owns courses and enrolled resources. [Progress API](src/app/api/portal/learning/progress/route.ts) checks access to the resource. [Mastery](src/backend/services/mastery.service.ts) derives quiz indicators and weekly summaries. |
| One assignment across learning views | [Homework](src/backend/models/Homework.ts) carries optional course and lecture associations plus submissions. The local Homework screen derives the grading queue from those records. [My Learning](src/app/api/portal/learning/route.ts) links the selected learner's outstanding due work to the same records, and the sample project brief uses the same assignment form. Check assignment identity, allowed attempts and grading in the same service when adding a new view. |
| Topic picker → lesson pack | Check the [lesson page](<src/app/(app)/visual-lessons/page.tsx>), [topics API](src/app/api/learning/topics/route.ts), [syllabus, visual lesson and question models](src/backend/models/ELearning.ts) and [pack inventory](release/LESSON-INVENTORY.md). Source contains eight English-language starter packs with 40 lessons across several subjects and levels; that is not proof of active-school or approved coverage. The latest authenticated 3002 Academics session lists 54 class options and 181 saved 2026–27 syllabuses across 38 populated class labels and 40 subjects; two syllabus refs lack a class. All 1,036 units are pending, and approval/reviewer metadata is absent. The coverage endpoint's null dereference is fixed in the next-release working tree but is not installed. |
| AI assistance → lesson content | [Assistant service](src/backend/services/assistant.service.ts) and [AI controls](<src/app/(app)/ai-control/page.tsx>) are existing entry points. Teacher-reviewed drafts from approved school content are in the [learning scope](docs/SABAQ-LEARNING-SCOPE.md). |

## 4. Finance, inventory and branch reporting

~~~mermaid
flowchart LR
  ClassFee["Class fee setup and monthly generation"]
  Due["Student dues and fee ledger"]
  Family["Family payment and child allocations"]
  Advance["Explicit advance"]
  Shortcuts["Cash and bank receive screens<br/>Student fee shortcut"]
  Receipt["Fees-owned receipt"]
  Payroll["Payroll setup, monthly drafts and payslips"]
  Stock["Posted inventory voucher and stock movement"]
  Posting["Linked accounting vouchers and ledger entries"]
  General["General ledger, statements, receivables and reports"]
  Branch["Branch on operational transactions"]
  Openings["Local branch opening balances"]
  Filters["Local fees report dropdowns"]
  Bills["Planned recurring fixed bill drafts"]
  ClassFee --> Due
  Due --> Family
  Family --> Receipt
  Family --> Advance
  Shortcuts --> Receipt
  Receipt -->|fee receipt source| Posting
  Payroll -->|paid payslip source| Posting
  Stock -->|posted inventory source| Posting
  Branch --> Posting --> General
  Branch -. local candidate .-> Openings
  Openings -. local candidate .-> General
  Due -. local candidate .-> Filters
  Bills -. planned review and posting .-> Posting
~~~

| Handoff | Owner and reconciliation check |
| --- | --- |
| Monthly generation | [Fee billing](src/backend/services/feeBilling.service.ts) applies class fee rules to student dues. [HR](src/backend/services/hr.service.ts) generates payroll drafts and handles paid payslips. Verify the billing or pay period and branch before repeat generation. |
| Family payment and advance | [Fee service](src/backend/services/fee.service.ts) applies payment to dues and maintains child allocations and receipts. Confirm posted totals equal the allocated amounts plus any explicit advance, and trace each child separately. |
| Cash or bank receipt for fees | The student fee shortcut on [Accounting](<src/app/(app)/accounting/page.tsx>) enters the fees workflow. Student Fee Ledger links also exist in Party Ledger and receivables. Follow the linked posting back to its fee receipt before changing voucher entry behavior. |
| Payroll and inventory to accounting | [HR](src/backend/services/hr.service.ts), [Inventory](src/backend/services/inventory.service.ts) and [Accounting](src/backend/services/accounting.service.ts) own linked posting. Compare source identities and posting state before retrying, editing or reversing a financial document. |
| Branch statements and fees reports | Trace voucher and opening-balance scoping in [Accounting](src/backend/services/accounting.service.ts) separately from [general reports](src/backend/services/reports.service.ts). Production has branch-tagged vouchers. Fee report dropdowns and per-branch openings are local candidates. Validate branch totals and consolidated totals on the same date range before calling a report branch-complete. |
| Partner accounts | Follow partner and equity postings through the [Chart of Accounts and financial reports](src/backend/services/accounting.service.ts). Whether partner profit/share appears correctly end-to-end is open in this map. |

## 5. Documents, external delivery and operational links

~~~mermaid
flowchart LR
  Public["Public forms<br/>Admissions and vacancies"]
  Review["Office or careers review"]
  People["Student or staff workflow"]
  Timetable["Campus timetable"]
  Library["Campus library"]
  Records["School people and placement"]
  Document["Print output or attached document"]
  Send["Document send and messaging controls"]
  Provider["Email or WhatsApp provider"]
  Recipient["Authorized recipient"]
  Notice["Notices and internal chat"]
  Public --> Review --> People
  Records --> Timetable
  Records --> Library
  Document --> Send --> Provider --> Recipient
  Notice --> Recipient
~~~

- Start with [Document Send](src/backend/controllers/documentSend.controller.ts), [PDF generation](src/backend/lib/pdf.ts), [private attachment records](src/backend/models/MessageAttachment.ts) and [Messaging](src/backend/services/messaging.service.ts). Trace document source, recipient, provider capability and send history separately. Verify file delivery on the actual configured channel when checking an attachment format.
- Start library and timetable navigation inside /campus. Follow [Library](src/backend/services/library.service.ts), [Timetable](src/backend/services/timetable.service.ts) and the [campus models](src/backend/models/CampusModules.ts) before adding another entry point. Site and careers use [Site](src/backend/models/Site.ts) and the [site service](src/backend/services/site.service.ts).
- For theme and layout audits, follow [AppShell](src/components/AppShell.tsx), the route’s layout and the actual public/print entry file listed in the [inventory](SYSTEM-INDEX.md). Shared settings are in [Settings](src/backend/models/Settings.ts).

## 6. Windows build, update and recovery

~~~mermaid
flowchart LR
  Source["Repository version and tag"]
  Stage["Staged app and clean package smoke check"]
  Publish["Signed GitHub release<br/>Manifest, signature and ZIP"]
  DDrive["Release archive<br/>Installer, source ZIP and signed assets"]
  Settings["Software Updates screen and API"]
  Maint["Sabaq School Maintenance task"]
  Verify["Download, verify and stage"]
  Rollout["Data backup, migrations and activation"]
  Health["Health and active version"]
  Restore["Rollback or restore"]
  Source --> Stage --> Publish
  Publish --> DDrive
  Publish --> Maint
  Settings --> Maint
  Maint --> Verify --> Rollout --> Health
  Health -->|Activation failure| Restore
~~~

- Build, check and publish from [RELEASING.md](RELEASING.md). Start with the [publisher](deploy/windows/Publish-Release.ps1), [artifact export](deploy/windows/Save-ReleaseArtifacts.ps1) and [installed release check](deploy/windows/Test-InstalledRelease.ps1). The D: release archive and the installed runtime are outside the checkout.
- Update triggers and status come through the [Settings API](src/app/api/settings/software-updates/route.ts) and [Software Updates UI](src/components/settings/SoftwareUpdates.tsx). [Maintenance](release/runtime/scripts/windows/backup-runtime/maintenance.ps1) and the [update script](release/runtime/scripts/windows/backup-runtime/update.ps1) run independently of the app. For progress problems compare the status stage, maintenance logs and active version pointer. A displayed percentage alone cannot confirm installation.
- The active version pointer, signed asset names and persistent data location are in [UPDATE-ENGINE.md](UPDATE-ENGINE.md). [Migrations and Windows scripts](SYSTEM-INDEX.md) are indexed by filename. Test fresh install, upgrade with preserved data and rollback against the runtime shipped to schools.

## Verification and release planning

| Area | Evidence or next check |
| --- | --- |
| Production baseline | v0.3.9 installed. Use the current installed version and published release when updating this baseline. |
| Learning coverage | [Release scope](docs/RELEASE-SCOPE.md) records the packaged Admin → Teacher → Student → Parent walkthrough. The [workflow audit](docs/SABAQ-LEARNING-WORKFLOW-AUDIT.md) compares Khan Academy and Virtual University. The [integrated scope](docs/SABAQ-LEARNING-SCOPE.md) defines planned upgrades and acceptance criteria. |
| Local candidates | Syllabus-driven lesson drafts and branch reporting/opening balances are visible in local source. Verify each in the development checkout, record the result and link the release before marking it installed here. |
| Finance, permissions, documents and operations | Source traced. Record live acceptance by role and branch, including the generated record or report and screenshot, before treating a workflow as verified. |
| Source coverage | The [generated inventory](SYSTEM-INDEX.md) covers entry files, HTTP methods, literal model references, services, components, migrations and Windows scripts. Runtime records, uploaded files and environment settings are checked on the relevant installation. |

When a workflow changes, update its handoff and evidence here. Run the inventory check after adding, moving or changing a route or schema.

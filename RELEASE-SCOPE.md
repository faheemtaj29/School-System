# Follow-up audit and learning scope

Updated 4 December 2026. The immediate release candidate is v0.3.4 and contains the reviewed workspace changes against published v0.3.3. The larger connected-learning and audit work below remains a future backlog; it is not claimed complete or included as finished functionality in v0.3.4.

The owner previously requested a broad connected-learning improvement. Keep its acceptance scope here so it can be implemented and verified in a later release without shipping incomplete work as finished.

## Included existing work

Use published v0.3.3 as the release baseline. Review the pending workspace diff and preserve shipped behavior when assembling v0.3.4.

| Area | Existing work to carry forward and verify |
| --- | --- |
| Access and navigation | Shared page permission checks, matching sidebar destinations and role access |
| Exams | Published teacher date sheets, scoped marks/results, schedule validation, corrections and print workflows |
| Family portal | Linked-child Fees/Reports, scoped transcripts, lesson attempts/progress and weekly-summary work |
| Learning | Interactive player, quiz validation, revision history, mastery implementation and Distance Learning loading/error handling |
| School operations | Attendance review, fee reconciliation, existing-student admission linking and staff/teacher profile field handling |
| Runtime and releases | Updater diagnostics, managed runtime changes, offline cache behavior, package checks, installer and matching source artifacts |

Local typecheck and 43 unit tests passed during the audit. This is evidence for the existing workspace only. The combined candidate needs its own complete verification. Audit/debug files and synthetic records remain local evidence and must be excluded from distributable packages.

## Connected academic process

Admin sets academic session, classes, subjects and courses, assigns teachers, links student/parent accounts and enrolls students. Teacher prepares ordered units and lessons, previews resources and publishes permitted content. Student studies, practices, submits work and receives results. Teacher grades and gives feedback. Parent views linked-child progress, and Admin reviews class/course outcomes.

| Workstream | Required behavior | Acceptance check |
| --- | --- | --- |
| Course structure and enrollment | Session, class/subject mapping, teacher assignment, ordered units/lessons and enrollment status. Existing courses remain usable. | Create a course, assign a teacher and enroll a student. Each role sees the same intended course with its permitted actions. Pending or revoked enrollment has an explicit access state. |
| Student dashboard | My Courses, Continue Learning, upcoming classes, pending assignments/tests, recent feedback and progress. Course selection opens that course and the intended lesson. | Student signs in and opens a pending lesson directly. Reload and a second login retain the saved progress and selected course links. |
| Lecture experience | Ordered lecture list, embedded supported video, live-session schedule and joining, recordings, lesson notes, completion state and next/previous navigation. Unsupported recordings have a clear open-link action. | Play an uploaded recording and a supported hosted recording, open a scheduled session, complete a lesson and verify progress. Playback errors provide recovery. Confirm the behavior for external providers in the actual test environment. |
| Notes and documents | Course/lesson-linked notes, PDF preview and downloads, file metadata and authorized resource access. | Teacher uploads a PDF, enrolled student previews and downloads the same bytes, and an unrelated account is denied. Check missing files and unsupported previews. |
| Assignments | Reuse and extend Homework with course/lesson association, instructions, due date, student text/file submission, submission status, teacher grade and feedback, and permitted resubmission. | Teacher assigns work, student submits it, teacher reviews and publishes feedback, student sees it. Duplicate submission retries and deadline states behave consistently. |
| Quizzes and mock tests | Proper question screen with selectable answers, question navigation, unanswered count, explicit submission, saved attempts and results. Teacher sets pass mark, attempt limit and optional duration, with clear review/answer visibility rules. | Submit a test, verify server-calculated score and pass state, reopen its result and test retry/duplicate-submit behavior. Student cannot read answer keys before authorized review. Timed tests remain correct across refresh. |
| Progress and teacher review | Existing lesson/course progress powers student completion and teacher views. Show unfinished work, scores and feedback with clear denominators. | Compare the dashboard, course page and saved records for one student. Teacher sees only assigned learners and Parent sees only linked children. |
| Official results | Practice/test outcomes are available to teachers. Posting to official results requires an explicit permitted mapping and action using existing exam services. | Repeating an approved post updates the intended result consistently and does not duplicate marks. Historical exam results remain readable. |

## Interactive lesson coverage

Current bundled content has three early-years packs of five lessons each. Pack installation accepts a selected class and assigned subject. Add a catalogue with level, subject, language, coverage, preview, lesson count and installation status.

Planned original starter coverage includes early-years alphabet and counting expansion, primary reading and arithmetic, and upper-primary fractions and introductory science. Publish an exact pack/lesson inventory with the release. Map suitability to the school's existing class/subject catalogue. A complete board textbook syllabus requires an approved coverage map and source material, so the inventory must clearly state the topics included.

Fix repeated answer choices, incorrect question prompts and language labels. Reuse the existing teacher editor, preview, publish and revision restore flow. Install/retry/upgrade must preserve teacher edits and avoid duplicate lessons. Student activities give feedback and retain attempts and completion after login. Multi-question lessons and older single-question content both require compatibility checks.

## Role profiles and permissions

| Role | Required connected experience |
| --- | --- |
| Student | Own profile, class/subjects, attendance, homework/submissions, published exam schedule/results, fee vouchers, interactive lessons, enrolled courses and progress |
| Parent | Linked-child selector with consistent attendance, homework, fees, published results and learning-progress views |
| Teacher | Own profile, assigned classes/subjects/courses, timetable, attendance entry, lesson resources, assignments, test authoring, student review, published exam dates and permitted marks entry, own leave/payslips |
| Office staff | Own profile/leave/payslips and the office workflows allowed by the assigned role, including admissions, fees, visitors, library or inventory |
| Admin | Academic setup, enrollment/account linking, teacher assignment, permission configuration, content publication controls and school-wide review |

Authorization is checked on read, mutation, upload and download endpoints. Role menus follow the same access rules. Switching children, classes or courses must discard stale requests and show correctly scoped data.

## Audit fixes included

- Add a shared bulk email delivery option for parent messages with optional PDF attachments, respecting saved parent email addresses and recording delivery results in the sent log. WhatsApp automatic media still requires a configured Twilio sender and public HTTPS URL; manual click-to-chat requires staff to attach the file in WhatsApp.
- Repair nine broken role/menu destinations and unauthorized teacher list requests.
- Complete teacher published Date Sheet viewing and printing.
- Correct linked-family Fees and Reports entry points.
- Fix Transport billing month validation and verify repeat billing creates no duplicate vouchers.
- Restore public Careers access and verify application-to-office readback.
- Load academic sessions from the correct endpoint and consolidate session editing behavior.
- Correct mobile Classes clipping and affected learning screens with the existing shared controls.
- Reproduce the attendance pagination edge and correct daily headline totals if confirmed.
- Consolidate timetable entry and library circulation workflows after inventorying both APIs and existing records. Preserve historical data through additive, repeatable reconciliation. Route Date Sheet and term-mark writes through their canonical validation/history services after checking existing callers.

## UI and data requirements

Use the existing jade/saffron theme, typography, panels, forms, tables and navigation. Functional additions follow established component patterns. Visual redesign follows DESIGN.md and requires its approved design reference. Capture populated, empty, loading and failed states at desktop and narrow widths for affected flows.

Inspect the existing collections and relationships before adding storage. Reuse courses, lectures, materials, enrollments, quizzes/attempts, homework and lesson progress wherever they fit. New assignment submission or grading records need explicit relationships, indexes and additive migration coverage. Define stable identities for pack lessons and attempts to support retries. Verify concurrent submissions, interrupted uploads, stale edits and repeated migrations where these can affect persisted state.

## Combined release completion gates

1. Reconcile the matching v0.3.0 source archive with the dirty workspace. Review newly included source files and establish the exact candidate commit. Correct the publisher so the next GitHub tag resolves to that commit.
2. Exercise a complete Admin-to-Teacher-to-Student-to-Parent study journey with synthetic accounts, real PDF/video fixtures, submission and grading, and saved-record verification. Exercise a separate unauthorized account for access checks.
3. Complete the listed audit regression checks and affected desktop/mobile screenshots. Record each feature as verified, failed or pending with evidence. A pending core learning step keeps the combined release unfinished.
4. Run repository lint, typecheck, unit checks, packaged tests and relevant dependency/package gates. Verify existing data survives an isolated signed upgrade and migrations can be retried safely.
5. Test slow/interrupted updater downloads, integrity verification and failure recovery. Verify installed version and migration health. If a disposable Windows machine is unavailable, follow AGENTS.md's packaged/isolated-upgrade exception and explicitly record clean-install checks still pending.
6. Build matching signed update files, installer and complete source ZIP. Verify versions, signatures/hashes and the exact source tag. Publish one stable GitHub release and refresh the matching D: artifacts under the standing authorization.

The scope is now consolidated. Implementation status is draft/in progress, and publication awaits completion of the combined release checks.

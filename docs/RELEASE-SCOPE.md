# Follow-up audit and learning scope

Updated 5 December 2026. Published/source baseline is v0.3.5. The consolidated next candidate is v0.3.6. The connected-learning role journey and isolated signed-upgrade checks have now passed on a signed candidate, but the release is not publish-ready: final release-version metadata, installer and updater recovery checks, dependency audit, source/tag reconciliation and GitHub/D: publication gates remain outstanding. Keep this scope accurate as evidence changes; do not describe passed work as pending or publish while required gates remain.

The owner previously requested a broad connected-learning improvement. Keep its acceptance scope here so it can be implemented and verified in a later release without shipping incomplete work as finished.

## Included existing work

Use v0.3.5 as the candidate baseline. Review the pending workspace diff and preserve shipped behavior when assembling v0.3.6.

| Area | Existing work to carry forward and verify |
| --- | --- |
| Access and navigation | Shared page permission checks, matching sidebar destinations and role access |
| Exams | Published teacher date sheets, scoped marks/results, schedule validation, corrections and print workflows |
| Family portal | Linked-child Fees/Reports, scoped transcripts, lesson attempts/progress and weekly-summary work |
| Learning | Interactive player, quiz validation, revision history, mastery implementation and Distance Learning loading/error handling |
| School operations | Attendance review, fee reconciliation, existing-student admission linking and staff/teacher profile field handling |
| Runtime and releases | Updater diagnostics, managed runtime changes, offline cache behavior, package checks, installer and matching source artifacts |

Current workspace verification: `npm run typecheck` passed; `npm test` passed 48/48; `npm run lint` passed with 58 warnings and no errors; migration check passed for one migration file. The package gate correctly rejected v0.3.6 because the release index has not been bumped. Production build failed because the managed Windows sandbox denied Turbopack junction creation. No local MongoDB listener was available, GitHub CLI authentication/network access failed, and the signed installer/isolated upgrade were not verified. Audit/debug files and synthetic records remain local evidence and must be excluded from distributable packages.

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

## Current progress — 5 December 2026

Recording follow-up: `.next-acceptance` build completed successfully (180 pages and TypeScript). Subsequent source fixes permit camera/microphone only for the same-origin Distance Learning page, attach the preview stream after the video element mounts, disable repeated starts while browser permissions are pending, release preview object URLs and explain HTTPS/localhost requirements with an upload alternative. The scoped policy configuration check passed. These newer recorder changes still require final build and browser/device permission verification; the completed acceptance build predates them. Official quiz-to-exam posting remains unfinished.

Acceptance gaps confirmed during current source inspection: `next.config.ts` denies camera and microphone globally while the teacher lecture recorder calls getUserMedia; the Distance Learning page needs a scoped policy override and a real recording-permission check. The scoped learning code has no explicit quiz-attempt-to-official-exam mapping/post action yet, although that remains required by the connected academic process above. These are unfinished acceptance items, not publication-environment blockers. A separate `.next-acceptance` production build is being prepared for the updated lesson navigation; its result must be observed before using it as evidence.

Student navigation follow-up: Continue Learning now passes the selected enrollment to open its course and first unfinished recording; the lecture table has a course selector and deterministic lesson order; the player has Previous/Next within the same course. Parent cards retain distinct enrollment identities and parent playback does not submit a student completion mutation. Typecheck and focused lint passed before the final parent-identity adjustment (one existing load-effect warning); final build and populated browser acceptance are still required.

Content audit follow-up: the actual inventory is 8 packs / 40 lessons, documented in `release/LESSON-INVENTORY.md`. Corrected four English-only packs previously labelled bilingual, and replaced the ambiguous short-vowel animal question (several choices were animals) with a specific rhyme question. The content regression check passed for unique pack/lesson identities, distinct choices and valid answer references. These content changes require a fresh app build and signed candidate before release; earlier packages do not contain them.

Publisher source/tag safeguard implemented: require clean committed source and matching origin, pin HEAD before builds, reject changes during builds, create/push the exact version tag without force, verify remote commit and use GitHub `--verify-tag`. PowerShell syntax and whitespace checks passed. End-to-end publisher execution remains pending until the consolidated acceptance scope and release notes are complete; no tag or release was created by this safeguard change.

Latest host checks supersede earlier environment blockers: GitHub authentication works for faheemtaj29; Inno Setup exists at `C:\Users\fahee\AppData\Local\Programs\Inno Setup 6\ISCC.exe`; latest stable GitHub release is v0.3.5 (2026-12-04T15:06:39Z); host `npm audit --audit-level=high` passed with zero vulnerabilities. The sandbox hid the real LocalAppData and could not resolve GitHub. Use host access for network-dependent release tooling.

The updater follow-up is included in newly signed `dist/candidate-0.3.6-recovery`: SHA-256 `a9a1bbc5cfc175141d0c7be3978a9381c8158e3353aefe785078c4493bad2295`. Its packaged manifest/login/JS/CSS smoke passed. All 59 unit tests and focused downloader lint passed. Final version metadata, remaining UI/acceptance checks, installer build, source/tag reconciliation and final artifact publication are pending. This candidate is not published.

Latest updater follow-up: the GitHub downloader now removes partial files created by a failed attempt, rejects truncated ZIPs before reporting success, and preserves pre-existing assets on exclusive-open failure. Five focused downloader tests pass, including interruption, truncated response, successful fresh retry and existing-file preservation. These are stream-level tests, not proof of installed Windows service rollback or slow-network timeout behavior. The existing signed candidate predates this runtime change and must be rebuilt and verified before publication.

| Area | Evidence/status |
| --- | --- |
| Quiz attempt flow | Added teacher-configured attempt caps and time limits, persistent in-progress attempts, saved answers, resume after reload, server-side deadline/scoring, atomic one-open-attempt guard, and teacher/admin result views. Teacher quiz create/delete is restricted to assigned courses. Automated validation covers quiz settings, attempt payloads, and the repeatable additive index migration. |
| Homework and course work | Extended existing class Homework with optional course/lesson links, enrolled-student and linked-parent visibility, text/file turn-in, late status, teacher review/grade/feedback, resubmission history and retry-safe request IDs. Submission files are private and checked against the linked student/parent or assigned teacher. Target changes/deletion are blocked once work exists. Added additive unique/query indexes. |
| Static build route | `/admin` is now explicitly request-rendered because it is an authenticated alias that redirects to `/dashboard`; this avoids a static generation timeout. Isolated Webpack production build completed successfully. |
| Local verification | Final source checks on 5 Dec: `npm test` passed 57/57; `npm run check` passed (lint 0 errors, 58 warnings; typecheck clean); migration check passed for 3 files; release source gate passed against published baseline 0.3.5; `git diff --check` passed. The canonical Webpack build generated all 180 pages, and signed candidate clean-start and isolated upgrade checks passed. |
| Local preview | The isolated preview at `http://127.0.0.1:3003` uses `school-system-preview`; production port 3002 was not touched. It displays the synthetic Preview Admin dashboard and Distance Learning catalogue with 6 sample courses. The course templates currently have 0 lecture/material records and no enrollments in this preview DB; this is empty preview content, not evidence that a populated student account failed. The admin dashboard and distance-learning screen rendered without browser console warnings/errors. |
| Package defect found during release gate | The first signed candidate package failed verification because the package copy filter treated every directory named `uploads` as school-owned file data, removing the compiled `/api/uploads/lecture` and `/api/uploads/files/[...path]` handlers. The filter now excludes only root/public uploaded-data folders, with a regression test. A fresh signed candidate was rebuilt, package verification passed aside from the expected not-yet-bumped release index, and clean-start plus isolated upgrade checks passed. |
| Packaged acceptance | Fresh signed 0.3.6 candidate built with the corrected filter (46.7 MB). Package verifier now reports only the expected pending release-index version entry; upload routes, files, static assets and migrations validate. Packaged clean-start smoke passed: server served manifest, login and referenced JS/CSS. Isolated package journey passed first-admin setup, login, authorization, migration health, 30 module reads, library write/read, and stored MongoDB readbacks for timetable, interactive lessons, courses/lectures, students/teachers/staff, attendance, notices, fees, inventory, exams/date sheets/marks and payroll. Isolated signed 0.3.5→0.3.6 upgrade preserved synthetic admin/student records with zero pending migrations. |
| Still required before release | Confirm screenshots at narrow width and capture affected-role screens; actual signed Windows installer/service health check; updater interruption/recovery checks; dependency advisory audit (previous `npm audit --audit-level=high` could not reach `registry.npmjs.org` due DNS); set exact v0.3.6 release notes/index and rerun versioned package gate; reconcile source archive and tag with the actual candidate commit; publish verified assets to GitHub and refresh D: artifacts. The packaged Admin→Teacher→Student→Parent learning journey already passed with real PDF/video bytes, submission/grading, saved progress, linked-parent access and unauthorized-user denials. The signed v0.3.5→0.3.6 isolated upgrade also passed with synthetic data preserved and zero pending migrations. Local preview `http://127.0.0.1:3003` remains visible; its admin dashboard and distance course catalogue rendered. Production listener `3002` was left untouched. The configured signing key/runtime/rclone are present; Inno Setup is absent. GitHub CLI auth is invalid and GitHub API DNS fails; the GitHub connector has read access but no release asset creation/upload capability. |

The consolidated scope remains in progress. Do not bump the version entry or publish until every required acceptance check and release gate above has verifiable evidence.

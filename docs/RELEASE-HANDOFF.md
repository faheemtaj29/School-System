# Sabaq School combined release handoff

## v0.4.3 candidate status — 6 December 2026

- Added additive Distance Learning role-aware UX: school-student, external-learner, parent, teacher and admin views; shared signed-in identity bar; learner certificate/diploma eligibility cards; easier teacher/admin content upload for courses, lectures and outline activities.
- Added teacher ownership check so teachers can edit only courses assigned to them; portal children now expose `learnerType`.
- Added `src/backend/lib/credentialStatus.ts` with the shared clamped credential status helper and `scripts/credential-status.test.mjs` (credential state rules).

## v0.4.2 candidate status — 6 December 2026

- Added additive certificate programs: admin-created programs group existing courses; learner progress uses the same course-progress records; program awards issue only when every course is complete and only once per learner; issuer roles are checked.
- Added Programs tab to the existing Distance Learning page — no duplicate portal or lesson/quiz system.
- Added `20261206_002_program_certificates.cjs` with unique program code, award number and one issued award per learner.
- Catalogue metadata bug fixed: audience, credential type and thumbnail now reach the course cards.
- Checks: typecheck passed, 72 tests passed, lint 0 errors, migration check passed for 7 files, source gate passed for 0.4.2, production build passed, isolated local program flow passed (ineligible blocked, completion reached, award issued, duplicate blocked), student portal Programs tab passed at 1366px and 390px with no page errors.
- Remaining limits unchanged: owner-approved curriculum matrix, live configured Email/WhatsApp delivery, elevated installed Windows service/health verification and disposable clean-install/rollback test.

## Current state — next-release preparation, 5 December 2026

- Current stable release is [v0.4.0](https://github.com/faheemtaj29/School-System/releases/tag/v0.4.0), tagged at `dcfe59d52f6bf0c90ebd997822d869ccfbfc22f6`. GitHub reports it as published; the installed Settings page and `C:\ProgramData\SabaqSchoolServer\version\active.txt` report `0.4.0`.
- The tagged v0.4.0 source tree was clean before next-release work began. The current workspace has uncommitted next-release code and handoff updates. The D: signed update ZIP matches the GitHub asset digest `7d731885122e7ad6cb4ad751dd8fe7cca67f653f1ad260ff26d600c60b4ff18c`; the installer and source ZIP hashes and root are recorded below.
- `SabaqSchoolApp` is running. The update progress state is idle after the install. The documented installed-release check was attempted from a non-administrator PowerShell and stopped when it could not find the scheduled task; this is not a valid elevated install verification. Access to the health key under ProgramData was denied, so authenticated health and zero-pending-migrations are still unverified.
- Latest read-only inventory of the authenticated 2026–27 Main Campus session found 54 classes in the Academics class selector with subject options for each. The syllabus API returned 181 records across 38 populated class labels and 40 subjects; two class refs are missing. Together they contain 1,036 units, all with `pending` status. One syllabus has `published: true`; 180 omit that field. No approval status or reviewer is present. `GET /api/academics?kind=coverage` still returns HTTP 500 on installed v0.4.0; the next-release fix labels missing classes `Unknown class` and retains those rows. This has not been installed.
- Fix verification: focused regression tests passed (2/2), full `npm test` passed (69/69), ESLint passed (0 errors, 61 warnings), typecheck passed, production build completed with all pages, migration validation passed for 6 files, and `npm audit --audit-level=high` passed with 7 low/moderate advisories remaining. The isolated package-style module smoke applied 6 migrations, passed 30 module reads and the Admin → Teacher → Student → Parent journey, and verified `GET /api/academics?kind=coverage` returns the orphaned syllabus as `Unknown class`.
- Owner-approved **v0.4.1 scope**: course progress with My Courses, Continue Learning, saved video position, required/optional items, external learners, credential eligibility, and admin chapter/topic/activity setup; plus the Academics coverage HTTP 500 bug fix. Program certificates spanning 4–6 courses are deferred to v0.4.2 because no owner-approved course matrix or schema exists. No duplicate lesson/quiz system is introduced; existing course/lecture, visual lesson and quiz data are preserved through adapters.
- Local visual verification on 6 December 2026 passed on an isolated database and production build: student `/portal` and `/distance-learning?tab=catalogue` rendered the synthetic enrolled course, My Courses, 0% progress and Course Catalogue at 1366px and 390px with no page errors and no API failures. The earlier blank-preview blocker is resolved.
- Remaining acceptance limits: curriculum owner matrix/reviewer evidence, live configured Email/WhatsApp delivery, elevated installed service/task/health verification, and disposable Windows clean-install plus rollback/data-preservation test. These are recorded as limits, not claimed as passes. The isolated smoke is not a signed-package upgrade test.

## Historical v0.4.0 starting point

The original v0.4.0 handoff began from the v0.3.9 baseline, commit `23f21b3`. It has since been superseded by the v0.4.0 publication recorded below.

Read [AGENTS.md](../AGENTS.md), [RELEASING.md](../RELEASING.md), and the [integrated scope](SABAQ-LEARNING-SCOPE.md). Use the [system map](../SYSTEM-MAP.md) and [source inventory](../SYSTEM-INDEX.md) to locate the owners of each workflow. The owner wants **one combined signed release** after the scope and verification are complete.

## v0.4.0 release contents and earlier evidence

| Area | Included in v0.4.0 |
| --- | --- |
| Admin UI | Search results and expanded sidebar menus animate. Chromium verified the reduced-motion behavior. |
| Interactive Lessons | Draft creation uses the current academic year's syllabus. Previous topics remain readable. Stale selections are rejected and repeat requests reuse the draft. Verified on isolated MongoDB. |
| Homework and projects | Teacher grading queue, student due filter and an editable practical-project example. Resubmission returns work to the queue and preserves the prior graded attempt. Browser and isolated API checks passed. |
| My Learning | Links to the selected learner's first six outstanding tasks with deadlines. Submitted tasks leave the list, and parent and direct-link access respect learner scope. Verified in Chromium and isolated MongoDB. |
| Exams | One Term Setup form. Exam Center shares one working term. Quiz and numeric assignment marks preview into the existing mark sheet before teacher save. Browser and isolated DB checks passed for apply, save and repeat save. The migration preserves full older duplicate result copies in an archive and adds unique source identities. This migration was tested with synthetic duplicates. |
| Campus and fees | Branch controls for Fee Collections and Defaulters are present locally. Two-campus opening balances reconciled to consolidated Trial Balance. Students by Class and Class Strength branch rows matched the screen, CSV and both print actions in Chromium. |

The local standalone build passed. Recent checks included 61 automated tests, 30 isolated module reads and the Admin → Teacher → Student → Parent learning journey. Repeat the relevant checks on the final candidate. The development preview on `http://127.0.0.1:3003` timed out during the last curriculum inventory attempt. `3002` is the installed application. Use an isolated database for writes and failure tests.

## Remaining work toward integrated-scope acceptance

1. **Complete curriculum inventory and approval.** The current-session read-only inventory found one campus, 54 class options with assigned subjects, and 181 saved 2026–27 syllabuses across 38 populated classes and 40 subjects. Two syllabuses have missing class refs. Their 1,036 units are all pending; one syllabus is explicitly published and 180 omit the `published` field. The system has no approval/reviewer fields, so the owner must confirm the core-subject matrix, approval state and reviewer per pack. The eight English starter packs and 40 lessons are source content, not the actual school-approved pack count. Use [starter pack inventory](release/LESSON-INVENTORY.md) and [syllabus topics API](src/app/api/learning/topics/route.ts).
2. **Complete curriculum delivery.** Test one representative chapter through Teacher and Student with video, PDF notes, practice, assignment, grading and linked-parent visibility. Complete the reviewed units for the agreed class and subject coverage and the representative full-term course. Finish the teacher workbench, chapter reader, term planning, skill feedback and optional teacher-reviewed AI drafts described in the [integrated scope](SABAQ-LEARNING-SCOPE.md).
3. **Finish gradebook and parent support.** Cover term rollover, class transfer, corrections and published history. Complete chapter Q&A and follow-up views. Verify PDF delivery through the configured Email and WhatsApp channels using synthetic recipients and attachments.
4. **Complete campus and office checks.** Audit attendance, exams, staff, fees, accounting and inventory branch/date filters. Match screen, CSV and print. Verify family payment, advance and Cash/Bank fee posting links. Recurring fixed/variable bill drafts shipped in v0.4.0; complete their remaining branch/role acceptance using the existing Accounting module.
5. **Verify and publish the single release.** Follow the scope's acceptance table. Run production build, tests, migration and package gates, role and permission checks, and an isolated signed Windows upgrade and rollback with data preservation. Verify the installer, source ZIP, signed update assets, matching version and hashes, GitHub publication, D: copies and installed health per [RELEASING.md](../RELEASING.md).

## Windows release instructions

1. **Choose the version after feature acceptance.** Check the latest stable GitHub tag for `faheemtaj29/School-System` and the top local entry in `src/backend/data/releases.json`. Choose a higher version and write release notes covering features, bug fixes, the result-source migration and any test limits. In the commands below, replace `X.Y.Z` with that version.
2. **Verify and commit exactly what ships.** Run these from the inner `School-System` repo. Review the diff, include all intended untracked source files and the migration, and commit the release notes and source. Confirm that the working tree is clean. Keep credentials, signing keys, school data and local build outputs outside the commit and artifacts.

   ~~~powershell
   npm run lint
   npm run typecheck
   npm test
   node scripts/migrations/run.js check
   node scripts/release/verify-package.mjs --source . --version X.Y.Z
   git status --short
   ~~~

3. **Build the signed candidate.** Use the Windows release machine with authenticated GitHub CLI, Node/npm, Inno Setup 6, the configured signing key, the approved bootstrap runtime and pinned `rclone.exe`. Confirm that `D:\Sabaq-v0.1.9\` contains the matching previous signed package for the isolated upgrade test. The publisher's `-BuildOnly` mode runs build and packaged checks and produces the installer before the GitHub publication step.

   ~~~powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy\windows\Publish-Release.ps1 -BuildOnly
   ~~~

4. **Check the actual install and upgrade.** On a disposable Windows environment, test the clean installer and then an upgrade from the previous stable release with synthetic school records. Confirm the records survive activation and rollback. Run the installed check below from Administrator PowerShell. If a clean Windows test environment is unavailable, apply the exception documented in [AGENTS.md](../AGENTS.md) and record the pending Windows checks.

   ~~~powershell
   .\deploy\windows\Test-InstalledRelease.ps1 -Version X.Y.Z
   ~~~

5. **Publish once.** After the acceptance gates pass, run the publisher against the same clean commit. It verifies the remote tag and signed draft assets, refreshes D: files, and publishes the GitHub draft as stable. Resolve failed gates before publishing. If publication is blocked, record the exact tool or gate and which artifacts are ready.

   ~~~powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy\windows\Publish-Release.ps1
   ~~~

6. **Verify the release and close the handoff.** Check the GitHub stable tag, commit, and three assets `school-update.json`, `school-update.sig`, and `school-update.zip`. Verify matching hashes and versions in `D:\Sabaq-v0.1.9\`, including the full installer and source ZIP. On the authorized test installation, confirm Settings → Software Updates sees the new version, and the installed health check reports it with zero pending migrations. Record the version, release link, results and any remaining test limits.

## Definition of done

Record each result with what was exercised and whether it passed. Record the exact blocker when live school data, curriculum approval, provider access or Windows verification is unavailable. The handoff is complete when the next agent has the files. The release is complete when its agreed acceptance checks and publication are verified.

## Continuation verification — 5 December 2026

### Source and baseline

- Baseline remains commit `23f21b3`, version `0.3.9`.
- Latest GitHub stable tag remains `v0.3.9`.
- Working tree: 28 modified source files, 3 existing untracked handoff/map files, 1 new exam migration, 1 new branch-filter component and 1 new learning component directory.
- `git status --short` was reviewed; no committed or installed live-server change was made.

### Verification passed

- `npm run typecheck`: passed.
- `npm test`: passed, 61/61 tests.
- `npm run lint`: exit 0; 61 existing React-effect/unused-variable warnings, 0 errors.
- `node scripts/migrations/run.js check`: passed for 4 migration files.
- `npm run local:build`: passed Next.js production compilation and 180 generated static pages.
- Isolated preview: started on `127.0.0.1:3003` with database `school-system-preview`; live `3002` was not used for writes.
- Isolated migration startup: passed all 4 migrations, including `20261205_001_unique_exam_result_sources`.
- Synthetic isolated curriculum import: passed, created 59 classes and 131 subjects.
- Synthetic isolated sample load: passed; 12 students, 3 teachers, 2 classes and `Sample Mid-Term` were created in the isolated database.

### Live inventory result

- Historical read from the earlier v0.3.9 selected-session context: `0` classes, `0` subjects and `0` saved syllabuses. This is superseded by the authenticated 2026–27 inventory below.
- The live Academics class selector and syllabus API now provide a system-derived class/subject inventory, but not owner approval or reviewer assignments.
- Blocker: curriculum-owner confirmation is still unavailable. No representative chapter or full-term course has owner approval, and the actual school-approved pack count is unknown.

### Not yet verified

- Owner-approved active class/core-subject matrix and representative full-term course.
- Reviewed full chapter delivery through Teacher, Student and linked Parent.
- Chapter Q&A moderation and follow-up views.
- Email/WhatsApp PDF delivery using real configured providers and synthetic recipients.
- Live branch/role acceptance for recurring fixed/variable bills. The v0.4.0 isolated packaged smoke covered bill/form writes; production branch acceptance remains open.
- Complete branch/date audit for every office report, plus role and cross-branch denial paths.
- Full Windows installer, isolated upgrade/rollback, service and maintenance-task verification.

### Pre-publication decision (superseded)

- At this checkpoint, stable publication was deferred because the live curriculum blocker and acceptance table were unresolved.
- v0.4.0 was subsequently published and installed; see the verified release status below. Its publication does not mean the integrated-scope acceptance is complete.

## v0.4.0 release status — 5 December 2026

- Candidate commits: `7b0bec9` source/inventory, `d5bbdae` variable-bill approval fix.
- Published tag target: `dcfe59d52f6bf0c90ebd997822d869ccfbfc22f6`.
- Working tree was clean before this documentation update.
- `npm test`: 63/63 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with existing warnings, 0 errors.
- Migration check: passed for 5 migration files.
- Source release gate: passed for 0.4.0.
- Production build: passed, including 181 static pages.
- Signed update package: built as v0.4.0.
- Published signed update ZIP SHA-256: `7d731885122e7ad6cb4ad751dd8fe7cca67f653f1ad260ff26d600c60b4ff18c`.
- Full Windows installer: built and embedded ProductVersion `0.4.0`.
- D: installer SHA-256: `8fa9bc6d3f3cdd19bc6432104cc0c5c738a49a0ab255eba7912d21141cb02909`; the copy matches `deploy\windows\dist\SeekSchoolServer-Setup.exe`.
- D: source ZIP SHA-256: `fe58cb9d12f8a9f16431c729171d63695e5bb4ce9a5dd3194b2f4aa214c41096`; its top-level folder is `Sabaq-School-Server-0.4.0/`.
- Signed package module smoke: passed on an isolated MongoDB with all 5 migrations, setup/login, 30 module reads, learning journey and MongoDB fixed-bill/form readbacks.
- Isolated Windows update-package smoke: passed exact GitHub v0.3.9 → signed v0.4.0 upgrade in MongoDB. The pre-upgrade admin and student records remained available, 2 new migrations applied, and migrationsPending reached 0.
- D: contains the v0.4.0 installer, source ZIP and signed `school-update.json`, `.sig` and `.zip`; update manifest version/hash/size match the ZIP.
- GitHub stable publication: **completed** at [v0.4.0](https://github.com/faheemtaj29/School-System/releases/tag/v0.4.0). GitHub reports the release as non-draft and non-prerelease with all three signed update assets.
- Installed server: `active.txt` and Settings show `0.4.0`; `SabaqSchoolApp` is running. The update progress state is idle after installation. The installed-release script still needs to pass from Administrator PowerShell.

### Pending exact blockers

- Curriculum-owner confirmation of core subjects, syllabus approval/reviewer assignments, and the intended published chapter matrix. The system-derived 2026–27 inventory is not owner approval.
- Live representative chapter delivery and owner-approved full-term course evidence.
- Real configured Email/WhatsApp recipient/PDF delivery; only synthetic/provider-independent checks are locally available.
- Elevated installed service/task/health/migration verification and a disposable full-installer plus rollback/data-preservation test. The in-situ check could not read protected ProgramData from the current non-administrator token.
- The installed Academics coverage endpoint returned HTTP 500. Root cause: two current-year syllabus records have dangling class references, and the coverage mapper dereferenced the populated `null`. The working-tree fix now has a passing endpoint-level regression in the isolated package-style smoke, but is not installed or released.
- Complete live role, branch, attendance, staff, exam, fee, accounting, inventory and print/CSV acceptance.

### Latest live 3002 curriculum evidence — 5 December 2026

- Read-only Settings inventory and Academics header: active academic year `2026-27`, campus `Main Campus`.
- Academics class selector: 54 class options. Read-only selection of each class loaded assigned subject options; this is a system-derived inventory, not a curriculum-owner approval.
- Authenticated `GET /api/academics?kind=syllabi`: 181 records, all for `2026-27`; 38 distinct populated class labels, 40 distinct subject labels, and 2 records with missing populated `classId`.
- Syllabus content: 1,036 units total, all `pending`. One syllabus has `published: true`; 180 omit `published`. All 181 omit `approvalStatus`; no reviewer field is available in the response.
- Academics page displayed `0 SAVED` because its coverage request failed and converted the failed response to an empty list. This is not the syllabus count.
- Read-only Notifications/config API: provider `none`, `emailReady=false`, `pdfReady=false`, `publicBaseUrlReady=false`, `hasTwilioToken=false`.
- Read-only Software Updates screen after update: installed v0.4.0; the page reported the update as installed.
- Live Windows app service `SabaqSchoolApp`: running.
- Authenticated public health check and `migrationsPending == 0`: not verified; the health key file was inaccessible from the non-administrator token. An unauthenticated probe returned 404 and is not health evidence.
- Academics screen GET `http://127.0.0.1:3002/api/academics?kind=coverage`: HTTP 500 with `{"error":"An unexpected server error occurred."}`. The read-only syllabi response had 181 records, with two populated `classId` values missing. `academicService.coverage` passed the resulting `null` to a label helper that dereferenced `name`. The working-tree fix returns `Unknown class` without dropping either row; an isolated API regression verified the endpoint and retained row. The live v0.4.0 server remains unchanged until a signed update is built and installed.

## Distance Learning progress portal update — current workspace

### Existing screens updated

- The learner course list and progress reader are embedded in the existing Student/Parent Portal `My Learning` panel; no replacement portal or duplicate course page was added. Parent view follows the currently selected learner.
- The existing Distance Learning course form now edits school/external audience, credential settings, assignment completion rules, and a reorderable chapter → topic → activity outline. Existing outline IDs are retained when titles change or items move. The form includes a compact preview and keeps Draft/Open publication in the existing status control.
- The existing Enrollments screen can create an external learner profile, include that learner in enrollment selection, and show a staff progress roster with required-item and chapter counts. Creating the profile does not create login credentials; Admin must still grant Student portal access through the existing Access screen.
- The learner view reports enrollment status and progress, resumes the saved topic/video position where supported, links to course quizzes/Homework, and displays credential eligibility. Pending paid enrollments explain that access waits for office payment/approval.

### Verification and limits

- `npm run typecheck`: passed.
- `npm test`: passed, 69/69 tests.
- `npm run lint`: exit 0, 0 errors; 61 warnings remain across the repository.
- Current-source `npm run local:build`: passed production compilation, TypeScript validation and generation of all 181 static pages.

### Isolated course-progress acceptance

- Used only the loopback preview on port 3004 and a dedicated temporary MongoDB database. The installed port-3002 application received no writes.
- Created a two-chapter synthetic course with four required items (reading, video, quiz and project) and one optional PDF. A school learner and an external learner each self-enrolled through the existing free-course flow and received active enrollments.
- Reading completion was repeat-safe. Video position persisted at 4/10 seconds across a second learner login while the item stayed incomplete; valid timed samples reached the configured 80% threshold. The optional PDF did not block course completion.
- A passing quiz completed its required item. Project submission stayed `Awaiting grading`; retrying the same request did not add an attempt. Teacher grading completed it; resubmission returned it to the queue and preserved the first graded attempt, then teacher regrading completed it again.
- The learner and assigned-teacher roster agreed at 4/4 required items, 100%, and 2/2 chapters. The linked parent could read the learner's saved progress.
- Direct cross-enrollment progress reads and writes returned 404; parent progress mutation returned 403; student course-setup edit returned 403.
- Credential issuance while requirements remained returned HTTP 400. After all requirements passed, issuance succeeded; retry returned HTTP 409. Reordering and renaming chapters preserved all saved item progress and credential eligibility.
- A paid external-only course placed the external learner in `pending` and rejected a school learner with HTTP 403. The rebuilt roster also returns a stable learner ID when the learner relation is populated.
- A synthetic private homework attachment returned HTTP 200 to its learner and linked parent and HTTP 404 to another enrolled learner; the test file was removed after verification.
- This covers synthetic API flows, not owner-approved school curriculum delivery, cross-device browser playback, or authenticated download of course materials in the learner UI.

### Visual acceptance blocker

- Chromium was pointed at the isolated preview, but both the public root and `/login` displayed a blank white page despite HTTP 200 responses and server-rendered HTML. The page exposed no usable content in its accessibility tree. Admin setup, learner progress states, desktop/narrow layouts and screenshot evidence therefore remain unverified; this is a preview/UI verification blocker, not a passed browser check.
- No release package, version bump, commit, tag, GitHub push or publication was created. Do not publish until the owner-approved curriculum matrix, remaining integrated-scope acceptance, visual verification and signed Windows upgrade/rollback gates are complete.

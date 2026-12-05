# Sabaq School combined release handoff

## Starting point

Continue from the existing working tree in `C:\Users\fahee\Downloads\School-System-complete\School-System`. The published baseline is **v0.3.9**, commit `23f21b3`. The newer changes are saved locally, with modified and untracked files. There is no signed package or published release for these changes yet. Start with `git status --short` and review the current diff so all completed work makes it into the candidate.

Read [AGENTS.md](AGENTS.md), [RELEASING.md](RELEASING.md), and the [integrated scope](SABAQ-LEARNING-SCOPE.md). Use the [system map](SYSTEM-MAP.md) and [source inventory](SYSTEM-INDEX.md) to locate the owners of each workflow. The owner wants **one combined signed release** after the scope and verification are complete.

## Local work and evidence

| Area | Current candidate |
| --- | --- |
| Admin UI | Search results and expanded sidebar menus animate. Chromium verified the reduced-motion behavior. |
| Interactive Lessons | Draft creation uses the current academic year's syllabus. Previous topics remain readable. Stale selections are rejected and repeat requests reuse the draft. Verified on isolated MongoDB. |
| Homework and projects | Teacher grading queue, student due filter and an editable practical-project example. Resubmission returns work to the queue and preserves the prior graded attempt. Browser and isolated API checks passed. |
| My Learning | Links to the selected learner's first six outstanding tasks with deadlines. Submitted tasks leave the list, and parent and direct-link access respect learner scope. Verified in Chromium and isolated MongoDB. |
| Exams | One Term Setup form. Exam Center shares one working term. Quiz and numeric assignment marks preview into the existing mark sheet before teacher save. Browser and isolated DB checks passed for apply, save and repeat save. The migration preserves full older duplicate result copies in an archive and adds unique source identities. This migration was tested with synthetic duplicates. |
| Campus and fees | Branch controls for Fee Collections and Defaulters are present locally. Two-campus opening balances reconciled to consolidated Trial Balance. Students by Class and Class Strength branch rows matched the screen, CSV and both print actions in Chromium. |

The local standalone build passed. Recent checks included 61 automated tests, 30 isolated module reads and the Admin → Teacher → Student → Parent learning journey. Repeat the relevant checks on the final candidate. The development preview on `http://127.0.0.1:3003` timed out during the last curriculum inventory attempt. `3002` is the installed application. Use an isolated database for writes and failure tests.

## Remaining work in order

1. **Inventory the current curriculum.** Use the active school session and list each campus, class or section, assigned subject, saved syllabus year, approval state and published chapter count. Record core subjects and reviewers with the school's curriculum owner. There are eight English-language starter packs and 40 lessons in source. The actual school pack count is still unknown. Use [starter pack inventory](release/LESSON-INVENTORY.md) and [syllabus topics API](src/app/api/learning/topics/route.ts).
2. **Complete curriculum delivery.** Test one representative chapter through Teacher and Student with video, PDF notes, practice, assignment, grading and linked-parent visibility. Complete the reviewed units for the agreed class and subject coverage and the representative full-term course. Finish the teacher workbench, chapter reader, term planning, skill feedback and optional teacher-reviewed AI drafts described in the [integrated scope](SABAQ-LEARNING-SCOPE.md).
3. **Finish gradebook and parent support.** Cover term rollover, class transfer, corrections and published history. Complete chapter Q&A and follow-up views. Verify PDF delivery through the configured Email and WhatsApp channels using synthetic recipients and attachments.
4. **Complete campus and office checks.** Audit attendance, exams, staff, fees, accounting and inventory branch/date filters. Match screen, CSV and print. Verify family payment, advance and Cash/Bank fee posting links. Complete recurring fixed-bill drafts and their edit, approval, history and retry flows, using the existing Accounting module.
5. **Verify and publish the single release.** Follow the scope's acceptance table. Run production build, tests, migration and package gates, role and permission checks, and an isolated signed Windows upgrade and rollback with data preservation. Verify the installer, source ZIP, signed update assets, matching version and hashes, GitHub publication, D: copies and installed health per [RELEASING.md](RELEASING.md).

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

4. **Check the actual install and upgrade.** On a disposable Windows environment, test the clean installer and then an upgrade from the previous stable release with synthetic school records. Confirm the records survive activation and rollback. Run the installed check below from Administrator PowerShell. If a clean Windows test environment is unavailable, apply the exception documented in [AGENTS.md](AGENTS.md) and record the pending Windows checks.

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

- Live authenticated v0.3.9 instance: `0` classes, `0` subjects and `0` saved syllabuses.
- Live `Classes & Sections`, `Subjects` and `Academics` screens were read; no active class/subject matrix or owner-approved syllabus is available to select.
- Blocker: live curriculum owner and approval input are unavailable. The actual school pack count is not known, and no representative chapter can be owner-approved or published against live classes.

### Not yet verified

- Owner-approved active class/core-subject matrix and representative full-term course.
- Reviewed full chapter delivery through Teacher, Student and linked Parent.
- Chapter Q&A moderation and follow-up views.
- Email/WhatsApp PDF delivery using real configured providers and synthetic recipients.
- Recurring fixed-bill draft/edit/approve/history/retry implementation and verification.
- Complete branch/date audit for every office report, plus role and cross-branch denial paths.
- Full Windows installer, isolated upgrade/rollback, service and maintenance-task verification.

### Release decision

- Do not publish a stable release as complete until the live curriculum blocker and acceptance table are resolved.
- Do not present the current local working tree as a GitHub/D: signed release.
- Preserve the 0.3.9 D: set until a higher version is candidate-built and independently verified.

## v0.4.0 candidate status — 5 December 2026

- Candidate commits: `7b0bec9` source/inventory, `d5bbdae` variable-bill approval fix.
- Working tree: clean.
- `npm test`: 63/63 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with existing warnings, 0 errors.
- Migration check: passed for 5 migration files.
- Source release gate: passed for 0.4.0.
- Production build: passed, including 181 static pages.
- Signed update package: built as v0.4.0.
- Signed package SHA-256: `5a1ce6a2f326b1ff1434c2b91251c8743a82ad2508dfbb97765d1344f2d2021e`.
- Full Windows installer: built and embedded ProductVersion `0.4.0`.
- Installer SHA-256: `849ea382e9e31549cef911111ac1a6d8db91209fb64bf5d78d41bf4e064d1d7a`.
- Signed package module smoke: passed on an isolated MongoDB with all 5 migrations, setup/login, 30 module reads, learning journey and MongoDB fixed-bill/form readbacks.
- Isolated Windows update-package smoke: passed exact GitHub v0.3.9 → signed v0.4.0 upgrade in MongoDB. The pre-upgrade admin and student records remained available, 2 new migrations applied, and migrationsPending reached 0.
- D: release artifacts saved: v0.4.0 installer, source ZIP and signed `school-update.json`, `.sig` and `.zip`.
- GitHub stable publication: **not performed**. GitHub remains v0.3.9 until live acceptance and publication verification are complete.

### Pending exact blockers

- Live owner-approved active class/core-subject matrix, syllabus year/approval/reviewers and published chapter matrix.
- Live representative chapter delivery and owner-approved full-term course evidence.
- Real configured Email/WhatsApp recipient/PDF delivery; only synthetic/provider-independent checks are locally available.
- Disposable Windows service upgrade/rollback, installed health and data-preservation verification against v0.4.0.
- Complete live role, branch, attendance, staff, exam, fee, accounting, inventory and print/CSV acceptance.

### Live 3002 blocker evidence

- Read-only Settings inventory: active academic year `2026-27`.
- Read-only Classes screen: `0` classes.
- Read-only Subjects screen: `0` subjects.
- Read-only Academics screen: `0` saved syllabuses.
- Read-only Notifications/config API: provider `none`, `emailReady=false`, `pdfReady=false`, `publicBaseUrlReady=false`, `hasTwilioToken=false`.
- Read-only Software Updates screen: installed v0.3.9 and no newer Windows update available until v0.4.0 is published or installed from a local package.
- Live Windows app service `SabaqSchoolApp`: running.
- Live public health check: not returning `/api/public/school-health` at v0.3.9, so live health was not verified with the expected 200 response.

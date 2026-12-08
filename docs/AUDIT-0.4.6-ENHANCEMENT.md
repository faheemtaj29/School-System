# Enhancement Audit — v0.4.5 baseline, delivered v0.4.6–v0.4.7

**Batch 1 deliverable** — existing-implementation audit, feature comparison matrix, gap register.
No application code was changed in this batch. This document is the before-state record.

Date: 2026-12-07
Auditor: OpenCode (code inspection + release evidence)

---

## 1. Version verification (source of truth)

| Item | Value | Evidence |
|---|---|---|
| Installed application | **0.4.5** | `C:\ProgramData\SabaqSchoolServer\version\active.txt` |
| Latest GitHub release/tag | **v0.4.5** | tag points at `c85bfd4` |
| Repo HEAD | `c85bfd4` — *Release v0.4.5: certificate print photo overlap fix and design polish* | `git log -1` |
| Release notes top entry | `0.4.5` | `src/backend/data/releases.json` |
| `package.json` version | `0.1.0` (unused for releases) | `package.json` |
| Update state | installed, update phase `idle` | `update-progress.json` |
| Next version (project convention) | **0.4.6** | `x.y.z` scheme; not `4.6`/`4.7` |

**Important:** the app uses `0.x.y`. The requested "version 4.7" does not exist in this
scheme; the compatible next minor release is **0.4.6**.

### Finding V-1 — release history regression (BUG, confirmed)
`releases.json` currently lists `0.4.5`, `0.4.2`, `0.4.1`. The **0.4.3 and 0.4.4 entries are
missing** because each release edit replaced the previous top entry instead of prepending.
This is user-visible on the Release History screen.

Fix (safe, additive, no schema change): restore the two entries in correct order.
Recovered text:

- **0.4.4** — feature: certificate/diploma print designs (seal row, frame ornament, typography);
  bug fix: diploma seal one-page layout. `publishedAt 2026-12-06T15:05:52Z`.
- **0.4.3** — feature: role-aware Distance Learning (identity bar, credential eligibility,
  content upload); bug fixes: teacher course ownership for edit/publish; shared credential status.
  `publishedAt 2026-12-06T14:06:41Z`.

Priority: **P0** (visible data regression). **Fixed in 0.4.6** — the entries are restored in
order (`0.4.5 → 0.4.4 → 0.4.3 → 0.4.2`) and the source release gate passes.

---

## 2. Method and verification limits

Inspected: pages, components, API routes, controllers, services, Mongoose models,
migrations, tests, release/update docs.

Classification scale (per brief):
`Working` · `Improve` · `Partial` · `UI-only` · `Backend-only` · `Missing` · `Broken` · `Not verified`.

Verification types:
- **Code** — implementation inspected in this audit.
- **Release** — exercised by the last signed-release pipeline (gate, typecheck, lint, build,
  packaged smoke with 32 module reads, isolated upgrade 0.4.4→0.4.5).
- **Runtime** — needs a live authenticated school session; **not performed** here.

Limit: the live production MongoDB was not queried. All DB statements below describe
**schemas and code paths**, not live row counts.

---

## 3. Feature comparison matrix

### A. Academic Syllabus & Papers — `/academics` (644-line page, 6 tabs)

Backend: `academicController` (`modules.controller.ts`) → `academicService`
(`elearning.service.ts`, 18 actions) + `src/app/api/academics/artifacts/route.ts`.
Collections: `Syllabus`, `AcademicArtifact`, `academicPaperAttempts`, `Question` (bank), `Exam`.

| ID | Feature | Existing implementation (paths) | Condition | Gap / issue | Required improvement | Priority |
|---|---|---|---|---|---|---|
| A1 | Syllabus draft / save / publish | academics page `SyllabusTab`; actions `draft-syllabus`, `save-syllabus` | Working | — | None (keep) | — |
| A2 | Unit status + coverage % | `unit-status`; `coverage`; `Cov` type | Working | Manual status only | Optional auto-status from lesson completion | P3 |
| A3 | Academic session | `Syllabus.academicYear` string; `AcademicSession` model exists | Partial | No session picker/archive UI; old sessions not browsable | Session selector + archive view (no data change) | P2 |
| A4 | Curriculum board | — | Missing | Board not modelled | Add optional `board` field, default-safe | P2 |
| A5 | Textbook / edition | — | Missing | Not modelled | Optional `textbook`, `edition` fields | P3 |
| A6 | Chapter → topic → subtopic tree | `Unit{no,title,idea,topics[]}` | Partial | Flat units/topics; no subtopics, no tree UI | Expandable curriculum tree; optional subtopics | P2 |
| A7 | Learning objectives per topic | Lesson plan has `objectives`; syllabus unit has informal `idea` | Partial | Objectives not stored per syllabus topic | Optional `objectives` on topic | P2 |
| A8 | Teaching periods + planned dates | `weekFrom`, `weekTo` | Partial | No per-topic periods or planned dates | Optional periods/planned date fields | P2 |
| A9 | Supporting resources per unit | Lectures/materials exist but not attached to syllabus units | Partial | No unit-level resource links | Attach existing Material/Lecture ids to unit | P3 |
| A10 | Syllabus version history | Only `timestamps`; `AcademicArtifact` overwrite-in-place | Missing | Prior syllabus drafts lost on save | Add revisions (same pattern as VisualLesson history) | P2 |
| A11 | Expandable tree + full-page detail workspace | Table in panel | Partial | Dense table; edit inline | Full-page workspace, tree left / detail right | P2 |
| A12 | Lesson plan register fields | `LessonTab`; `AcademicArtifact(kind:"lesson")` | Partial | Missing section, teacher, week, planned/actual date, approval, version, calendar views | Add optional fields + approval flag + list filters | P2 |
| A13 | Paper maker depth | `PaperTab`; `paper` action; sections/options/answer/marks; print | Partial | No difficulty distribution, templates, explicit marking scheme, PDF export, approval/history | Add difficulty mix + template + PDF/download + save history | P2 |
| A14 | Question bank depth | `BankTab`; `add-question`/`remove-question`; `Question` model | Partial | No difficulty, explanation, duplicate detection, usage history | Add optional difficulty/explanation; duplicate warning; usage count | P2 |
| A15 | Online paper lifecycle | artifacts route: publish→student start/submit→auto-mark→manual review + checked-script upload→insights→post to Exam | Working | Stronger than expected | Keep; only add AI descriptive marking if approved | — |
| A16 | Ask the teacher / tutor | `tutor` action; portal tutor panel | Working | — | Keep | — |

### B. Interactive Lessons — `/visual-lessons` + `/content-history`

Backend: `src/app/api/learning/*`; `VisualLesson` model; `LearningProgress`.

| ID | Feature | Existing implementation | Condition | Gap | Required improvement | Priority |
|---|---|---|---|---|---|---|
| B1 | Lesson CRUD, draft/publish | `visual-lessons/page.tsx`; `/api/learning/visual-lessons` | Working | — | Keep | — |
| B2 | Interactive quiz (symbol/word/sentence/spelling + up to 10 questions) | `EarlyLessonPlayer`, `AdditionalQuestions` | Working | Only single-choice format | Add flashcard + matching types | P2 |
| B3 | Media content | `videoUrl`, `visualUrl` URL fields | Partial | No upload; no audio block | Reuse `/api/uploads/lecture` for media upload | P2 |
| B4 | Version history + restore | History tab; `content-history` page | Working | Lessons only (not syllabus/papers) | Extend pattern to A10 | P2 |
| B5 | Student progress analytics | progress endpoint; aggregated completion + wrong-answer counts | Partial | No per-student drill-down | Add per-student list | P2 |
| B6 | Full-page editor | Single page with long form | Partial | Dense but functional | Sectioned full-page workspace | P3 |
| B7 | Publication approval | none | Missing | Teacher publishes directly | Optional reviewer approval for school policy | P3 |
| B8 | Student preview | `EarlyLessonPlayer` preview | Working | — | Keep | — |

### C. Distance Learning — `/distance-learning` (2,710 lines) + `/programs`

Collections: `Course`, `Lecture`, `Material`, `Enrollment`, `CourseProgress`, `Quiz`, `QuizAttempt`,
`Diploma`, `Program`, `ProgramAward`.

| ID | Feature | Existing implementation | Condition | Gap | Required improvement | Priority |
|---|---|---|---|---|---|---|
| C1 | Role-aware UX, identity bar | v0.4.3 IdentityBar/MyCourses/Catalogue | Working | — | Keep | — |
| C2 | Courses / programs / enrollment | `elearningService` (40+ actions) | Working | — | Keep | — |
| C3 | Program → intake/session/year/semester | `Program{level,audience,credentialType}` | Partial | No intake/semester inside DL; separate `AcademicProgram` + `SemesterRegistration` exist but are **not linked** to DL | Link existing academic structure (no duplicate model) | P2 |
| C4 | Resource categories | item types video/pdf/note/quiz/assignment/project; lectures live/recorded | Partial | "Mock exam" and "final exam" not distinct categories | Add categories using existing item types | P2 |
| C5 | Upload & organise content | `/api/uploads/lecture` (materials 50 MB, recordings 200 MB); materials file/link | Working | — | Keep | — |
| C6 | Quizzes, attempts, progress | quiz start/submit/save; video position | Working | — | Keep | — |
| C7 | Certificates / diplomas / program awards | v0.4.2–0.4.3 flows | Working | — | Keep | — |
| C8 | External learners | `learnerType:"external"` + catalogue audience | Working | — | Keep | — |
| C9 | Accreditation wording | `Program.level` includes `degree` | Not verified | Risk of implying external accreditation | Copy review + explicit "internal program" disclaimer | P1 |
| C10 | Catalogue audience filtering | `catalogue` action | Working | — | Keep | — |

### D. Exams & Results — `/exams` + `/print/*`

Collections: `Exam`, `ExamTerm`, `ExamType`, `ExamSchedule`, `ExamWorkflow`.
Print routes confirmed: date-sheet, roll-slips, result-cards, result-sheet, final-result, transcript.

| ID | Feature | Existing implementation | Condition | Gap | Required improvement | Priority |
|---|---|---|---|---|---|---|
| D1 | Exam types / terms | `ExamType`, `ExamTerm`; tabs `types`,`terms` | Working | — | Keep | — |
| D2 | Date sheets + history | `planDateSheet`, `dateSheetHistory` | Working | — | Keep | — |
| D3 | Roll numbers / slips | `assignRollNumbers`, `rollSlips` | Working | — | Keep | — |
| D4 | Marks entry (manual/bulk) | `saveMarks`, `saveStudentMarks`, components | Working | — | Keep | — |
| D5 | Question-wise marks | `markComponents` | Working | — | Keep | — |
| D6 | Online paper integration | portal papers + postResults → Exam | Working | — | Keep | — |
| D7 | AI-assisted marking | objective auto-mark + manual review | Partial | No descriptive AI marking | Optional, human-verified only | P3 |
| D8 | Teacher review / verification | `review` action, checked script upload | Working | — | Keep | — |
| D9 | Grading rules / pass criteria | `lib/grading.ts`, `lib/gradingScale` | Working | — | Keep | — |
| D10 | GPA / CGPA | `gpaPoints`; transcript print | Working | — | Keep | — |
| D11 | Result approval / publication | `finalise`; result cards/final result | Working | — | Keep | — |
| D12 | Correction history | `corrections` endpoint | Working | — | Keep | — |
| D13 | Supplementary exam | `supplyEligible()` helper only | Partial | No supplementary exam type/flow | Add `supplementary` type + carry-forward marks | P2 |
| D14 | Promotion rules | — | Missing | Not modelled | Class-promotion helper on final result | P3 |
| D15 | Performance analytics | exam analytics / assistant analytics | Partial | Limited trends | Add subject/class trend view | P3 |
| D16 | Notifications | messages service (result/date sheet) | Working | — | Keep | — |
| D17 | Published-result protection | finalise + corrections workflow | Working (code) | Runtime not verified | Add explicit publish-version guard test | P2 |

### E. Student Learning integration — `/portal`

| ID | Feature | Existing implementation | Condition | Gap | Required improvement | Priority |
|---|---|---|---|---|---|---|
| E1 | My Learning (published only) | `/api/portal/learning` filters `published:true`, `status:"published"` | Working | — | Keep | — |
| E2 | Due assignments | `pendingAssignments` | Working | — | Keep | — |
| E3 | Online papers | `/api/portal/papers` (no answer keys returned) | Working | — | Keep | — |
| E4 | Progress tracking | `LearningProgress` completed set | Working | — | Keep | — |
| E5 | Confidentiality | answer keys excluded from student projection; unpublished filtered | Working (code) | Add regression test | Test unpublished/answer-key denial | P2 |
| E6 | Parent view | `resolveChildren` scoping | Working | — | Keep | — |

---

## 4. Cross-cutting matrix

| ID | Area | Existing implementation | Condition | Gap / issue | Required improvement | Priority |
|---|---|---|---|---|---|---|
| X1 | Urdu content | lesson `language` en/ur/bilingual; Urdu TTS; Nastaliq font; assistant Urdu/Roman Urdu | Working | — | Keep | — |
| X2 | RTL layout | — | Missing | No `dir="rtl"` / RTL styles | RTL token pass + Urdu UI toggle | P2 |
| X3 | Accessibility | some `aria-label`, semantic tables | Partial | No audit | Focus states, labels, contrast pass | P2 |
| X4 | Loading / empty / error states | EmptyState, notice patterns | Partial | Inconsistent across long pages | Standardise | P3 |
| X5 | Roles / permissions | `AccessRole` (workspace + module.read/write); server scoping | Working | — | Keep | — |
| X6 | Campus / branch isolation | `branchCode`; release test checks isolation | Working (release) | — | Keep | — |
| X7 | File uploads | private `storage/uploads`; role + extension + size checks | Working | Visual lessons don't use it | Wire B3 | P2 |
| X8 | AI services | `ai.service`, `assistant.service` (208 KB), local model control | Working | Academic AI publish gating uneven | Require review flag before publish | P2 |
| X9 | Signed updates / rollback | `release/`, `deploy/windows/`, UPDATE-ENGINE.md | Working | — | Keep; no manual patching | — |
| X10 | Release history data | `releases.json` | **Broken** | 0.4.3/0.4.4 missing | Restore entries | **P0** |
| X11 | Tests | 17 `scripts/*.test.*` files; `npm test`; release gate tests | Partial | No browser E2E; academics/DL UI untested | Add API tests for new work | P2 |

**Baseline evidence (last pipeline, v0.4.5):** source gate PASS, typecheck PASS, lint 0 errors,
production build PASS, signed package PASS, packaged smoke PASS (32 module reads + learning
journey), isolated upgrade 0.4.4→0.4.5 PASS with data preserved, installer built, GitHub + D: verified.

---

## 5. Consolidated enhancement register (before → planned after)

| # | Module | Before | After (planned) | Release |
|---|---|---|---|---|
| 1 | Release notes | 0.4.3/0.4.4 entries missing | Full ordered history restored | 0.4.6 | **Delivered** |
| 2 | Syllabus | Flat units, no history, no session picker | Expandable tree, per-topic editing, session filter, version history + restore | 0.4.6 | **Delivered** |
| 3 | Lesson plan | Basic plan artifact | Register filters + approval + planned/actual dates | 0.4.7 |
| 4 | Paper maker | Generate + print | Difficulty mix, templates, marking scheme, PDF export | 0.4.7 |
| 5 | Question bank | Add/remove | Difficulty, explanation, duplicate warning, usage count | 0.4.7 |
| 6 | Interactive lessons | Quiz only, URL media | Media upload, flashcards, matching and answer-key-free student payloads | 0.4.7 | **Delivered** |
| 7 | Distance Learning | Program→Course | Link existing session/semester structure; exam resource categories | 0.4.8 |
| 8 | Exams | Broad coverage | Supplementary type, publish-version guard | 0.4.9 |
| 9 | UI/UX | Desktop-first, English | RTL + accessibility + consistent states | 0.4.10 |
| 10 | Tests | Unit/API only | Feature tests for each batch | continuous |

---

## 6. Batch plan (mapped to brief)

| Batch | Scope | Proposed release | Status |
|---|---|---|---|
| 1 | Audit + baseline (this document) | — | **Done** |
| 2 | Release-notes fix + Syllabus & Papers enhancement | 0.4.6 | **Done** |
| 3 | Interactive Lessons enhancement | 0.4.7 | **Done** |
| 4 | Distance Learning structure/resource categories | 0.4.8 | Pending |
| 5 | Exams: supplementary + guards | 0.4.9 | Pending |
| 6 | Integration + RTL/accessibility | 0.4.10 | Pending |
| 7 | Regression + release prep | each release | Continuous |

---

## 7. Priority summary

- **P0** — Release history data regression (X10 / V-1).
- **P1** — Accreditation wording guard in Distance Learning (C9).
- **P2** — Syllabus tree/history/session (A3–A12), lesson-plan register, paper/bank depth,
  lesson media upload, DL session link + exam categories, supplementary exams, RTL, tests.
- **P3** — Auto status, textbook fields, approval workflow, promotion rules, analytics.

---

## 8. Owner decisions needed before Batch 2

1. **Version name:** proceed as **0.4.6** (repo convention), not 4.6/4.7. — **Approved.**
2. **Syllabus depth:** add *optional* board/textbook fields (default-safe), or keep current shape? — **Deferred** (not required for 0.4.6).
3. **Session model:** reuse `AcademicSession` for syllabus session selection (recommended) instead of a new field. — **Resolved without a new model:** the filter reads existing `Syllabus.academicYear` values; `AcademicSession` remains the system session lifecycle and is not duplicated.
4. **Accreditation wording:** confirm all Distance Learning programs are internal and must be labelled so. — Pending owner review (Batch 4).
5. **Batch 2 scope:** confirm "release-notes fix + syllabus tree/history/session filter" as the 0.4.6 package. — **Approved and delivered.**

Batch 1 changed no application code and touched no production data. Batch 2 changes are listed below.

---

## 9. Batch 2 completion report — v0.4.6

**Status:** **published and installed.** The signed release is live on GitHub and active on the
installed server. The first activation attempt hit an unrelated port conflict on the host; it rolled
back safely and the retry succeeded (see §9.8).
**Release:** [`v0.4.6`](https://github.com/faheemtaj29/School-System/releases/tag/v0.4.6) — tag
`v0.4.6` at commit `3c4c4be63324993532986434b4e2f6e3d340e296`; `0.4.6` is the top entry in
`src/backend/data/releases.json`.

### 9.1 Scope delivered

1. **Release-history regression fix (P0).** Restored the missing `0.4.4` and `0.4.3`
   entries in the correct descending order.
2. **Syllabus curriculum workspace (P2).**
   - Expandable per-unit curriculum tree with per-topic editing (add/remove/rename).
   - Editable unit big idea, term, week range and status inside the tree.
   - Academic-session selector that opens the current or any earlier saved year.
   - Version history panel with compact summaries and one-click restore.
   - Saved draft and publish actions preserved.

### 9.2 Files changed

| File | Change |
|---|---|
| `src/backend/data/releases.json` | Restored 0.4.4/0.4.3; added 0.4.6 notes |
| `src/backend/lib/syllabusHistory.ts` | New pure history/year helper (no DB access) |
| `src/backend/models/ELearning.ts` | Optional `revisions[]` on `Syllabus` (additive, default `[]`) |
| `src/backend/services/elearning.service.ts` | Save captures prior version; history/restore/years; list excludes revisions; shared teacher scope check |
| `src/backend/controllers/modules.controller.ts` | `syllabus-years`, `syllabus-history`, `restore-syllabus` |
| `src/app/(app)/academics/page.tsx` | Session selector, tree editor, history panel, restore |
| `src/app/globals.css` | Syllabus tree styles (responsive, focus-visible) |
| `scripts/syllabus-history.test.mjs` | 7 unit tests for cap, summaries, year validation, restore guard |
| `SYSTEM-INDEX.md` | Regenerated inventory |

### 9.3 Behaviour and safeguards

- Every save keeps the **version being replaced**; the live document stays current.
- History is capped at **25** versions to bound document size.
- `listSyllabi` and `coverage` now exclude `revisions`, so normal syllabus reads stay small;
  only the history endpoint returns compact summaries (no unit bodies).
- Restore appends the replaced state to history first, so restoring is itself reversible.
- Teachers can only read or restore history for classes/subjects assigned to them; one shared
  scope helper is now used by save, status change and restore.
- Session selection reads existing `academicYear` values — no duplicate session collection and
  no change to the active-school-session lifecycle.
- Invalid/missing year input falls back to the running April–March session.

### 9.4 Data safety / compatibility

- `revisions` is optional with a default of `[]`; existing syllabus documents load unchanged.
- **No migration is required** and none was added.
- No collection, page, API route or navigation item was duplicated or removed.
- The source-tree checks did not touch production data. On the installed server every update takes a
  pre-update database backup; the failed first attempt (§9.8) restored that backup during its
  automatic rollback, and the successful retry took a fresh backup before switching. No school
  record was lost or edited by the upgrade or the repair.

### 9.5 Verification evidence

| Check | Result |
|---|---|
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** — 0 errors; warnings are the repo-wide pre-existing React rule |
| `npm test` | **PASS** — 85/85, including 7 new syllabus-history tests |
| `node scripts/release/verify-package.mjs --source . --version 0.4.6` | **PASS** |
| `node scripts/migrations/run.js check` | **PASS** — 7 migration files |
| `npm audit --audit-level=high` | **PASS** — no high/critical advisories (7 low/moderate only) |
| Signed publisher (`deploy\windows\Publish-Release.ps1`) | **PASS** — stable/latest release with three assets; D: artifacts refreshed |
| Production build, packaged login smoke, 32 module reads, field readback/marks/payroll smoke | **PASS** |
| Isolated `0.4.5` → `0.4.6` upgrade with data preserved | **PASS**, no pending migrations |
| Installed-server activation | **PASS** after the port-conflict retry (§9.8) |

### 9.6 Known limits

- No browser E2E suite exists; the UI is covered by typecheck/build and the packaged module smoke.
- Revision history records **content** changes. Unit-status changes remain progress data and are
  still visible through coverage, not as restorable content versions.
- Restoring an old version does not delete newer versions; it adds a restore entry.

### 9.7 Rollback

- The signed updater keeps the previous installed version available for rollback.
- Since no migration was added, rollback has no schema step.
- Older application code simply ignores the optional `revisions` field.
- The failed first activation exercised this path: it restored `0.4.5` and the pre-update database
  backup automatically, then quarantined the candidate (§9.8).

No production data was lost. No schema was migrated. No unrelated module was modified.

### 9.8 Post-publish installation and incident record

The release itself was correct. The first activation on the installed server was blocked by a
pre-existing host problem, rolled back safely, and succeeded on retry.

- **Symptom.** The automatic update stopped at “Restarting and checking the server” with
  `Application 0.4.6 did not pass its MongoDB and database migration health check on port 3002`,
  restored `0.4.5`, and quarantined `0.4.6` in `rejected.txt`.
- **Root cause.** Since the 22:45 (local) boot, a legacy scheduled task `\Sabaq School Server` had
  been running `runtime\run-app.ps1` directly, outside the Windows service. Its node process
  (SYSTEM, PID 5428) kept serving `0.4.5` on port 3002 after the task wrapper exited. Every WinSW
  service child then failed with `EADDRINUSE` and exited 1, so the updater’s health check always
  reached the old `0.4.5` process. A duplicate pm2-managed `school` app from the source checkout was
  retrying the same port as well.
- **Remediation.** Deleted the pm2 `school` entry and saved an empty process list; disabled the
  legacy scheduled task; terminated the orphan node; restarted and verified the service on `0.4.5`;
  cleared the stale `rejected.txt`; the signed maintenance task then downloaded and installed `0.4.6`
  normally (`downloading` 18:22:55Z → `installed` 18:23:36Z).
- **Result (2026-12-07T18:23:36Z).** `active.txt` = `0.4.6`; authenticated health check passed with
  `migrationsPending = 0`; update phase `installed`; service `SabaqSchoolApp` Running with port 3002
  owned by its own child (`node` ← `powershell` ← `SabaqSchoolApp.exe`); root page HTTP 200; no
  service terminations after activation; `versions\0.4.5` retained for rollback.
- **Data safety.** The failed attempt’s rollback restored
  `backups\20261207T180803Z-0.4.5-…`; the retry took `backups\20261207T182326Z-0.4.5-…` before
  switching. No school record was dropped or edited by the repair.
- **Follow-up for other installs.** Port 3002 must have exactly one owner: the `SabaqSchoolApp`
  service. Before diagnosing an update failure, check for a legacy `\Sabaq School Server` scheduled
  task and for a second pm2 / `local-server` copy.

**Signed assets (SHA-256):**

| Asset | SHA-256 |
|---|---|
| `school-update.zip` (49,047,271 bytes) | `1e0b0a3239edd2b2f133061a44f70d2936b3d74a8c12abc23dd71f7ffc1509ee` |
| `Sabaq-School-Server-Setup-0.4.6-x64.exe` | `88da24b8f2bd0987befacc333a74f3528c3ad003a92d1c8985692f61fc08deae` |
| `Sabaq-School-Server-Source-0.4.6.zip` | `6bc59486f8f453d297942d7ec1c2b576b8247da71c6a5f86725ce62ac9a58e76` |

---

## 10. Batch 3 completion report — v0.4.7

**Status:** implemented, verified locally, published as **v0.4.7** and installed on the school server
(§10.6).
**Release:** `0.4.7` is the top entry in `src/backend/data/releases.json`.

### 10.1 Scope delivered

1. **Flashcards (P2).** The existing `VisualLesson.interactive` block now carries up to 20
   front/back cards. The teacher editor adds, edits, reorders and removes cards, and the student
   player turns cards over on tap or keyboard activation.
2. **Matching pairs (P2).** Up to 12 left/right pairs with unique labels. The right column is
   shuffled per lesson view, students choose a left item then its partner, the matched count updates
   live, and a reset action clears the attempt.
3. **Media upload (P2 / X7).** The existing `/api/uploads/lecture` route accepts
   `kind=visual` for PNG, JPG, GIF, WebP, AVIF, MP4, WebM, MOV, MP3, M4A, WAV and OGG files up to
   50 MB. Files are stored privately under `storage/uploads/visual-lessons` and served through the
   existing `/api/uploads/files/...` route. No new upload or download route was added.
4. **Audio and in-page media (B3).** Lessons gained an optional `audioUrl`; the player embeds image,
   audio and direct video files with native controls instead of only linking out. External links keep
   working.
5. **Answer-key hardening.** The student portal payload no longer contains quiz `correctChoice`
   values. The server still grades the submitted attempt and returns a per-question boolean result,
   so students see their score without receiving the key. Parent views keep the keys so a parent can
   supervise practice.
6. **Single-question attempts.** A lesson with only the main question now saves the attempt; before,
   only lessons with additional questions reached the progress API.
7. **Presentation and accessibility.** Flashcards, matching, media and quiz states use the existing
   green design system, responsive grids and an RTL text direction for Urdu lessons. Toggle buttons
   expose `aria-pressed`, results use `role="status"`, and media/upload controls have labels.

### 10.2 Files changed

| Area | File |
|---|---|
| Pure lesson helpers and types | `src/lib/lessonQuiz.ts` |
| Lesson model (additive fields) | `src/backend/models/ELearning.ts` |
| Lesson API validation | `src/app/api/learning/visual-lessons/route.ts` |
| Private upload branch | `src/app/api/uploads/lecture/route.ts` |
| Private file authorization | `src/app/api/uploads/files/[...path]/route.ts` |
| Student payload sanitisation | `src/app/api/portal/learning/route.ts` |
| Server-graded attempt response | `src/app/api/portal/learning/progress/route.ts` |
| Student player | `src/components/EarlyLessonPlayer.tsx` |
| Teacher editor | `src/app/(app)/visual-lessons/page.tsx` |
| Portal integration | `src/app/(app)/portal/page.tsx` |
| Player/editor styles | `src/app/globals.css` |
| Tests | `scripts/lesson-activities.test.mjs` |
| Release notes | `src/backend/data/releases.json` |

### 10.3 Data model and backward compatibility

- New fields are optional: `VisualLesson.audioUrl`, `interactive.flashcards` and
  `interactive.matching`. No migration is required and no index changed.
- Existing lessons keep playing: the player treats missing activities as empty and still prefers the
  legacy `prompt` / `choices` question.
- The student payload change is additive for clients: a missing `correctChoice` only removes local
  pre-checking; the final score now comes from the server response.
- Older installed application versions ignore the new optional fields if a rollback occurs.

No collection, page, API route, navigation item or folder was added or removed. The module still
uses the existing class, subject, syllabus and progress relationships.

### 10.4 Security and privacy checks

- **Answer keys.** Verified by the `withoutAnswers` test: student content loses the main and
  additional keys, and the source object is not mutated. Server grading still uses the stored keys.
- **Private media.** The file route only serves a `visual-lessons` file when its URL is referenced by
  a `VisualLesson`. Admins always pass; teachers must be assigned to that class and subject; students
  and parents must belong to the lesson's class, and the lesson must be published. Draft media
  therefore stays staff-only.
- **Uploads.** Teacher/admin role, extension allow-list and 50 MB limit are enforced by the existing
  route; students cannot use the visual-lesson upload kind.
- **Unpublished content.** The portal query still filters `status: "published"` and the class scope,
  so draft lessons and their media never reach students.

### 10.5 Verification

| Check | Result |
|---|---|
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** — 0 errors (same pre-existing `react-hooks/set-state-in-effect` warning class) |
| `npm test` | **PASS** — 94/94, including 9 new lesson-activity tests |
| `npm run build` | **PASS** — 181 routes generated |
| `node scripts/release/verify-package.mjs --source . --version 0.4.7` | **PASS** |
| `node scripts/migrations/run.js check` | **PASS** — 7 migration files, none pending |
| `npm audit --audit-level=high` | **PASS** — no high/critical advisories (7 low/moderate only) |

### 10.6 Publication and installation

**Published:** 2026-12-07T18:50Z through the signed publisher
(`deploy\windows\Publish-Release.ps1`). Source tag `v0.4.7` points to commit
`d0496fc4c578ee90b9e55aa095fd4e376e72e1cc`; the source tag was pushed and verified against the
packaged commit before the draft release was uploaded.

| Asset | SHA-256 |
|---|---|
| `school-update.zip` | `6c54cf1930aea121077688335999441ae2cf7ff53f7a7ae8627672e69df8cfdd` |
| `Sabaq-School-Server-Setup-0.4.7-x64.exe` | `1afbbe5d3c56a8847407971be6ff3274da7752fbbcbefb4cccc226a234b62ed8` |
| `Sabaq-School-Server-Source-0.4.7.zip` | `c9feb95e76014401bb03577d94f51232e91a539b2a2c232a6147d8c61ddaf19e` |

**Publisher verification:** source gate, typecheck, lint, production build (181 routes), packaged
login/manifest/asset smoke, isolated-database admin journey, 32 module reads, field readback for
timetable/lessons/distance courses/exams/payroll, isolated `0.4.6 → 0.4.7` upgrade with data
preserved, and installer compile all passed. The signed assets were mirrored and hash-verified in
`D:\Sabaq-v0.1.9`.

**Installed server:** the automatic updater detected 0.4.7 at `2026-12-07T18:53Z`, downloaded and
verified the signed package, and installed it at `2026-12-07T19:08:13Z` after the standard
10-minute admin window. `active.txt` now reads `0.4.7`; the update journal reports phase
`installed` (written only after the version-specific health check and zero pending migrations).
Verification after activation:

- `SabaqSchoolApp` service **Running**; the app listener on port 3002 belongs to its child Node
  process (`pid 6656`), not a second copy. pm2 has no managed apps.
- Root page returns **HTTP 200**; no service crash or error events were logged in the surrounding
  25 minutes.
- Maintenance log shows `No pending migrations.` and `Installed release 0.4.7.`.
- `versions\0.4.6` is retained (plus the retired copy) for rollback; the pre-update database backup
  `20261207T190801Z-0.4.6-…` was written by the updater.


### 10.7 Known limits

- Flashcards and matching are formative activities; only the quiz questions feed the existing
  per-question analytics.
- An uploaded file becomes readable after the lesson that references it is saved; unreferenced
  uploads are not automatically deleted.
- No disposable clean Windows VM is available, so the packaged checks and isolated upgrade are the
  installer evidence; any pending Windows service check is reported explicitly.

### 10.8 Rollback

- No migration or index changed, so rollback has no schema step.
- The signed updater retains the previous installed version.
- Older application code ignores `audioUrl`, `flashcards` and `matching`; existing records remain
  readable.



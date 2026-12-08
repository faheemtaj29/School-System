# Sabaq School Management System — Audit Report

**Date:** 2026-11-30
**Target:** `C:\Users\fahee\Downloads\School-System-complete\School-System`
**Scope:** Security, code/build health, architecture and feature completeness (full audit).
**Method:** Read-only source review + `npm run typecheck`, `npm run build`, `npx eslint src`, `npm audit`.

---

## Executive summary

The application is substantial and genuinely layered: **152 API routes, 73 pages, 37 controllers, 50 services, 40 models**. It builds successfully, TypeScript is clean, and all frontend `fetch()` calls and internal links resolve to real routes. Authentication, password reset, OTP and public-token handling are implemented more carefully than expected. That is a solid base.

The delivered folder still has several issues that need attention before it is used or shared further:

1. **A working JWT signing secret is shipped in `.env.local`** — anyone with this folder can forge an admin session. Rotate it immediately.
2. **Next.js 16.3.1 has critical advisories**, including unauthenticated RCE on Windows-hosted servers — directly relevant to this deployment. A non-breaking fix (16.4.6) is available.
3. **Broken access control (IDOR) gaps** let students/parents read another class's result cards and let teachers write attendance for students outside their classes.
4. **Built-in-role JWTs are never revalidated** for 7 days, so deactivated/demoted users keep access.
5. **`npm run lint` fails** because ESLint scans five leftover `.next-*` build folders; this breaks the `npm run check` CI gate.
6. **Documentation is materially stale** (17 of 152 API endpoints documented); a second, non-functional data model sits beside the live one.
7. **Critical business logic (auth, fees, accounting, results, RBAC) is essentially untested.**

---

## Resolution status (updated after remediation)

**Fixed:** C1 (JWT secret rotated), C2 (Next.js 16.4.6; `npm audit` 0 vulnerabilities),
H1 (rate-limit IP spoofing), H2 (DB-revalidated sessions), H3/H4 (IDORs), H5 (ESLint
ignores), H6 (dependency upgrades), H10 (explicit security headers), M1 (teacher class
scoping), M3 (expiring share links), M4 (Zod on tax/party writes), M5 (content creation
scoping), M6 (error echo + Linux PDF sandbox), M8 (backup audit log), M10 (payroll test
enabled — 12 tests pass), M12/M13 (build/lint warnings), plus docs and CHANGES.txt.

**Still open / needs a decision:**
- **H9** — two data models remain. Choose whether to retire `AcademicFoundation` /
  `FeeFoundation` and the disabled staged migration, or finish the migration. I did not
  delete either without your confirmation because it affects stored data.
- **M2** — `requireAuth` still skips the role gate for custom staff roles when a
  permission is supplied. This appears intentional (delegated staff access); tightening
  it could lock staff out of modules. Left unchanged pending your policy decision.
- **M7** — lecture uploads still write to `public/uploads/`. Safe today (auth, size caps,
  MIME allowlist, sanitized names) but ideally served via an authorized route.
- 44 `react-hooks/set-state-in-effect` warnings remain; they are explicitly downgraded to
  warnings in `eslint.config.mjs` because the app loads data on mount throughout.

---

## Findings by severity

Tags: **[S]** Security · **[B]** Build/code health · **[A]** Architecture/completeness

### CRITICAL

#### C1 — [S] Shipped JWT signing secret in `.env.local`
- **Evidence:** `.env.local:8` contains a real 64-hex-character `JWT_SECRET` (and a local MongoDB URI without credentials). `.gitignore:40` hides it from Git, but the value is present in the delivered ZIP/folder.
- **Risk:** `src/backend/config/env.ts:17-29` signs sessions with this value, and the production guard only checks `length >= 32` and `!startsWith("change-me")` — the shipped value passes. Anyone holding the archive can mint an admin JWT and take over the system.
- **Fix:** Rotate `JWT_SECRET` now (new 64+ random hex string). Replace `.env.local` in any distributed copy with a fresh copy of `.env.local.example`. Add a packaging pre-check that refuses to include `.env.local`, `backups/`, `.next*`, logs and the `.exe`. If any URI/credential in the file is real, rotate that too.

#### C2 — [S] Next.js critical advisories (unauthenticated RCE, Windows-hosted RCE)
- **Evidence:** `package.json:31` pins `next` 16.3.1; `npm audit` flags 16.0.0–16.4.4 as **critical**, fix at **16.4.6** (non-major). Advisories include **unauthenticated RCE on Windows-hosted servers** (`GHSA-p293-qw3h-jr36`, fixed <16.3.3), SVG/AVIF image-optimization RCEs, `next/og` ImageResponse RCE, `use cache` RCEs, SSRF in image optimization, SSG/ISR cache poisoning, and cross-client response injection on self-hosted servers.
- **Risk:** The app ships Windows launchers and uses `output: "standalone"` for Windows (`next.config.ts:4`) — the affected deployment mode.
- **Fix:** `npm install next@16.4.6` (or later), re-run `npm audit`, and re-run `npm run build`.

---

### HIGH

#### H1 — [S] Rate limits bypassable via spoofed `X-Forwarded-For`
- **Evidence:** `src/backend/lib/rateLimit.ts:44-48` trusts XFF/X-Real-IP unconditionally; used by login throttle (`auth.controller.ts:29`) and public chat (`chat.controller.ts:20-22,42,46`). Applicant login is keyed only on email (`src/app/api/site/applicant/route.ts:33`). The limiter is in-memory/per-process (`rateLimit.ts:9`).
- **Fix:** Trust proxy headers only from configured proxies; use DB-backed lockout keyed by account + real IP; use a shared store for multi-instance deployments.

#### H2 — [S] Built-in-role JWTs never revalidated — deactivated/demoted users keep access for 7 days
- **Evidence:** `src/backend/services/accessRole.service.ts:28-29` returns the JWT session unchanged for non-custom roles; session lifetime is 7 days (`src/backend/lib/session.ts:24`). Custom staff roles *are* re-checked against MongoDB (good), but admins/staff/teachers/students/parents are not. No revocation/`jti`.
- **Fix:** Check `isActive`/`role` from the DB on every protected request for all roles, or add token-version revocation with shorter access tokens.

#### H3 — [S] IDOR: any student/parent can read an entire class's result cards
- **Evidence:** `src/backend/controllers/modules.controller.ts:734-756` (`GET /api/reports?type=result-cards`) allows student/parent and passes caller-supplied `classId` to `reportsService.resultCardsBatch`, which returns all students in that class (`reports.service.ts:198-242`). The `transcript` case (`:758-770`) and `examCenterController.results` (`examCenter.controller.ts:247-251`) correctly scope to the caller's child — this endpoint is the outlier.
- **Fix:** Force-filter to `resolveChildren()` for student/parent, as done in `examCenter.controller.ts:247-251`.

#### H4 — [S] Teacher IDOR: single-student attendance for arbitrary student ID
- **Evidence:** `src/backend/controllers/studentProfile.controller.ts:67-74` (`POST /api/students/[id]/attendance`) only checks `requireAuth(["admin","teacher"])`; no `canSeeStudent`/class check. Bulk attendance does enforce it (`attendance.controller.ts:67-69`).
- **Fix:** Add the same class-scope check before `markAttendance`.

#### H5 — [B] `npm run lint` scans build artifacts and fails
- **Evidence:** `eslint.config.mjs:20-26` ignores only `.next/**`, `out/**`, `build/**`, `next-env.d.ts` — not `.next-local-prod`, `.next-preview`, `.next-production` or `.next-windows-release`, all present in the folder. `npm run lint` reported **115,873 problems (37,426 errors)**, almost all in `.next-local-prod/server/app/.../*.js`. `npm run check` = `lint && typecheck`, so this breaks the quality gate.
- **Fix:** Add the other `.next*` folders to `globalIgnores` (e.g. `".next*/**"`), then re-run `npm run lint`.

#### H6 — [S/B] High-severity dependency vulnerabilities
- **Evidence:** `npm audit`: 5 high — `mongoose` 9.0.0–9.11.3 (sanitizeFilter bypass, prototype pollution via `Schema.virtual()`, inherited-property poisoning), `sharp` (libheif/librsvg CVEs), `js-yaml`, `brace-expansion`, `source-map-js`; 9 moderate (`@typescript-eslint/*`, `minimatch`, `exceljs`/`uuid`).
- **Fix:** `npm audit fix` for non-breaking items; upgrade `mongoose` past 9.11.3; review the `exceljs` fix (requires major downgrade to 3.4.0 — assess rather than blindly downgrade).

#### H7 — [A] "Thin routes → controllers → validators → services" only true for older modules
- **Evidence:** ~16 of 152 routes contain inline auth + validation + DB logic, e.g. `src/app/api/learning/visual-lessons/route.ts:1-63`, `src/app/api/site/careers/admin/route.ts:8-9`, `src/app/api/academics/artifacts/route.ts:55-145`, `src/app/api/assistant/analytics/route.ts:19-34`, `src/app/api/portal/papers/route.ts:16-33`, `src/app/api/portal/learning/route.ts:14-35`, `src/app/api/messages/attachment/route.ts:23`, `src/app/api/public/message-attachment/[token]/route.ts:11`, `src/app/api/settings/signature/route.ts:27`. Ten controllers import models/`dbConnect` directly (e.g. `feeBilling.controller.ts:16-18`, `examCenter.controller.ts:2,4`, `photo.controller.ts:5,9-11`). Only 11 validator files exist; 14 controllers define Zod inline.
- **Risk:** Security/validation fixes must be applied in many places; inconsistency invites missed authorization checks.
- **Fix:** Move validation, authorization and DB work into services/controllers for those routes, starting with `learning/*`, `portal/*`, `site/*`, `campus`.

#### H8 — [A] Documentation is stale and misstates the system
- **Evidence:**
  - `src/app/api/README.md:15-49` lists ~17 endpoints; 152 exist. Undocumented: assistant/AI, campus, platform, homework, e-learning, site, public, portal, chat, taxes, programs, access-roles, numbers, frontdesk.
  - `src/backend/README.md:55-67` lists 9 modules vs. 37 controllers / 50 services / 40 models.
  - `SCOPE.md:38-41` marks **File uploads, Multi-campus, Audit log** as ⬜ Planned — all are live (`/api/uploads/lecture`, photo routes, `/api/campus` + page, `AuditEvent` in `src/backend/models/Platform.ts:262-263`).
  - `SCOPE.md:47` lists Homework, Parent/Student portals, Library, Transport as "Planned next" — they exist.
  - `README.md:101` claims routes are "thin — only call controllers" (contradicted by H7).
  - `CHANGES.txt:2,5-9` names commit `cf36153`; actual HEAD is `e0f79fc`.
  - `STRUCTURE.md` omits `ARCHITECTURE/`, `deploy/`, `scripts/`, `backups/`.
- **Fix:** Regenerate the API doc from the route tree; update the module table; correct the ✅/⬜ entries and commit hash.

#### H9 — [A] Forked, non-functional normalized schema beside the live one
- **Evidence:** `scripts/migrations/20261129_003_student_foundation_backfill.js:11` sets `enabled = false`; `up()` (`:116-120`) always throws by design; the 130-line `stagedBackfill()` (`:123-253`) is never exported or called. `npm run db:migrate` (`scripts/migrations/run.js:71-93`) therefore never creates Campus/StudentEnrollment/Guardian/FeeInvoice/FeeReceipt. The models exist (`src/backend/models/AcademicFoundation.ts`, `FeeFoundation.ts`, exported at `models/index.ts:21-22`) but no service or controller imports them. No rollback/down support.
- **Fix:** Decide explicitly: retire the two models + staged migration, or finish the backfill with a verified-backup/preflight gate and migrate the services. Do not leave both.

#### H10 — [S/A] Fragile auth boundary in middleware
- **Evidence:** `src/proxy.ts:25` declares the entire `/api/auth` namespace public; current handlers compensate individually (`password.controller.ts:51,64,78`; `auth.controller.ts:81`), so any *new* `/api/auth/*` route is public by default. `/api/settings/logo` is wholly public at this layer. Separately, `src/proxy.ts:30-37` early-returns for any path containing `.` and prefix matching is unanchored — no dotted API route exists today, so a future one would silently become public.
- **Fix:** Replace path-prefix allow-listing with explicit per-route public exceptions and an explicit static-asset allowlist; add a CI check that fails when a new `/api/auth/*` route has no internal guard.

---

### MEDIUM

#### M1 — [S] Teacher "see any student" bypasses class scoping on several endpoints
- **Evidence:** `src/backend/lib/portal.ts:61-65` returns `true` for all teachers. Affects photo GET (`photo.controller.ts:41`), notes (`studentProfile.controller.ts:31,44,59`), semester GET (`students/[id]/semester/route.ts:8-12`). Other endpoints do enforce assignment (`student.controller.ts:22-30,76`), so enforcement is inconsistent.
- **Fix:** Make `canSeeStudent` teacher/class-aware.

#### M2 — [S] `requireAuth` ignores role gate for custom-role users
- **Evidence:** `src/backend/lib/http.ts:35-41`: when `accessRoleKey` is present, only `permission` is checked and `roles` is skipped. Routes like `requireAuth(["admin"], "perm")` (`site/applicant/office/route.ts:6,13`) can be reached by any custom staff role holding that permission. Permissions are re-read from MongoDB (`accessRole.service.ts:28-36`), so this is a consistency/design gap.
- **Fix:** Enforce role **and** permission together.

#### M3 — [S] Share/challan links never expire
- **Evidence:** `src/backend/lib/challanLink.ts:9-24,34-50` signs IDs + HMAC with no `iat`/`exp`. A valid challan token exposes student name, admission no, father name, parent phone and class (`feeBilling.controller.ts:858-865`). Tokens are unguessable but permanent if leaked.
- **Fix:** Add signed expiry and revocation/secret rotation.

#### M4 — [S] Raw unvalidated JSON on some mutating endpoints
- **Evidence:** `tax.controller.ts:27,38`; `party.controller.ts:36,60-86,100` (calls `data.name.trim()` at `party.service.ts:98` → 500 on object); `modules.controller.ts:1242,1257` (`b as never`). Mongoose coercion/strict mode blocks straightforward operator injection; no `$where` or unescaped user regex found (inputs escaped at `party.service.ts:75,100,129`, `auth.service.ts:237-239`).
- **Fix:** Add Zod schemas for all request bodies.

#### M5 — [S] Teachers can create content outside assigned classes/subjects
- **Evidence:** `homework.service.ts:70-85` (create has no assignment check; update/remove check only authorship at `:88-121`); `elearning.service.ts:1359-1377` (`addQuestion` lacks the scope check that `removeQuestion` has at `:1380-1394`).
- **Fix:** Apply assignment checks on create, not only on update/remove.

#### M6 — [S] Puppeteer sandbox disabled + raw error echo
- **Evidence:** `pdf.ts:37` uses `--no-sandbox` while rendering user-controlled print content with the user's cookie; `documentSend.controller.ts:68` returns `e.message` verbatim on 500.
- **Fix:** Keep the sandbox on / run in an isolated container; return generic client errors and log details server-side.

#### M7 — [S] Uploads written to publicly served writable directory
- **Evidence:** `src/app/api/uploads/lecture/route.ts:38-44` writes to `public/uploads/`, which is bypassed by `proxy.ts:33`. Mitigated by auth, size caps (`:23-26`), extension/MIME allowlists (`:7,27-36`) and filename sanitization (`:40`); no path traversal or script extension found.
- **Fix:** Store outside `public/` and serve via an authorized route.

#### M8 — [S] Backup exports credential hashes
- **Evidence:** `schoolProfile.controller.ts:66-93` — admin-only, `Cache-Control: no-store`, but includes bcrypt hashes / reset-token hashes from all collections.
- **Fix:** Owner-only restriction plus audit-logged downloads; encrypt backups at rest.

#### M9 — [S] Missing global security headers / CSRF token
- **Evidence:** `next.config.ts:1-13` sets none. Mitigated by `httpOnly`/`secure`/`sameSite:lax` cookies (`cookies.ts:13-19`) and no state-changing GETs found.
- **Fix:** Add security headers; consider `strict` same-site or CSRF tokens.

#### M10 — [A] Critical business logic is effectively untested
- **Evidence:** Only 2 test files / 8 assertions: `scripts/db/verify-backup.test.js` (2) and `scripts/db/normalization-preflight.test.js` (6). No tests for auth, RBAC, fee calculation, accounting posting, results/grading, migrations or API routes. `scripts/test-payroll-ledger.cjs` is a real `node:test` suite (`1-40`, journal balancing) but is excluded by `package.json:17` (`"node --test scripts/**/*.test.js"`) because it ends in `.cjs`, so CI never runs it.
- **Fix:** Rename to `scripts/test-payroll-ledger.test.js` (or broaden the glob), then add tests for auth, fee posting, journal balancing and result grading.

#### M11 — [A] Dead prototypes and stubbed "AI"
- **Evidence:** `ARCHITECTURE/GAP_ACTIONS.md:72-74` says `src/backend/lib/{branch,customFields,workflowEngine,moduleLoader}.ts` are unimported prototypes; grep confirms zero imports. `branch.ts:14-35` returns stubs (`// placeholder logic` at `:34`). `src/backend/services/campus.service.ts:107-121` is a hardcoded template returning `"AI stub response for ..."`; default provider is `"stub"` (`campus.service.ts:966`, `models/CampusModules.ts:530`).
- **Fix:** Delete the unused prototypes; either wire a real provider or relabel the "Assistant / Campus AI" claims in `SCOPE.md:65`.

#### M12 — [B] Build warnings
- **Evidence:** `next build` succeeded but emitted duplicate Mongoose schema indexes on `{"code":1}` (Tax), `{"phoneNumber":1}` (WhatsAppUser), `{"expiresAt":1}` (AssistantAction) — declared with both `index: true` and `schema.index()` — and unsupported `themeColor` in `metadata` export on ~50 pages (should be a `viewport` export).
- **Fix:** Remove the duplicate index declarations; move `themeColor` to `generateViewport`/`viewport`.

#### M13 — [B] One ESLint error + 47 warnings in `src`
- **Evidence:** `npx eslint src` → **48 problems (1 error, 47 warnings)**:
  - error: `src/components/accounting/QbVoucher.tsx:933` — unescaped `'` (`react/no-unescaped-entities`).
  - 44 × `react-hooks/set-state-in-effect` (data-loading effects across most `(app)` pages and forms — deliberately downgraded to a warning at `eslint.config.mjs:16-18`).
  - 2 × `@typescript-eslint/no-unused-vars` (`src/app/api/assistant/analytics/route.ts:10` unused `session`; `src/app/(app)/portal/page.tsx:119` unused `index`).
  - 1 × `react-hooks/exhaustive-deps` (`src/app/(app)/visual-lessons/page.tsx:9` missing `load`).
- **Fix:** Escape the apostrophe, remove the unused variables, add the missing dependency; revisit the effect pattern later.

#### M14 — [A] Repository hygiene / reproducibility
- **Evidence:** Five build directories shipped: `.next`, `.next-local-prod`, `.next-preview` (**32,587 files**), `.next-production`, `.next-windows-release`; plus `node_modules` (~31,834 files). `tsconfig.json:35-45` enumerates type dirs from all five. `backups/` contains 122 files including DB dumps and personal-data ZIPs (gitignored but shipped). `production-build.log` / `production-build-error.log` are zero-byte and untracked. `School System.exe` and `tsconfig.tsbuildinfo` are present. `next.config.ts:4,11` switches `output: "standalone"` and `distDir` on undocumented env vars (`SCHOOL_WINDOWS_PACKAGE`, `SCHOOL_DEV_DIST_DIR`). Uncommitted edit to `src/app/(app)/settings/page.tsx` (11-line help section referencing `scripts/setup-google-drive-backup.ps1`).
- **Fix:** Remove stale build dirs/logs/.exe before packaging; commit or stash the pending edit; document the `SCHOOL_*` env vars.

---

### LOW

#### L1 — [S] Weak-secret guard only applies in production
- **Evidence:** `src/backend/config/env.ts:23-28` checks JWT secret strength only when `NODE_ENV === "production"`; development accepts short/`change-me` secrets.
- **Fix:** Enforce minimum length in all environments.

---

## What is done well (verified)

**Security:**
- Password reset: 32-byte random tokens, SHA-256 at rest, single-use, 1-hour expiry, 3/hour/account, constant "ok" response, strength checks — `password.service.ts:38-44,47-54,61-75,121-135`.
- Setup/registration: first-admin setup gated by zero users (`auth.service.ts:77-86`); `/api/auth/register` requires matching active admission + email (`:112-140`) — not open registration. Login uses exact email + Zod (no NoSQL operator injection).
- Applicant OTP: HMAC-hashed, constant-time, 5 DB-backed attempts, hashed sessions — `admissionApplicant.service.ts:13-18,35-44,60-74`.
- Public tokens: HMAC + `timingSafeEqual` (`challanLink.ts:9-24,34-50`); attachment tokens 256-bit random, hashed, 48-hour expiry (`messages/attachment/route.ts:20-25`).
- RBAC: nearly every controller enforces `requireAuth` server-side; role mutation requires "owner" (`accessRole.service.ts:39-51,65-98`).
- Rendering: data-URL MIME + 2 MB limits and CSP/nosniff (`images.ts:6-35`); SVG signatures rejected (`signature/route.ts:39-43`); no `eval`/`new Function`; the two `dangerouslySetInnerHTML` uses are validated theme CSS (`layout.tsx:46`, `theme.ts:104-188`) and sanitized barcode SVG (`barcode.ts:23-43`).
- Destructive ops: `/api/settings/reset` admin-only with typed `RESET` confirmation, preserves admin logins (`reset.controller.ts:26-35`, `reset.service.ts:87-181`).

**Architecture / code:**
- Genuine layered backend for core modules; thin routes for most endpoints.
- Login rate limiting (`auth.controller.ts:28-35`); live role/permission re-resolution in `src/proxy.ts:39-41` via `liveAccess`.
- Good model hygiene in many places: unique/compound indexes and TTL indexes for ephemeral data (Chat, PasswordReset, MessageAttachment).
- CI quality gates exist (`.github/workflows/quality.yml:21-24`, `verify.yml:40-51`).
- Frontend wiring clean: all **116** distinct `fetch('/api/...')` URLs and all **75** internal links resolve; no broken imports.
- `tsc --noEmit` clean; `next build` compiles 171 pages successfully in ~31s.

---

## Automated check results

| Check | Result |
|---|---|
| `npm run typecheck` | ✅ Pass |
| `npm run build` | ✅ Pass (warnings: duplicate indexes, `themeColor` metadata) |
| `npm run lint` | ❌ Fail (115,873 problems, almost all from `.next-*` build folders) |
| `npx eslint src` | ⚠️ 48 problems (1 error, 47 warnings) |
| `npm audit` | ❌ 1 critical, 5 high, 9 moderate |

---

## Recommended action plan (in order)

1. **Rotate the leaked `JWT_SECRET`**; replace `.env.local` in distributed copies with `.env.local.example`; add a packaging pre-check that strips `.env.local`, `backups/`, `.next*`, logs and the `.exe`.
2. **Upgrade Next.js to 16.4.6+** and run `npm audit fix` for the other advisories.
3. **Fix the IDORs and stale-role issue** (H2–H4, M1–M2): result cards, attendance, teacher scoping, and DB-backed role revalidation.
4. **Fix `eslint.config.mjs` ignores** so `npm run check` passes; fix the one ESLint error and the small warning set.
5. **Reconcile documentation with code** (API README, backend README, `SCOPE.md`, `CHANGES.txt`).
6. **Pick one data model** — retire or finish the staged foundation migration.
7. **Tighten the auth middleware** (explicit public exceptions, not path prefixes).
8. **Add tests** for auth/RBAC, fee posting, journal balancing and grading; enable the existing payroll-ledger suite.
9. **Enforce layering** in the ~16 non-thin routes; delete the four unimported prototypes.
10. **Clean the working tree** and document the `SCHOOL_*` build env vars.

---

## Follow-up verification — 2026-12-03

This follow-up re-ran checks against the current workspace and extended the isolated MongoDB release smoke test. It supersedes the earlier check results above where they differ.

### Results

| Check | Result |
|---|---|
| `npm test` | ✅ 36 passed, 0 failed |
| `npm run typecheck` | ✅ Passed |
| `node scripts/migrations/run.js check` | ✅ Passed; one supported migration file |
| Source release gate | ⛔ Now fails closed on the unsupported local `migrations/migration-0.2.2.ts`; this was an intentional release-safety fix. |
| Isolated app + MongoDB smoke | ✅ Admin setup/login; 29 module read routes; setup health; library write/read |
| Direct MongoDB field + API readback checks | ✅ Subjects, classes, teachers, staff, students, attendance, notices, fees, inventory, settings, admissions, exam terms/date sheets/marks, payroll |
| Full `npm run lint` | ❌ Fails on untracked `migrations/migration-0.2.2.ts`: two forbidden `require()` errors; nine warnings in that file. Existing application pages also emit effect warnings. |
| `npm audit` | ⚠️ Not completed: registry DNS was unavailable (`ENOTFOUND registry.npmjs.org`). I separately checked the vendor advisories linked below: installed Next.js 16.4.6 and Mongoose 9.13.1 are above the affected version ranges in the advisories reviewed; this does not replace an audit of every locked dependency. |
| Clean Windows install/upgrade test | ⏸️ Not run on a separate clean PC/VM. |

All database smoke records were synthetic and held in a temporary local MongoDB database that was removed after the run. No installed school database was contacted. The release version remains 0.2.11; nothing was published.

### Form behavior verified

- Existing core form coverage now reads records back from MongoDB after create/edit, including clearing optional student/teacher/staff/settings fields.
- Admission submission uses an isolated applicant session, verifies submitted values in MongoDB, then checks the admin status update persisted.
- Exam term/date-sheet fields are checked in MongoDB; marks are saved, checked in MongoDB, and read back through the marks-sheet API.
- Payroll figures and line items are checked against the stored payslip.

This integration coverage is targeted; it does **not** execute every one of the 163 API routes or every input in all 73 pages. The rest of the earlier report remains a source-review finding list, not a claim of exhaustive end-to-end coverage.

### Release blockers still open

1. The untracked `migrations/migration-0.2.2.ts` is not picked up by the supported `.js`/`.cjs` migration runner, but global lint scans it and fails. It also contains a fallback `mongodb://127.0.0.1:27017/school_build` URI and a `down()` implementation that calls `deleteIndex()` with a key object. **Do not run this file.** It needs to be reconciled with the supported migration system or removed from the release source after review; its intended schema/index changes also need duplicate-data preflight before they can be enabled. The release gate now rejects unsupported migration extensions/directories, with a regression test; until this draft is resolved, publishing is blocked on purpose.
2. The `requireAuth()` implementation still skips the built-in role check for custom-role accounts when a permission is supplied. The prior report leaves this as an authorization policy decision; it was not changed during this verification.
3. `npm audit` could not reach the npm registry. The vendor advisories reviewed list Next.js versions through 16.4.4 and Mongoose versions through 9.11.3 among the affected ranges, below this lockfile's 16.4.6 and 9.13.1. The full transitive lockfile still needs a successful `npm audit` run. ([Next.js advisories](https://github.com/vercel/next.js/security/advisories), [Mongoose prototype-pollution advisory](https://github.com/Automattic/mongoose/security/advisories/GHSA-6972-9mcm-vhwj))
4. A clean Windows install/upgrade still needs to be exercised on a disposable Windows PC/VM before calling the updater production-ready for all schools.

The end-to-end form checks are implemented in `scripts/release/smoke-form-writes.mjs` and are invoked by `scripts/release/smoke-modules.mjs` during the release pipeline.

### Follow-up — release 0.2.12 module fixes (2026-12-03)

The earlier release-gate and lint notes above describe the pre-fix audit state. Since then, the unsupported TypeScript migration draft was preserved in `audit-archive/` and removed from the active migration path; the supported migration check and source gate now pass. The installed school release remains 0.2.11.

This follow-up addresses the reported incomplete Timetable screen and adds targeted fixes to Distance Learning, Interactive Lessons, Live Chat, and AI Control Center:

- Timetable reads year labels from actual class records and chooses the active school session when that session has classes. Empty and failed class lookups now show an explanation.
- Interactive Lessons now saves the question, choices and correct answer used by the student portal, validates the answer against the choices, and retains those values while editing.
- Distance Learning reports data-load failures instead of presenting them as empty modules, and Live Chat reports send/status failures while guarding duplicate actions.
- AI Control Center's unanswered, negative-feedback and model-failure totals now count all records; its tables identify that they show the latest 20.
- The release smoke now checks timetable year/class discovery, a timetable schedule and slot readback, a published interactive lesson in MongoDB, Distance Learning course and lecture writes, and AI analytics route readiness.

Checks run after these changes: the production build and typecheck pass; full `npm run lint` completes with 0 errors and 55 existing warnings; the unit suite passes 36/36; release source and package gates pass for 0.2.12; migration check passes. The signed candidate verifies, its packaged login/assets smoke passes, and an isolated MongoDB smoke passes 30 module reads plus timetable and slot lookups, interactive lesson persistence, distance course/lecture persistence, and the existing representative form/database checks. The packaged maintenance runtime also loads the pinned Mongoose 9.13.1 dependency copied from local `node_modules` when registry DNS is unavailable.

`npm audit` still needs npm registry access and was previously blocked by DNS; a clean upgrade on a separate Windows PC/VM is also still required before calling the release fully ready for school-wide rollout. The full installer could not be built because Inno Setup's `ISCC.exe` is not installed on this machine. The signed update package and source ZIP are local for review; no installed school server was changed, and nothing was published or copied into the stable D: release folder.

### GitHub release-check retry diagnosis

Ran the installed Node updater helper directly against its `latest` action. It failed with `fetch failed (ENOTFOUND)`; both `api.github.com` and `github.com` failed name resolution in this host, before any HTTP response. This points to DNS/network resolution here rather than a release-tag or signature rejection. Reading the service's protected `C:\ProgramData\SabaqSchoolServer` status/log files was denied, so those logs could not be inspected.

The runtime helper now includes the underlying Node network error code, and the maintenance task carries captured helper output into its server log and Settings → Software Updates detail. A regression test checks that this diagnostic path remains present. This code change is being folded into the local 0.2.12 candidate. A GitHub update cannot be downloaded until this host can resolve and reach GitHub; publishing the candidate will not repair that network condition by itself.
 
## Full audit - verified findings (2026-12-03, current working tree incl. uncommitted 0.2.12)

Scope: security, build health, architecture, feature completeness, data integrity, updater/installer, release pipeline. Reviewed the current working tree, not just HEAD. Two read-only audit subagents were dispatched but both failed with "Free usage limit reached"; the findings below were verified by direct reading of source, `git diff`, a throwaway local MongoDB 8.0.16 instance, and running `npm run typecheck`, `npm test`, `npm run lint`, `npm audit`.

### Environment / CI note

- **GitHub Actions cannot run**: the GitHub account is locked for a billing issue. Every job fails immediately with "The job was not started because your account is locked due to a billing issue." This is **not** a code failure. Local checks below are the substitute until billing is resolved. Also this host currently cannot resolve `registry.npmjs.org`/`api.github.com` (DNS `ENOTFOUND`); `npm audit` succeeded on retry. Published-artifact verification must be re-run when network is available.

### Release state (verified)

- `package.json` version is `0.1.0`, not the released `0.2.x`. The release gate keys off `releases.json`, so app/package version drift is harmless for signed updates but confusing for `npm`, health tooling and any consumer reading `package.json`. **Fix:** set `version` to match the release or document that it is intentionally unused.
- `src/backend/data/releases.json` now starts with **0.2.12** (`publishedAt` set) but GitHub's latest published release is **v0.2.11** (verified via GitHub API; no v0.2.12 tag, no assets). `GET /api/settings/releases` returns `latestVersion = releases[0].version` ("0.2.12") alongside `latestRelease` from GitHub. Until a signed 0.2.12 is actually published, "Published releases" is wrong and any logic keying off `latestVersion` can advertise a release that cannot be downloaded. **Fix:** only add the `releases.json` entry when the signed release is published; or mark `publishedAt` unknown and stop deriving `latestVersion` from it.
- Uncommitted 0.2.12 work (47 files, +535/-191) plus untracked additions (`mastery`, `weekly-summary`, `people-form-fields`, `public-request-path`, `Save-ReleaseArtifacts.ps1`, `Install-WithDiagnostics.ps1`, `Test-InstalledRelease.ps1`, debug `.ps1`/`.txt`, `audit-archive/`, new tests) and `dist/candidate-0.2.12` exist. Not published. **Do not delete/overwrite without user confirmation.** A signed 0.2.12 candidate must not be treated as a release.

### SECURITY findings (new; not all captured in the earlier tables)

#### S-NEW-1 [HIGH] Reset-link host-header poisoning -> account takeover
`src/backend/controllers/password.controller.ts` `originOf()` (lines 11-16) builds the reset URL from `req.headers.get("x-forwarded-host")` / `x-forwarded-proto` unconditionally. `POST /api/auth/forgot-password` is public + rate-limited. An attacker who knows a victim's email can send a request with `X-Forwarded-Host: attacker.example`; the one-time reset link is delivered to the **victim's phone** (WhatsApp/Twilio/SMS) but points at `attacker.example/reset-password?token=...`. If the victim clicks, the attacker captures `token`, then calls `POST /api/auth/reset-password`. Combined with S-NEW-2 the victim's existing session survives a password reset anyway.
**Fix:** derive origin from a configured trusted base URL (`env.publicBaseUrl`) or `req.nextUrl.origin`; only honor `X-Forwarded-Host` when `env.trustProxy` is set and the direct peer is a known proxy. Same for the admin `linkFor` path.

#### S-NEW-2 [HIGH] Password change/reset does not invalidate existing sessions
`src/backend/services/password.service.ts` `reset()` and `change()` update `user.password` only. Sessions are stateless 7-day JWTs (`src/backend/lib/session.ts`, `setExpirationTime("7d")`); `liveAccess()` (`src/backend/services/accessRole.service.ts`) re-checks `isActive`/`role`/`accessRoleKey` but **not** password version. A user who resets/changes a password (e.g. because a session was stolen) remains signed in on every existing token until it expires; `POST /api/auth/logout` clearing one cookie does not help. **Fix:** add `tokenVersion`/`passwordChangedAt` to `User`, embed it in the JWT, require equality in `liveAccess`, and bump it on password reset/change + role change. Invalidate other sessions on password change.

#### S-NEW-3 [HIGH] Production JWT-strength guard is bypassed for session signing
`src/backend/config/env.ts` `jwtSecret` enforces `length>=32` + not `change-me` in production, but `src/backend/lib/session.ts` `getSecret()` reads `process.env.JWT_SECRET` directly and only checks non-empty. `createSessionToken`/`verifySessionToken` (and the proxy `verifySessionToken`) never call `env.jwtSecret`. A weak/short `JWT_SECRET` in production would still sign/verify admin sessions. (`env.jwtSecret` is only used for challan tokens and admission-code HMAC.) The Windows installer generates a random 48-byte secret, but nothing in code enforces it. **Fix:** make `session.getSecret()` return `env.jwtSecret`; remove the duplicate `process.env` read.

#### S-NEW-4 [HIGH] Teachers can read school-wide finance, payroll and staff PII
`reportsController.run` (`src/backend/controllers/modules.controller.ts:732`) requires any authenticated `["admin","teacher","student","parent"]`, blocks student/parent only for non-transcript types, and imposes no permission. For `role==="teacher"`:
- `type=finance` -> `financeSnapshot()` returns school-wide fee totals, ledger income/expense/balance, **payroll paid+pending**, inventory value. 
- `type=overview` -> includes the same `finance`.
- `type=staff` -> `staffDirectory()` returns `Teacher.find().sort(...).lean()` with **`cnic`, `fatherName`, `taxNumber`, `basicSalary`, `allowances`, `salaryHeads`, `bankName`, `bankAccount`, `address`, `emergencyName`, `emergencyPhone`, `phone`, `email`, `dateOfBirth`, `maritalStatus`, `branchCode`, `user`** (`photoData` is `select:false`). 
- `type=inventory` -> full inventory with unit cost. 
Teachers can open `/reports` (`canOpenPage`) and hit the API directly. **Fix:** gate `finance`/`overview-finance`/`staff`/`inventory` to `["admin","staff"]` (or `accounting.read`/`staff` permission); `.select()` a minimal staff projection for `staffDirectory`; never expose salary/bank/CNIC to teachers.

#### S-NEW-5 [MEDIUM-HIGH] `GET /api/reports?type=transcript` IDOR for teachers
`reportsController` `case "transcript"`: only student/parent are forced to their own child; `teacher`/`admin` can pass any `studentId`. No `canAccessClass`/`canSeeStudent`. Unlike `studentProfile`/`examCenter`, teachers aren't scoped to assigned classes. Academic PII (`parentName`, `dateOfBirth`, grades) is exposed to any teacher. `result-cards` for teachers is likewise unscoped. **Fix:** for `role==="teacher"` require `canAccessClass(session, student.classId)` / `canSeeStudent`, or restrict `transcript` to admin + teacher-of-class. (Compare with S-NEW-4.)

#### S-NEW-6 [HIGH] Custom access roles are largely unusable; admin-only checks ignore `permissions`
`requireAuth(roles, permission)`: if `session.accessRoleKey` is set, **`roles` is ignored** and the request requires `permissions.includes(permission)`. But the majority of controllers call `requireAuth(["admin",...])` **without a permission** (e.g. 52x `requireAuth(["admin"])`, plus `["admin","staff"]`, `["admin","teacher",...]`, no-permission variants), so a custom-role staff user gets 403 on most endpoints. Meanwhile `canOpenPage()` for `accessRoleKey` opens only `/dashboard`,`/account`,`/help`, `/accounting`, `/website`, `/students`,`/classes`, `/fees`, some `/print/*` based on 4 modules (`ACCESS_MODULES = accounting, admissions, fees, students`). Pages can open but APIs reject; and `ACCOUNT`/`print` etc. This is a completeness/availability gap, and it leaves the custom-role model half-built. **Not** a security bypass (fail-closed); `owner()` still requires real `role==="admin"`. **Fix:** either (a) make custom roles resolve to an effective permission set and check permission (never require `roles.includes(role)` for accessRoleKey), passing a real permission on every protected route; or (b) explicitly reject custom roles on admin-only routes; and extend `canOpenPage` page<->permission mapping + `ACCESS_MODULES`. Add RBAC tests.

#### S-NEW-7 [MEDIUM] `public/sw.js` + proxy change - verify uploads auth after 0.2.12
0.2.12 changes `proxy.ts`: `isPublicRequestPath()` no longer makes `/uploads/*` public; instead, for a signed-in session, `/uploads/X` is rewritten to `/api/uploads/files/X`. `GET /api/uploads/files/*` requires `requireAuth()`, rejects `\`/`/`/`:`/`\0`, `realpath`s, enforces `path.relative` containment (0.2.12 hardens `safeParts` + `realpath`). `sw.js` skips `/api/*` and `/uploads/*`. This looks correct, **but** note `isPublicRequestPath` still treats `/api/auth/*` and `/api/public/*` as public and `publicFiles` includes `/api/settings/logo`. Confirm no upload path is matched by `publicPrefixes`. (Currently `publicPrefixes = ["/_next","/api/auth","/api/site","/api/public"]`, no `/uploads`.) Fine; verify on a release build.

#### S-NEW-8 [MEDIUM] Legacy `deploy/windows/server.ps1` - second, weaker updater; insecure extraction; no migrations
Tracked `deploy/windows/server.ps1` is a separate "SeekSchoolServer" packager not used by `deploy/windows/build.ps1`/`Server.iss`, but it: writes `MONGODB_URI=mongodb://127.0.0.1:27017/seek-school-server` (**no auth**) + `JWT_SECRET`, creates a SYSTEM scheduled task, opens LAN firewall; `Apply-Package` verifies a signature then `Expand-Archive` **without zip-slip/symlink checks** (contrast `update.ps1` `Expand-VerifiedPackage`); restores version pointer on health-check failure but **does not restore the database**; runs no migrations. It does have `RestoreBackup` via `deploy/windows/restore.cjs`. **Fix:** delete the legacy toolchain or reduce it to a wrapper around the signed `update.ps1`; never ship two divergent updaters.

### DATA-INTEGRITY findings

#### D-1 [HIGH] Update rollback restores code but NOT the database; backup is verified but unused
`update.ps1` `New-UpdateBackup` runs `mongodump` and `mongorestore --dryRun`, writes `complete.txt`, copies `app.env`+shared files, snapshots sync.sqlite. Then `Invoke-ReleaseMigrations` applies `migrations/*` (`node scripts/migrations/run.js up`) **before** activation. On failure `Repair-InterruptedUpdate` restores `active.txt` to `previous`, restarts previous app, quarantines candidate; **`mongorestore` is never called for real** (only `--dryRun`). `Wait-ReleaseHealth` requires `version` match + `migrationsPending==0`. A migration that partially applies, or a previous app incompatible with new schema, rolls back code onto a changed DB; recovery relies on manual backup. Manual `rollback.ps1` similarly does not restore DB. **Fix:** on rollback in phase `migrating`/`activating`, restore the just-taken `mongodump` with `mongorestore` (and `_migrations`) into a stopped DB before restarting previous app; or require migrations be backward-compatible + `check`ed; document+automate `Restore` (see D-2).

#### D-2 [HIGH] No database restore path in the signed runtime
The Sabaq runtime ships `backup.ps1`/`update.ps1`/`rollback.ps1` and `mongodump/mongorestore`, but **no `restore.ps1`** in `ManagedRuntimeFiles` and no app endpoint. `src/app/api/settings/backups` only reads status + schedules + queues backups. Backups (local `$State\backups`, optional rclone-crypt offsite) contain a verified `mongodump` + `app.env` + shared + `complete.txt`, but restoring requires manually knowing `mongorestore`. There are **no docs** in `RELEASING.md`/`deploy/windows/README.md` and no test. The legacy `deploy/windows/server.ps1 -Mode RestoreBackup`/`restore.cjs` exists but isn't in the signed runtime. **Fix:** add a signed, admin-only, confirm-gated `restore.ps1` (stop app, `mongorestore` into stopped local MongoDB, verify, restart, `Wait-ReleaseHealth`), surface it in `SchoolBackups`, document it, and test restore of an `update.ps1` backup.

#### D-3 [MEDIUM] Migration runner has no concurrency lock, no checksum re-verification, no transaction/idempotency contract
`scripts/migrations/run.js`: `ensureIndexes` unique on `id`; `runUp` reads applied ids then `m.up(db)` then inserts `_migrations`. No advisory lock, so two `up` runs concurrently would both apply. (The signed updater stops the app first; `instrumentation.ts` auto-runs `up` for unmanaged runs and is disabled when `SCHOOL_RELEASE_VERSION` is set; 0.2.12 fix.) A partially failing `up` leaves partial changes; not marked applied; retried. `checksum` is stored but never compared on re-run; an already-applied migration file can be edited. `check` only validates shape (`id`==filename, `up` async, flat `.cjs/.js`, `YYYYMMDD_NNN_*`). **Fix:** acquire a lock document with TTL; wrap per-migration in a transaction where supported (or require idempotent + additive); re-verify `checksum` of applied migrations in `check`; require no-op-on-retry; **reject non-backward-compatible migrations for rollback-safe releases**. Keep `instrumentation` off for installed.

#### D-4 [MEDIUM] Fee collection + ledger sync is not atomic; `ledgerSyncPending` can leave fee paid / ledger missing
`feeBilling.collect()` atomically `$inc paidAmount` with `$expr` balance guard + unique receipt; good. But `syncFeeLedger()` runs after, in try/catch, returns `ledgerSyncPending:true` on error (still returns success to caller). `syncFeeLedger` does `removeBySource` + re-add per payment (`upsertLinked`); a failure mid-loop leaves partial vouchers; not retried. `collectFamily()` loops `collect()` per open fee and per advance month **sequentially**, not in one transaction; a later `pay()` failing throws after earlier ones committed, yet `remaining` bookkeeping + a partial message suggests partial application (receipt covers what was applied). `allocateCode("receipt")` sequence allocated before loop. No idempotency key on the family request. **Fix:** accept a client `idempotencyKey`, run `collectFamily` in a MongoDB transaction, make ledger sync transactional/queued + reconcilable, surface `ledgerSyncPending`. Amounts are JS `Number`, `round(x*100)/100`; fine for PKR but not minor-unit integer; no `min` on `Fee.amount` (only `amount` required), negative/zero handled in code. **(Partially already noted in original report.)**

#### D-5 [LOW] Money stored as `Number`, no minor-unit integer
Fees, payroll, ledger use JS `Number` + `round()`. Two-decimal PKR rounding via `Math.round(n*100)/100`. No model-level `min:0` on `Fee.amount`, `paidAmount`, `FeeLine.amount` (line has `min:0`, fee not). Floating-point drift possible in large aggregations. **Fix:** integer minor units or a Decimal128 + consistent rounding; validate `amount>=0`.

### BUILD HEALTH

- `npm run typecheck`: **pass** (tsc --noEmit).
- `npm test`: **43 passed / 0 failed** (node test, includes `scripts/**/*.test.js`, `*.test.mjs`, `verify-package.test.mjs`, `auto-notes`, `auth-lib`, `mastery`, `service-worker`, payroll-ledger...). Earlier "8 assertions" in original report and `npm test` glob note are superseded. (Note `deploy/windows/package.test.cjs` is run by `deploy/windows` tooling, not the root `npm test`; `scripts/test-payroll-ledger.cjs` ends `.cjs`—need to confirm it's reached; package `test` lists explicit `scripts/**/*.test.js`, `scripts/**/*.test.mjs`, `verify-package`, `auto-notes`. If `test-payroll-ledger.cjs` isn't matched it won't run. Original said so.)
- `npm run lint`: **0 errors, 54 warnings** (0.2.12: 55 in one run) e.g. `react-hooks/set-state-in-effect`, `no-console`. Non-blocking. Not fixed.
- `npm audit --audit-level=moderate`: **0 vulnerabilities** (Next.js **16.4.6**, Mongoose **9.13.1**, bcryptjs, jose pinned).
- `npm run build`: production build passes in this workspace; release pipeline verifies `.next-production` BUILD_ID + assets + routes/pages + no `.env*`.
- **CI**: blocked by GitHub billing lock; cannot validate remote. `.github/workflows/release.yml` (0.2.12 edits) not runnable. Local checks substitute.

### ARCHITECTURE

- Next.js 16 App Router, single `proxy.ts` middleware; API routes -> controllers -> services -> Mongoose models. `requireAuth` re-resolves session from DB every request (`liveAccess`). `ServiceError` uniform; `fromServiceError` hides unexpected 500s. No tests for most routes/RBAC.
- `src/lib/access.ts` `canOpenPage` + `proxy` page gating; API still independently checks (good) but **inconsistent** (S-NEW-4/5/6).
- Single-file mega `src/backend/services/accounting.service.ts` (~2500 lines), `modules.controller.ts`, `campus.service.ts`. Not a blocker but high blast radius; split.
- `deploy/windows` legacy `server.ps1` toolchain duplicates signed `release/runtime/.../update.ps1` (S-NEW-8).
- `package.json` version `0.1.0`; `releases.json` is source of truth; `SCHOOL_RELEASE_VERSION` runtime env.
- `.env` handling: `.env.local` not shipped; original C1 (shipped JWT secret) resolved; **no tracked secrets** (verified `git grep`); `BACKUP_ENCRYPTION_KEY`, `OCR_SERVICE_TOKEN`, `SMTP_*`, `AI_*_KEY`, `SCHOOL_SETUP_KEY`, `SCHOOL_HEALTH_KEY`, Mongo creds are env-only. `SCHOOL_SETUP_KEY` generated by `install.ps1`, read by `run-app.ps1`, revealed by `show-setup-key.ps1`. **But `env.jwtSecret` vs `session.getSecret` mismatch (S-NEW-3).**

### FEATURE COMPLETENESS (new/changed in 0.2.12)

- 0.2.12 uncommitted adds: Timetable real academic years + `academicYears()`, Interactive Lessons quiz (`prompt/choices/correctChoice`) validation + persistence, Distance Learning reliable loading + error + no duplicate, Live Chat send/status error + no duplicate, AI Control Center full totals + `academicYearNow()`, first-admin `SCHOOL_SETUP_KEY`, blank-field `$unset` vs omitted preserve (verified on MongoDB 8.0.16 + Mongoose 9.13.1: `$set field: undefined` is stripped, `$unset` removes), uploads `realpath` containment, updater network-error propagation, release-gate migration validation, local Mongoose fallback, etc.
- **AI document extraction is a placeholder** (`ai.service.ts extractFromDocument`, lines ~620-651): synthetic text `[Extracted from X] Invoice/Purchase document with items and totals.`, `confidence:50`, `classification invoice|document`, then `parseNaturalLanguage(fakeText)`. `processDocument` sets `status:"processed"`, and since `confidence>=50 && transaction`, creates an **AiTransaction `pending_review`** from nonsense (empty `journal`, `subtotal 0`, `confidence 40` inside) — not real OCR/vision; can mislead reviewers; not auto-posted. **Fix:** mark `not_implemented`, don't create `AiTransaction`, don't claim processed; implement OCR provider or keep manual. (Original audit noted this; still true.)
- `approveTransaction` marks `approved`, doesn't validate balanced lines or post a voucher; separate posting not shown. Not newly verified to post incorrectly. Note.
- `package.json` version drift (above).
- `releases.json` 0.2.12 unpublished (above).

### What is done well (re-verified for this audit)

- Signed updater: RSA-SHA256 manifest (`release-public.xml`, `format==1`,`epoch==1`,`product`,sha256,bytes,`version` strict semver, no downgrade `Convert-Version`, `GitHub tag == signed version`, `ExpectedVersion`); zip verified (`bytes`,sha256) then `Expand-VerifiedPackage` (rejects `..`,`.`/`..`, ADS `:`, `*?<>|`, control, reserved names, `. `/`.`, duplicates case-insensitive, symlink/reparse `0x400`, non-file/dir, `>4GB`, uses `tar.exe`, no symlink), requires `server.js`+`scripts\windows\sync.mjs`, `Install-ManagedRuntime` writes to **root** runtime (0.2.12 fix; `Split-Path -Leaf` + `Write-Atomic`, PS + JS `node --check`, no NUL, rollback of written files, size caps), `Stop-App`, verified backup, `Invoke-ReleaseMigrations check`+`up`, `active.txt` atomic, `Wait-App`, `Wait-ReleaseHealth` (`x-school-health`, `version`, `migrationsPending==0`, 30s), `Repair-InterruptedUpdate`, quarantine, journal `Convert-Version`, rollback hold, GitHub `Publish-Release.ps1` re-download verify, `release/runtime` signed files, no secrets/`.env`/uploads shipped, `.gitattributes`, `Write-Atomic`. 
- Session: HS256 jose, 7d, httpOnly, secure on trusted LAN optional, `SameSite`, `liveAccess` DB revalidation (`isActive`,`role`,`accessRoleKey`, active `AccessRole`), `owner()` DB `isOwner`. 
- `requireAuth` custom-role `permissions`, `normalizePermissions` validated against `validPermissions`, `seedDefaults`. 
- Fees: atomic `$expr` balance + `$inc`, unique receipt `allocateCode`, `syncFeeLedger` idempotent `upsertLinked`/`removeBySource`, `enrichAndValidateLines`, `round`, audit, `syncFeeLedger` non-blocking. 
- Student/parent scoping on most portal endpoints (`resolveChildren`, `canSeeStudent`, `canAccessClass`, `studentIds`, fee scoping, `result-cards` scoping added, `transcript` scoping for student/parent, `resolveStudent`). 
- Uploads `requireAuth`, realpath, containment; safeParts. Challan/share HMAC+expiry; password reset token sha256 + one-use + 1h + invalidate prior; forgot constant + rate limit; `clientIp` only trusts forwarded with `TRUST_PROXY=1`. No SSRF on AI image. `renderPdf` restricted `/print/...`, no `..`, own-page session. 
- Release gate `verify-package.mjs` robust + tests; migration `check`; `checkMigrations`; `checkReleaseNotes`; `forbidden`; `.env*` scan; `_migrations`; health `migrationsPending`; backup `mongodump`+verify+encrypted cloud; `BACKUP_ENCRYPTION_KEY` AES-256-GCM (`scripts/db/backup.js`); install ACLs (SYSTEM+Administrators, `S-1-5-18`,`S-1-5-32-544`, app `S-1-5-19`, Mongo `S-1-5-20`), no secrets in app folder, `release-public.xml` not secret, `SCHOOL_HEALTH_KEY`. 

### Severity-ranked summary (this audit)

**HIGH** S-NEW-1 reset host-header poisoning; S-NEW-2 password change/reset doesn't invalidate sessions; S-NEW-3 production JWT-strength guard bypassed; S-NEW-4 teachers read finance/payroll + full staff PII; S-NEW-5 transcript/result-cards IDOR for teachers; S-NEW-6 custom-role authorization gap; D-1 update rollback restores code not DB; D-2 no DB restore in signed runtime; S-NEW-8 legacy weak second updater.
**MEDIUM** S-NEW-7 verify uploads after proxy change; D-3 migration no lock/checksum/txn + rollback-compat; D-4 fee+ledger not atomic + no idempotency + `ledgerSyncPending`; S-NEW-8 (as above); `package.json` `0.1.0`; `releases.json` `0.2.12` unpublished; AI extraction placeholder; `approveTransaction` no balance check; custom-role `canOpenPage`/module mismatch; `deploy/windows/server.ps1` no-auth Mongo + no migrations + insecure `Expand-Archive`.
**LOW** D-5 money `Number` not minor-unit; `npm run lint` 54-55 warnings; dead `AcademicFoundation`/`AcademicProgram`/`FeeFoundation`; `package.json` drift; mojibake `�?"`/`�+'` in source strings + `AUDIT-REPORT`; `GET /api/settings/releases` GitHub fetch; `approveTransaction`; CI billing.

### Recommended order

1. Fix S-NEW-1 + S-NEW-3 + S-NEW-2 (session invalidation) — small, high impact. 2. Restrict S-NEW-4 + S-NEW-5. 3. Resolve S-NEW-6 custom roles. 4. D-1 + D-2 DB restore + test. 5. D-3 migration lock + backward-compat. 6. D-4 transaction + idempotency. 7. Remove S-NEW-8 legacy. 8. Release-state fixes. 9. AI extraction honesty. 10. Re-enable CI (billing) + RBAC/auth/fee tests + lint.

**Subagent status:** the two dispatched read-only audit agents (authorization/IDOR; data-integrity/migration/backup) returned `error`: "Free usage limit reached." Findings above are from direct verification; S-NEW-4/5/6, D-1/2/3/4, S-NEW-1/2/3 re-confirmed by reading `modules.controller.ts`, `reports.service.ts`, `accessRole.service.ts`, `http.ts`, `password.service.ts`, `password.controller.ts`, `session.ts`, `env.ts`, `update.ps1`, `rollback.ps1`, `backup.ps1`, `scripts/migrations/run.js`, `deploy/windows/server.ps1`, plus a throwaway MongoDB 8.0.16 test of Mongoose `$set/$unset` semantics.

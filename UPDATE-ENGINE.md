# Centralized automatic update engine — status

## Verified correction on 1 December 2026

The installed Sabaq runtime uses the scheduled task `Sabaq School Maintenance`,
the pointer `ProgramData\SabaqSchoolServer\version\active.txt`, and
three signed release assets `school-update.json`, `school-update.sig` and
`school-update.zip`. The checkout's separate SeekSchool build uses a different
package/signature format and cannot update this Sabaq installation. The former
repair helper targeted the wrong task and pointer, so it is disabled. The
diagnostic helper now reads the installed task and pointer.

The supplied maintenance log proves 0.2.0 was rolled back twice and 0.2.1 was
installed. The installed 0.2.1 directory lacks `.next-production/static`;
its login page was stuck loading. The user successfully rolled back to 0.1.11,
with 0.2.1 held. The exact release-build step that omitted static assets is
unverified. The legacy checkout smoke check now tests referenced login scripts,
but this does not fix the separate Sabaq builder or protect already installed
agents.

The previous claim below that no task was registered is historical and is not
established for the current installation. The current Sabaq maintenance task
successfully executed the user's rollback. The earlier helper commands and
release-verification claims are not a substitute for an end-to-end test of
the current Sabaq release pipeline.

For the Sabaq packaging step, run `deploy/windows/Stage-SabaqStatic.ps1` with
`-BuildDirectory` pointing to the standalone build's source `.next-production`
and `-PayloadDirectory` pointing to a fresh staged app. The script checks that
both build IDs match before copying the static assets. After creating the final
ZIP, extract it in a clean directory and run `node deploy/windows/smoke.cjs`
with that directory as its argument. The check requests the login page and its
referenced JavaScript and CSS against an isolated loopback server.
Set `SCHOOL_SMOKE_BROWSER` to the Chrome or Chromium executable path to also
verify that the login form renders in a headless browser.

## Root-cause report (why releases were not reaching installed systems)

1. **No scheduled task was registered.** The installer did not finish (port 3002 was occupied by the development server during the first attempt), so `Sabaq School Server-Update` and `-Sync` tasks were never created. Automatic checks therefore never ran.
2. **The updater is an independent process.** It must not depend on the Next.js app, because the app is stopped during installation. The runtime ships `update.ps1` + `local-update.ps1` for this; the installer registers them only when it completes.
3. **Manifest verification is strict and correct.** `Get-VerifiedManifest` checks `format=1`, `epoch=1`, `product=sabaq-school-windows-x64`, SHA-256, size and an RSA-SHA256 signature against the pinned public key. Releases failing any of these are rejected — this is the desired behaviour.
4. **The application build must carry the files the updater expects** (`server.js`, `scripts\windows\sync.mjs`). Our staged packages include both; the smoke test confirms the server starts.
5. **GitHub rate limiting** can make "Check now" return "GitHub is temporarily limiting update checks"; the server retries automatically.
6. **Version comparison is strict.** `Convert-Version` rejects a candidate that is not newer than the active version, which prevents downgrades.
7. **Persistent data is outside the application directory** (`ProgramData\SabaqSchoolServer`: settings, uploads, storage, mongo). Updates replace only the version directory and switch `active.txt`, so school data is preserved. Database backups are taken before activation.

## Batch 1 — implemented (this commit set)

- `deploy/windows/Repair-Update.ps1` — elevated helper that registers the missing
  startup/update/sync scheduled tasks, verifies the active version and services, and
  reports port 3002 status. It does not reinstall or change school data.
- `deploy/windows/Verify-Update.ps1` — read-only diagnostics (active/installed
  versions, tasks, services, port, package signature).
- `src/backend/data/releases.json` + `src/app/api/settings/releases/route.ts` +
  `src/app/(app)/release-history/page.tsx` — an in-app release history (version,
  date, feature, bug fixes) for administrators, with a nav entry under System.
- `src/app/(app)/ai-control/page.tsx` — AI readiness UX (setup variables shown,
  live test disabled when unconfigured, install-model action).
- `src/app/(app)/messages/page.tsx` — delivery setup status panel.
- `COMMUNICATION.md` — full SMTP / WhatsApp / SMS / PUBLIC_BASE_URL setup guide.
- `DESIGN.md` — UI change policy (Figma-first, no whole-system redesign).
- `docs/CHANGES.txt` — release policy (every release needs 1 feature + 1 bug fix) and
  improvement backlog.

## Verified in this batch

- `npm run check`: 0 errors (51 intentional warnings).
- `npm run build`: production build succeeds.
- `npm run test`: 12/12 pass.
- `node --test deploy/windows/package.test.cjs`: 4/4 pass.
- `npm audit`: 0 vulnerabilities.
- Packaged server startup smoke test: serves its local web manifest.
- Release v0.2.0 (published) verified against the trusted public key: size, SHA-256
  and RSA-SHA256 signature all match.

## Out of scope for this repository / needs infrastructure

- **Central update service and dashboard** (multi-installation registry, heartbeat,
  staged rollout, scheduling) require a separate hosted service and database; they
  cannot live inside a school's local Next.js app.
- **Standalone update agent** already exists as `update.ps1` + `local-update.ps1` in
  the installed runtime; improvements to it must be merged from the pilot workspace
  because that workspace owns the installed runtime scripts.
- **GitHub Actions CI/CD** exists as `windows-package.yml`; it is currently blocked by
  the repository's GitHub billing lock. Variables are configured; the signing secret
  must be added by the repository owner.
- **Live Windows installation testing** requires an elevated administrator session and
  a disposable VM; it was not performed on the live school server.

## Recommended next batch

1. Merge `main` into the pilot workspace so the new modules, pages and scripts are
   included in the next installer.
2. Fix the scheduled-task registration in the installer (it is already in
   `Repair-Update.ps1` for existing installs).
3. Add DB migration framework usage only when a schema change is actually needed.
4. Add tests for auth/RBAC, fee posting, journal balancing and result grading.

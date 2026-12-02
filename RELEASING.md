# Releasing Sabaq School (agent guide)

This is the authoritative process for shipping any change to installed school servers.
**Every change ships through a signed release**: UI/layout, features, bug fixes, security fixes, Windows updater/runtime fixes, and database schema changes.

## Rules

- Every release must include **at least one real feature** and **at least one real bug fix**. Cosmetic-only changes do not qualify.
- Never edit installed servers manually except the documented one-time/runtime recovery commands. Normal changes go through a release.
- Never ship secrets, `.env*`, uploads, backups, or `.next-production/cache`.
- DB changes must be idempotent and safe. The updater takes a verified MongoDB backup before activation; migrations still must not destroy school data.

## 1. Make the change

- App/UI/API code: normal source changes.
- DB schema/data migration: add a new file in `migrations/` named `YYYYMMDD_NNN_lowercase-name.cjs`.
  - Export `id` exactly equal to the filename without extension.
  - Export `async up(db)`.
  - Keep it idempotent. Use indexes, additive fields, backfills with guards. Do not drop collections/tables blindly.
  - Example: `migrations/20261202_001_release_audit.cjs`
- If you add a critical route/file/startup marker, update `release/required-features.json`.

## 2. Bump release notes

Add a new top entry to `src/backend/data/releases.json`:

```json
{ "version": "X.Y.Z", "publishedAt": "ISO-8601Z", "feature": "...", "bugFixes": ["..."] }
```

`X.Y.Z` must be higher than the previous top entry. `feature` and at least one `bugFixes` item are required by the release gate.

## 3. Verify locally

From `School-System/`:

```powershell
npm run typecheck
npm test
node scripts/release/verify-package.mjs --source . --version X.Y.Z
node scripts/migrations/run.js check
```

All must pass. Fix failures; do not bypass gates.

## 4. Publish the signed release

```powershell
$env:Path += ';C:\Program Files\GitHub CLI'
powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy\windows\Publish-Release.ps1
```

The script checks source, runs typecheck/tests, builds production, builds the signed update package, verifies the extracted package, smoke-tests the packaged server, uploads `school-update.json/.sig/.zip` to GitHub Releases, then publishes the release.

Required on the release machine: Node/npm, GitHub CLI logged in, release signing key configured by `deploy/windows/Publish-Release.ps1`, and `rclone.exe` matching `release/runtime/runtime.json`.

## 5. Save release artifacts (always)

Update existing files in `D:\Sabaq-v0.1.9\` every release (do not create new versioned folders or duplicate version-named files):

- Source: replace the existing `Sabaq-School-Server-Source-0.1.9.zip` with the latest source snapshot (top-level `Sabaq-School-Server-X.Y.Z/` inside zip, exclude `node_modules`, `.git`, `.next*`, `dist`, `build`, `backups`, `storage`, `.vercel`, `coverage`, real env files/keys, and build logs).
- Auto-update package: overwrite `school-update.json`, `school-update.sig`, `school-update.zip` from `dist/release/`.
- Full installer: build with `deploy/windows/build.ps1 -Version X.Y.Z -PackageDirectory dist/release -BootstrapRuntime <known-good Sabaq runtime> -InnoCompiler <ISCC.exe>`. The installer embeds the same signed update files and includes the Sabaq Windows services and maintenance task used by existing installations. Overwrite `Sabaq-School-Server-Setup-0.1.9-x64.exe` in `D:\Sabaq-v0.1.9\` with `deploy\windows\dist\SeekSchoolServer-Setup.exe` and keep the existing filename.

Before publishing, build the signed package and full installer and verify that the package manifest, installer ProductVersion, and source ZIP root all match the release version. After copying the artifacts to D:, verify the copied hashes. A release is complete when GitHub contains the verified signed package, the stable D: files and versioned source snapshot are refreshed, and a test server reports the new version with no pending migrations.

After every release, save the source snapshot to:

`D:\Sabaq-vX.Y.Z\Sabaq-School-Server-Source-X.Y.Z.zip`

Create the folder if needed. Exclude `node_modules`, `.git`, `.next*`, `dist`, `build`, `backups`, `storage`, `.vercel`, `coverage`, env files except `.env.local.example`, keys, and local build logs. Keep the top-level folder name `Sabaq-School-Server-X.Y.Z`.

## 6. What the installed server does automatically

The Windows `Sabaq School Maintenance` task (every 5 min) checks GitHub for the latest signed stable release. For an available release it:

1. Downloads `school-update.json/.sig/.zip`.
2. Verifies signature, SHA-256, size, manifest, and ZIP safety.
3. Stages the verified package and waits the configured auto-install window (default 10 minutes), unless admin clicked Install now.
4. Takes a verified MongoDB backup.
5. Runs release migrations (`scripts/migrations/run.js up`) before activation.
6. Installs managed Windows runtime scripts from the signed release.
7. Activates the new version, restarts app, and waits for `/api/public/school-health` to report the expected version with `migrationsPending==0`.
8. On failure, rolls back to the previous active version and records failure.

Admins can see download/progress/countdown/pause/resume/install-now in Settings → Software Updates.

## 7. One-time note for old servers

Servers installed before 0.2.8 needed one elevated run after installing 0.2.8:

```powershell
& "C:\Program Files\Sabaq School Server\versions\0.2.8\scripts\windows\Install-BackupRuntime.ps1"
```

After that, updater/runtime fixes ship through normal releases.

For an older server stuck on “Install the server before applying updates,” download the intended release's signed `school-update.json`, `school-update.sig` and `school-update.zip` into one folder. Install it with **Start → Sabaq School Server → Install Update from Folder**. If the task still runs the old runtime, run `Install-BackupRuntime.ps1` from the active verified release's `scripts\windows` directory in Administrator PowerShell once, then verify the next maintenance check.

## 8. Quick troubleshooting

```powershell
Get-Content 'C:\ProgramData\SabaqSchoolServer\version\update-progress.json'
Get-Content 'C:\ProgramData\SabaqSchoolServer\version\update-check.json'
Get-Content 'C:\ProgramData\SabaqSchoolServer\state\maintenance.log' -Tail 60
Get-ChildItem 'C:\Program Files\Sabaq School Server\versions' | Select Name,LastWriteTime
```

Force an update check/install request:

```powershell
[IO.File]::WriteAllText('C:\ProgramData\SabaqSchoolServer\files\update-request.txt','1',[Text.UTF8Encoding]::new($false))
Start-ScheduledTask -TaskName 'Sabaq School Maintenance'
```

Do not delete school data. If an update fails, the previous version should remain active; inspect maintenance log before taking manual action.

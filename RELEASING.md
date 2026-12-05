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
- The complete source ZIP uses current working-tree contents for Git-tracked paths and new, non-ignored files in the application, release tooling, and migration source paths. Renames appear at their new paths and deleted files stay out. Stage new files in custom source folders so the exporter includes them. Untracked root-level scratch files, uploads, and local configuration stay out.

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

Check a changed full installer on a clean Windows test machine before giving it to schools. Use a separate disposable installation of the previous release for the signed upgrade test. After each install or upgrade, run this read-only check in Administrator PowerShell:

```powershell
.\deploy\windows\Test-InstalledRelease.ps1 -Version X.Y.Z
```

This checks the actual running Windows services, database connection, migration count, maintenance task and deployed updater scripts. The packaged login smoke test runs without the Windows installer or a school database. For an upgrade test, confirm that a sample account and record created before the upgrade are still present afterward.

## 4. Publish the signed release

Commit the reviewed source and version notes before running the publisher. It requires a clean working tree, records HEAD before building, and rejects source changes during the build. It pushes a version tag pointing to that exact commit, verifies the remote tag, and creates the draft with `--verify-tag`. Existing tags pointing elsewhere are rejected without force-pushing. If the publisher creates new version notes interactively, review and commit those notes, then rerun it.

```powershell
$env:Path += ';C:\Program Files\GitHub CLI'
powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy\windows\Publish-Release.ps1
```

The script checks source, runs lint, typecheck, unit tests, dependency advisories and migration checks, then builds and verifies the signed package. Before building the full installer, it tests the packaged login page, first-admin setup, core module reads, and representative form saves and edits by checking their stored fields in an isolated MongoDB. It checks the three uploaded GitHub draft assets against their local hashes and refreshes the verified EXE, source ZIP and update files in the D: release folder before publishing the draft as stable. CI verifies candidates without publishing a stable release, since D: belongs to the Windows release machine.

Required on the release machine: Node/npm, GitHub CLI logged in, Inno Setup 6, the Sabaq bootstrap runtime, the configured signing key and pinned `rclone.exe`, and write access to `D:\Sabaq-v0.1.9\`.

## 5. Save release artifacts (always)

Use `D:\Sabaq-v0.1.9\` as the only D: release folder. Keep one current installer and one current source ZIP there. The folder name stays fixed and the two filenames use the current release version.

- Source: save the latest source snapshot as `Sabaq-School-Server-Source-X.Y.Z.zip` with `Sabaq-School-Server-X.Y.Z/` as its top-level folder. Exclude `node_modules`, `.git`, `.next*`, `dist`, `build`, `backups`, `storage`, `.vercel`, `coverage`, real env files/keys, and build logs.
- Auto-update package: overwrite `school-update.json`, `school-update.sig`, `school-update.zip` from `dist/release/`.
- Full installer: build with `deploy/windows/build.ps1 -Version X.Y.Z -PackageDirectory dist/release -BootstrapRuntime <known-good Sabaq runtime> -InnoCompiler <ISCC.exe>`. The installer embeds the same signed update files and includes the Sabaq Windows services and maintenance task used by existing installations. Save `deploy\windows\dist\SeekSchoolServer-Setup.exe` as `Sabaq-School-Server-Setup-X.Y.Z-x64.exe` in the stable D: release folder.

Before publishing, build the signed package and full installer and verify that the package manifest, installer ProductVersion, and source ZIP root all match the release version. After copying the artifacts to D:, verify the copied hashes, then remove the superseded installer and source ZIP from that folder. A release is complete when GitHub contains the verified signed package, D: contains the single current set, and a test server reports the new version with no pending migrations.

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

An update extracts a complete application tree into a new version directory. Added and renamed files appear at their new paths and deleted files are absent from the new active tree. The previous build stays available for rollback. The installed configuration, database and uploads stay in the shared data directory.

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

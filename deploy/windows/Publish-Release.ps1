# One-click release: verifies and saves all artifacts before publishing a school update.
# Double-click Publish-Release.bat in the project folder. Nothing here changes school data.
param([switch]$BuildOnly)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $Root

# ---- Settings you may need to change once -------------------------------------------------
$KeyFile  = 'D:\ReleaseKeys\pilot-release-private.pem'
$Repo     = 'faheemtaj29/School-System'
$ReleaseFolder = 'D:\Sabaq-v0.1.9'
$BootstrapRuntime = Join-Path $env:ProgramFiles 'Sabaq School Server\runtime'
$RcloneSha = (Get-Content (Join-Path $Root 'release\runtime\runtime.json') -Raw | ConvertFrom-Json).rclone.sha256
# --------------------------------------------------------------------------------------------

function Step($text) { Write-Host ''; Write-Host "== $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host ''; Write-Host "STOPPED: $text" -ForegroundColor Red; Write-Host 'Nothing was published.' -ForegroundColor Yellow; exit 1 }
function Run($label, [scriptblock]$block) {
    Step $label
    & $block
    if ($LASTEXITCODE -ne 0) { Fail "$label failed. Scroll up to read the message, or send a photo of this window." }
}

Step 'Checking this computer'
# gh may be installed but not yet on this window's PATH.
$ghFolder = 'C:\Program Files\GitHub CLI'
if ((Test-Path (Join-Path $ghFolder 'gh.exe')) -and ($env:Path -notlike "*$ghFolder*")) { $env:Path += ";$ghFolder" }
foreach ($tool in 'node', 'npm') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "$tool is not installed." }
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host 'Installing the GitHub tool (one time)...' -ForegroundColor Yellow
    winget install --id GitHub.cli -e --accept-source-agreements --accept-package-agreements
    if ((Test-Path (Join-Path $ghFolder 'gh.exe')) -and ($env:Path -notlike "*$ghFolder*")) { $env:Path += ";$ghFolder" }
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { Fail 'Could not install the GitHub tool. Install it from https://cli.github.com then double-click this file again.' }
}
cmd /c "gh auth status >nul 2>&1"
if ($LASTEXITCODE -ne 0) {
    Write-Host ''
    Write-Host 'You need to log in to GitHub once. A short code will appear below.' -ForegroundColor Yellow
    Write-Host '1) Press Enter when asked.  2) Your browser opens: type the code and click Authorize.' -ForegroundColor Yellow
    gh auth login --hostname github.com --git-protocol https --web
    cmd /c "gh auth status >nul 2>&1"
    if ($LASTEXITCODE -ne 0) { Fail 'GitHub login did not finish. Double-click this file to try again.' }
}
if (-not (Test-Path -LiteralPath $KeyFile)) { Fail "Signing key not found at $KeyFile" }
if (!(Test-Path -LiteralPath $ReleaseFolder -PathType Container)) { Fail "Release folder not found: $ReleaseFolder" }
$inno = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
    (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe')
) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (!$inno) { Fail 'Inno Setup 6 is required to build the full installer.' }
if (!(Test-Path -LiteralPath $BootstrapRuntime -PathType Container)) { Fail "Bootstrap runtime not found: $BootstrapRuntime" }
if (-not (Test-Path (Join-Path $Root 'node_modules'))) { Run 'Installing packages (first time only)' { npm ci } }

# ---- Decide the version ------------------------------------------------------------------
$notesFile = Join-Path $Root 'src\backend\data\releases.json'
$top = (Get-Content $notesFile -Raw | ConvertFrom-Json)[0].version
$latest = gh release view --repo $Repo --json tagName --jq .tagName
if ($LASTEXITCODE -or $latest -notmatch '^v\d+\.\d+\.\d+$') { Fail 'Could not verify the latest published version.' }
$latestVersion = [version]$latest.Substring(1)
if ([version]$top -le $latestVersion) {
    # Latest notes entry is already published, so this is a new release.
    $version = "$($latestVersion.Major).$($latestVersion.Minor).$($latestVersion.Build + 1)"
    Write-Host "Latest published release is $latest. This release will be $version." -ForegroundColor Yellow
    $feature = Read-Host 'In one line, what is NEW in this release?'
    $fix = Read-Host 'In one line, what was FIXED in this release?'
    if ($feature.Trim().Length -lt 10 -or $fix.Trim().Length -lt 10) { Fail 'Please write at least a short sentence for both questions.' }
    $env:REL_VERSION = $version; $env:REL_FEATURE = $feature; $env:REL_FIX = $fix; $env:REL_FILE = $notesFile
    node -e "const fs=require('fs');const f=process.env.REL_FILE;const t=fs.readFileSync(f,'utf8');const nl=t.includes('\r\n')?'\r\n':'\n';const e={version:process.env.REL_VERSION,publishedAt:new Date().toISOString().replace(/\.\d+Z$/,'Z'),feature:process.env.REL_FEATURE,bugFixes:[process.env.REL_FIX]};fs.writeFileSync(f,'['+nl+'  '+JSON.stringify(e)+','+nl+t.slice(t.indexOf('[')+1).replace(/^\r?\n/,''));JSON.parse(fs.readFileSync(f,'utf8'));"
    if ($LASTEXITCODE -ne 0) { Fail 'Could not write the release notes.' }
} else {
    $version = $top
    Write-Host "Releasing version $version (already written in the release notes)." -ForegroundColor Green
}

# ---- Checks, build, package ---------------------------------------------------------------
Step 'Pinning the committed release source'
$sourceStatus = git status --porcelain --untracked-files=all
if ($LASTEXITCODE -ne 0) { Fail 'Could not inspect the release source.' }
if ($sourceStatus) { Fail 'Commit the reviewed source and release notes before publishing. The package and source tag must describe the same commit.' }
$sourceCommit = git rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $sourceCommit -notmatch '^[0-9a-f]{40}$') { Fail 'Could not resolve the release source commit.' }
$origin = git remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notin @("https://github.com/$Repo.git", "https://github.com/$Repo", "git@github.com:$Repo.git")) {
    Fail 'The origin remote must match the configured release repository.'
}
Run 'Checking nothing is missing from the source' { node scripts/release/verify-package.mjs --source . --version $version }
Run 'Type check' { npm run typecheck }
Run 'Lint' { npm run lint }
Run 'Tests' { npm test }
Run 'Dependency advisories' { npm audit --audit-level=high }
Run 'Migration validation' { node scripts/migrations/run.js check }
$env:SCHOOL_WINDOWS_PACKAGE = '1'
$env:SCHOOL_RELEASE_VERSION = $version
Run 'Building the production app (this takes a few minutes)' { npm run local:build }

Step 'Finding rclone.exe'
$rclone = $null
$candidates = @(
    (Join-Path $Root 'release\runtime\rclone.exe'),
    'C:\Program Files\Sabaq School Server\runtime\rclone.exe'
)
foreach ($path in $candidates) {
    if ((Test-Path -LiteralPath $path) -and ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ieq $RcloneSha)) { $rclone = $path; break }
}
if (-not $rclone) {
    # Take it from the newest earlier update package on this PC.
    $old = Get-ChildItem -Path (Split-Path $Root) -Directory -Filter 'Sabaq-v*-candidate' -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($old -and (Test-Path (Join-Path $old.FullName 'school-update.zip'))) {
        $tmp = Join-Path $env:TEMP 'rclone-extract'
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
        New-Item -ItemType Directory -Path $tmp | Out-Null
        tar.exe -xf (Join-Path $old.FullName 'school-update.zip') -C $tmp 'scripts/windows/backup-runtime/rclone.exe'
        $path = Join-Path $tmp 'scripts\windows\backup-runtime\rclone.exe'
        if ((Test-Path $path) -and ((Get-FileHash $path -Algorithm SHA256).Hash -ieq $RcloneSha)) { $rclone = $path }
    }
}
if (-not $rclone) { Fail 'Could not find the correct rclone.exe. Copy it to release\runtime\rclone.exe (ask your developer for the file).' }
Write-Host "Using $rclone"

$env:SCHOOL_RELEASE_KEY_FILE = $KeyFile
$out = Join-Path $Root 'dist\release'
Run 'Building and signing the update package' { node scripts/release/build-update-package.mjs --version $version --out $out --rclone $rclone }
Remove-Item Env:SCHOOL_RELEASE_KEY_FILE

# ---- Test the finished package exactly as a school would receive it -----------------------
$check = Join-Path $env:TEMP "release-check-$version"
Remove-Item -LiteralPath $check -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $check | Out-Null
Run 'Unpacking the package in a clean folder' { tar.exe -xf (Join-Path $out 'school-update.zip') -C $check }
Run 'Checking the package contents (Backups, Google Drive, updater, login files...)' { node scripts/release/verify-package.mjs --package $check --version $version }
Run 'Starting the packaged server and loading the login page' { node deploy/windows/smoke.cjs $check }
Run 'Checking admin setup, login and core modules on an isolated database' {
    node scripts/release/smoke-modules.mjs $check (Join-Path $BootstrapRuntime 'mongod.exe')
}
Run 'Checking upgrade from the previous release preserves existing data' {
    node scripts/release/smoke-upgrade.mjs (Join-Path $ReleaseFolder 'school-update.zip') (Join-Path $out 'school-update.zip') (Join-Path $BootstrapRuntime 'mongod.exe')
}
$manifest = Get-Content (Join-Path $out 'school-update.json') -Raw | ConvertFrom-Json
$zip = Get-Item (Join-Path $out 'school-update.zip')
if ($manifest.version -ne $version -or $manifest.bytes -ne $zip.Length -or $manifest.sha256 -ine (Get-FileHash $zip).Hash) { Fail 'The signed manifest does not match the package.' }

Step 'Building the full Windows installer from this signed package'
& (Join-Path $PSScriptRoot 'build.ps1') -Version $version -PackageDirectory $out -BootstrapRuntime $BootstrapRuntime -InnoCompiler $inno
$installer = Join-Path $PSScriptRoot 'dist\SeekSchoolServer-Setup.exe'

if ($BuildOnly) {
    Write-Host "Verified candidate v$version. Installer: $installer"
    return
}

# Draft first, while the signed assets and the local release set are being verified.
Step 'Verifying the exact source tag'
$finalStatus = git status --porcelain --untracked-files=all
if ($LASTEXITCODE -ne 0 -or $finalStatus) { Fail 'Source changed during the build. Review and commit it, then rebuild.' }
$finalCommit = git rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $finalCommit -cne $sourceCommit) { Fail 'The source commit changed during the build.' }
$tagName = "v$version"
git show-ref --verify --quiet "refs/tags/$tagName"
if ($LASTEXITCODE -eq 0) {
    $tagCommit = git rev-parse "refs/tags/$tagName^{commit}"
    if ($LASTEXITCODE -ne 0 -or $tagCommit -cne $sourceCommit) { Fail 'The existing release tag points to another commit.' }
} else {
    git tag $tagName $sourceCommit
    if ($LASTEXITCODE -ne 0) { Fail 'Could not create the source tag.' }
}
git push origin "refs/tags/$tagName"
if ($LASTEXITCODE -ne 0) { Fail 'Could not push the exact source tag. No release has been published.' }
$remoteTags = @(git ls-remote origin "refs/tags/$tagName" "refs/tags/$tagName^{}")
if ($LASTEXITCODE -ne 0) { Fail 'Could not verify the pushed source tag.' }
$remoteCommit = ($remoteTags | Where-Object { $_ -match '\^\{\}$' } | Select-Object -First 1)
if (!$remoteCommit) { $remoteCommit = $remoteTags | Select-Object -First 1 }
if (!$remoteCommit -or ($remoteCommit -split '\s+')[0] -cne $sourceCommit) { Fail 'The remote tag does not match the packaged source commit.' }
Step "Preparing v$version on GitHub"
$entry = (Get-Content $notesFile -Raw | ConvertFrom-Json)[0]
$notes = "## $($entry.version)`n`n**New:** $($entry.feature)`n`n**Fixed:**`n" + (($entry.bugFixes | ForEach-Object { "- $_" }) -join "`n")
$notesPath = Join-Path $env:TEMP 'release-notes.md'
Set-Content -Path $notesPath -Value $notes
$assetNames = @('school-update.json', 'school-update.sig', 'school-update.zip')
$assets = @($assetNames | ForEach-Object { Join-Path $out $_ })
$releaseList = gh release list --repo $Repo --limit 100 --json tagName,isDraft
if ($LASTEXITCODE) { Fail 'Could not list existing GitHub releases.' }
$existing = @($releaseList | ConvertFrom-Json | Where-Object { $_.tagName -ceq "v$version" })
if ($existing.Count -gt 0) {
    if (!$existing[0].isDraft) { Fail "v$version is already published." }
    gh release upload "v$version" --repo $Repo --clobber @assets
} else {
    gh release create "v$version" --repo $Repo --verify-tag --draft --title "v$version" --notes-file $notesPath @assets
}
if ($LASTEXITCODE) { Fail 'Could not upload the signed assets to a draft release.' }
$draft = gh release view "v$version" --repo $Repo --json isDraft,assets | ConvertFrom-Json
if ($LASTEXITCODE -or !$draft.isDraft) { Fail 'Could not verify the GitHub draft.' }
foreach ($name in $assetNames) {
    $match = @($draft.assets | Where-Object name -CEQ $name)
    $hash = (Get-FileHash -LiteralPath (Join-Path $out $name)).Hash.ToLowerInvariant()
    if ($match.Count -ne 1 -or $match[0].state -ne 'uploaded' -or $match[0].digest -cne "sha256:$hash") {
        Fail "GitHub digest mismatch for $name."
    }
}

Step 'Saving and verifying the EXE, full source ZIP and signed package on D:'
& (Join-Path $PSScriptRoot 'Save-ReleaseArtifacts.ps1') -Version $version -PackageDirectory $out -Installer $installer -Destination $ReleaseFolder

gh release edit "v$version" --repo $Repo --draft=false --latest
if ($LASTEXITCODE -ne 0) { Fail 'The verified release remains a draft. Rerun this release command to retry.' }

Write-Host ''
Write-Host "DONE. Version $version is published. School servers will install it automatically." -ForegroundColor Green
Write-Host "Source tag: v$version at $sourceCommit" -ForegroundColor Green

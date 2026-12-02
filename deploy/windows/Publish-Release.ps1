# One-click release: checks, builds, signs and publishes a school update to GitHub.
# Double-click Publish-Release.bat in the project folder. Nothing here changes school data.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $Root

# ---- Settings you may need to change once -------------------------------------------------
$KeyFile  = 'D:\ReleaseKeys\pilot-release-private.pem'
$Repo     = 'faheemtaj29/School-System'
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
if (-not (Test-Path (Join-Path $Root 'node_modules'))) { Run 'Installing packages (first time only)' { npm ci } }

# ---- Decide the version ------------------------------------------------------------------
$notesFile = Join-Path $Root 'src\backend\data\releases.json'
$top = (Get-Content $notesFile -Raw | ConvertFrom-Json)[0].version
cmd /c "gh release view v$top --repo $Repo >nul 2>&1"
if ($LASTEXITCODE -eq 0) {
    # Latest notes entry is already published, so this is a new release.
    $parts = $top.Split('.')
    $version = "$($parts[0]).$($parts[1]).$([int]$parts[2] + 1)"
    Write-Host "Version $top is already published. This release will be $version." -ForegroundColor Yellow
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
Run 'Checking nothing is missing from the source' { node scripts/release/verify-package.mjs --source . --version $version }
Run 'Type check' { npm run typecheck }
Run 'Tests' { npm test }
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
$manifest = Get-Content (Join-Path $out 'school-update.json') -Raw | ConvertFrom-Json
$zip = Get-Item (Join-Path $out 'school-update.zip')
if ($manifest.version -ne $version -or $manifest.bytes -ne $zip.Length -or $manifest.sha256 -ine (Get-FileHash $zip).Hash) { Fail 'The signed manifest does not match the package.' }

# ---- Publish (draft first, so schools never see a half-uploaded release) -------------------
Step "Publishing v$version to GitHub"
$entry = (Get-Content $notesFile -Raw | ConvertFrom-Json)[0]
$notes = "## $($entry.version)`n`n**New:** $($entry.feature)`n`n**Fixed:**`n" + (($entry.bugFixes | ForEach-Object { "- $_" }) -join "`n")
$notesPath = Join-Path $env:TEMP 'release-notes.md'
Set-Content -Path $notesPath -Value $notes
gh release create "v$version" --repo $Repo --draft --title "v$version" --notes-file $notesPath (Join-Path $out 'school-update.json') (Join-Path $out 'school-update.sig') (Join-Path $out 'school-update.zip')
if ($LASTEXITCODE -ne 0) { Fail 'Could not upload to GitHub.' }
gh release edit "v$version" --repo $Repo --draft=false --latest
if ($LASTEXITCODE -ne 0) { Fail 'Uploaded as a draft but could not publish it. Open GitHub > Releases and press Publish.' }

Write-Host ''
Write-Host "DONE. Version $version is published. School servers will install it automatically." -ForegroundColor Green
Write-Host "Tip: also push your code to GitHub so the saved source matches this release." -ForegroundColor Yellow

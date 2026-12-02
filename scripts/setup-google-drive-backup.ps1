[CmdletBinding()]
param(
  [string]$RemoteName = 'school-google-drive',
  [string]$GooglePath = 'School-System-Backups'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host "="*60
Write-Host "Sabaq School System - Google Drive Backup Setup"
Write-Host "="*60

# Check if rclone is installed
if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
  Write-Host "rclone not found."
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw 'Install winget first, then run this script again. https://aka.ms/installwinget'
  }
  Write-Host "Installing rclone via winget..."
  $install = winget install --id Rclone.Rclone --exact --accept-source-agreements --accept-package-agreements
  if ($LASTEXITCODE -ne 0) { throw 'rclone installation failed. Please install rclone from https://rclone.org/downloads/' }
  $env:Path += ";$env:ProgramFiles\rclone"
  Write-Host "rclone installed successfully."
}

Write-Host ""
Write-Host "A browser window will open. Sign in to the dedicated school Google account."
Write-Host "Allow only Google Drive access when prompted."
Write-Host ""

# Run rclone config
Write-Host "Running rclone config..."
& rclone config
if ($LASTEXITCODE -ne 0) { throw 'Google Drive configuration was not completed. The rclone config session may have timed out.' }

$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { throw '.env.local is missing. Create it from .env.local.example first.' }

# Read current .env.local values
$lines = Get-Content $envFile
# Remove old Google Drive vars if present (preserve other settings)
$lines = $lines | Where-Object { $_ -notmatch '^GOOGLE_DRIVE_(RCLONE_REMOTE|BACKUP_PATH)=$' }
# Add new values at the end (after any existing content)
$lines += ""
$lines += "# Google Drive Backup Configuration (added by setup-google-drive-backup.ps1)"
$lines += "GOOGLE_DRIVE_RCLONE_REMOTE=$RemoteName"
$lines += "GOOGLE_DRIVE_BACKUP_PATH=$GooglePath"
Set-Content -Path $envFile -Value $lines -Encoding utf8

# Create scheduled task for daily 2:00 AM backups
$backupScript = Join-Path $root 'scripts\backup-school.ps1'
$taskCommand = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$backupScript`""
$taskResult = schtasks.exe /Create /F /TN 'SchoolSystem-Backup' /SC DAILY /ST 02:00 /RL LIMITED /TR $taskCommand 2>&1

Write-Host ""
Write-Host "="*60
Write-Host "Setup Complete!"
Write-Host "="*60
Write-Host "Google Drive remote configured: $RemoteName"
Write-Host "Backup folder: $GooglePath"
Write-Host "Scheduled task: Daily at 2:00 AM (SchoolSystem-Backup)"
Write-Host ""
Write-Host "Backup Details:"
Write-Host "  - Local backup: %USERPROFILE%\SchoolSystemBackups (or custom via BACKUP_LOCAL_DIR)"
Write-Host "  - Google Drive folder: $GooglePath"
Write-Host "  - Schedule: Daily at 2:00 AM"
Write-Host "  - Verification: Local + Google Drive checksum comparison"
Write-Host ""
Write-Host "The backup script will:"
Write-Host "  1. Create a local database backup"
Write-Host "  2. Verify the backup is valid"
Write-Host "  3. Upload to Google Drive (if rclone configured)"
Write-Host "  4. Verify the Google Drive upload"
Write-Host "  5. Run daily at 2:00 AM automatically"
Write-Host ""
Write-Host "Test the backup now by running: .\\scripts\\backup-school.ps1"
Write-Host "="
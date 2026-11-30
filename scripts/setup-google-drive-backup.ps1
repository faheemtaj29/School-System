[CmdletBinding()]
param(
  [string]$RemoteName = 'school-google-drive',
  [string]$GooglePath = 'School-System-Backups'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'Install rclone from https://rclone.org/downloads/, then run this script again.' }
  winget install --id Rclone.Rclone --exact --accept-source-agreements --accept-package-agreements
  if ($LASTEXITCODE -ne 0) { throw 'rclone installation failed.' }
  $env:Path += ";$env:ProgramFiles\rclone"
}

Write-Host 'A browser window will open. Sign in to the dedicated school Google account and allow only Google Drive access.'
Write-Host "In rclone: choose n (new remote), name it $RemoteName, choose Google Drive, then accept the defaults unless your school uses a Shared Drive."
& rclone config
if ($LASTEXITCODE -ne 0) { throw 'Google Drive configuration was not completed.' }

$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { throw '.env.local is missing. Create it from .env.local.example first.' }
$lines = Get-Content $envFile
$lines = $lines | Where-Object { $_ -notmatch '^GOOGLE_DRIVE_(RCLONE_REMOTE|BACKUP_PATH)=' }
$lines += "GOOGLE_DRIVE_RCLONE_REMOTE=$RemoteName"
$lines += "GOOGLE_DRIVE_BACKUP_PATH=$GooglePath"
Set-Content -Path $envFile -Value $lines -Encoding utf8

$backupScript = Join-Path $root 'scripts\backup-school.ps1'
$taskCommand = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$backupScript`""
schtasks.exe /Create /F /TN 'SchoolSystem-Backup' /SC DAILY /ST 02:00 /RL LIMITED /TR $taskCommand | Out-Host
Write-Host 'Google Drive backup is configured. A verified backup will run daily at 2:00 AM.'

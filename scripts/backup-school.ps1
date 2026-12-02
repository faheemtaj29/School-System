[CmdletBinding()]
param(
  [string]$LocalBackupRoot = $env:BACKUP_LOCAL_DIR,
  [string]$GoogleRemote = $env:GOOGLE_DRIVE_RCLONE_REMOTE,
  [string]$GooglePath = $env:GOOGLE_DRIVE_BACKUP_PATH
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

# Import environment variables from .env.local
function Import-EnvFile([string]$Path) {
  if (-not (Test-Path $Path)) { return }
  Get-Content $Path | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and -not $_.Trim().StartsWith('#')) {
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if (-not [Environment]::GetEnvironmentVariable($Matches[1], 'Process')) {
        [Environment]::SetEnvironmentVariable($Matches[1], $value, 'Process')
      }
    }
  }
}

Import-EnvFile (Join-Path $root '.env.local')

# Set default local backup root if not configured
if (-not $LocalBackupRoot) { $LocalBackupRoot = Join-Path $env:USERPROFILE 'SchoolSystemBackups' }
if (-not $GoogleRemote) { $GoogleRemote = $env:GOOGLE_DRIVE_RCLONE_REMOTE }
if (-not $GooglePath) { $GooglePath = $env:GOOGLE_DRIVE_BACKUP_PATH }
if (-not $GooglePath) { $GooglePath = 'School-System-Backups' }

New-Item -ItemType Directory -Force -Path $LocalBackupRoot | Out-Null
$env:BACKUP_DIR = $LocalBackupRoot

& npm.cmd run db:backup
if ($LASTEXITCODE -ne 0) { throw 'Database backup failed. Nothing was uploaded.' }

$snapshot = Get-ChildItem $LocalBackupRoot -Directory | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
if (-not $snapshot) { throw 'No backup snapshot was created.' }

& npm.cmd run backup:verify -- $snapshot.FullName
if ($LASTEXITCODE -ne 0) { throw 'Backup verification failed. Nothing was uploaded.' }

# User-uploaded media is not stored in MongoDB and must be protected too.
$media = Join-Path $root 'storage'
if (Test-Path $media) {
  Copy-Item $media (Join-Path $snapshot.FullName 'storage') -Recurse -Force
}

# Google Drive upload - auto-handle configuration
if ($GoogleRemote) {
  # Check if rclone is available
  if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
    Write-Warning "rclone is not installed. Google Drive backup skipped. Run scripts\setup-google-drive-backup.ps1 to configure."
    Write-Warning "Local verified backup created: $($snapshot.FullName). Google Drive is not configured yet."
    exit 0
  }

  $remoteTarget = "$GoogleRemote`:$GooglePath/$($snapshot.Name)"
  & rclone copy $snapshot.FullName $remoteTarget --create-empty-src-dirs --checksum --retries 3 --low-level-retries 10
  if ($LASTEXITCODE -ne 0) { throw 'Google Drive upload failed. The verified local backup remains available.' }
  & rclone check $snapshot.FullName $remoteTarget --one-way --size-only
  if ($LASTEXITCODE -ne 0) { throw 'Google Drive verification failed. The verified local backup remains available.' }
  Write-Host "Verified local and Google Drive backup completed: $($snapshot.Name)"
} else {
  Write-Warning "Google Drive remote not configured. Local backup created: $($snapshot.Name)"
  Write-Host "Run scripts\setup-google-drive-backup.ps1 to configure Google Drive backup."
  Write-Host "Local backup remains available at: $LocalBackupRoot"
}

Write-Host "Backup completed successfully: $($snapshot.Name)"
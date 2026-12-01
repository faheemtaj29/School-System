function Read-BackupPreference([string]$Name) {
    try {
        $file = Get-Item -LiteralPath (Join-Path $Files $Name) -ErrorAction Stop
        if (!$file.PSIsContainer -and $file.Length -le 512 -and !($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            return [IO.File]::ReadAllText($file.FullName).Trim()
        }
    } catch { }
    return ''
}

function Get-BackupPreferences {
    $text = Read-BackupPreference 'backup-preferences.json'
    try { $raw = ConvertFrom-Json -InputObject $text -ErrorAction Stop } catch { $raw = $null }
    $schedule = 'off'
    $drive = $false
    $scheduleChangedAt = $null
    if ($raw) {
        if ($raw.PSObject.Properties['schedule'] -and $raw.schedule -cin 'daily', 'weekly') { $schedule = $raw.schedule }
        $drive = $raw.PSObject.Properties['googleDrive'] -and $raw.googleDrive -is [bool] -and $raw.googleDrive
        if ($raw.PSObject.Properties['scheduleChangedAt'] -and $raw.scheduleChangedAt -is [string]) {
            $parsed = [DateTimeOffset]::MinValue
            if ([DateTimeOffset]::TryParse($raw.scheduleChangedAt, [ref]$parsed)) { $scheduleChangedAt = $parsed.LocalDateTime }
        }
    }
    return @{ schedule = $schedule; googleDrive = [bool]$drive; scheduleChangedAt = $scheduleChangedAt }
}

function Get-BackupCutoff([string]$Schedule, [DateTime]$Now) {
    $cutoff = $Now.Date.AddHours(2)
    if ($Schedule -eq 'weekly') { $cutoff = $cutoff.AddDays(-[int]$cutoff.DayOfWeek) }
    if ($Now -lt $cutoff) {
        if ($Schedule -eq 'weekly') { return $cutoff.AddDays(-7) }
        return $cutoff.AddDays(-1)
    }
    return $cutoff
}

function Publish-BackupStatus($Status) {
    Write-Atomic (Join-Path $PointerDirectory 'backup-status.json') ($Status | ConvertTo-Json -Compress)
}

function Get-BackupState {
    $status = [ordered]@{
        request = $null; localResult = 'idle'; lastLocalAt = $null; lastAttemptAt = $null
        driveConfigured = $false; driveResult = 'off'; driveMode = $null; lastDriveAt = $null
        pcCopyPath = $null; pcCopyResult = 'off'; lastPcCopyAt = $null
    }
    try {
        $stored = Get-Content -LiteralPath (Join-Path $PointerDirectory 'backup-status.json') -Raw -ErrorAction Stop | ConvertFrom-Json
        foreach ($name in @($status.Keys)) {
            if ($stored.PSObject.Properties[$name]) { $status[$name] = $stored.$name }
        }
    } catch { }
    return ,$status
}

function Test-CloudBackupConfig([string]$Rclone, [string]$Config) {
    if (!(Test-Path -LiteralPath $Rclone -PathType Leaf) -or !(Test-Path -LiteralPath $Config -PathType Leaf)) { return $false }
    $remotes = & $Rclone --config $Config listremotes --long
    if ($LASTEXITCODE -ne 0 -or !($remotes -match '^school-drive:\s+drive(?:\s|$)') -or
        !($remotes -match '^school-cloud:\s+crypt(?:\s|$)')) { return $false }
    $cloud = & $Rclone --config $Config config redacted school-cloud
    return $LASTEXITCODE -eq 0 -and
        [bool]($cloud -match '^remote\s*=\s*school-drive:Sabaq-School-Backups/?\s*$') -and
        !($cloud -match '^filename_encryption\s*=\s*off\s*$')
}

function Copy-VerifiedBackupToDrive([string]$Folder, [string]$Rclone, [string]$Config, [string]$Marker = '.drive-pending') {
    $destination = 'school-cloud:' + [IO.Path]::GetFileName($Folder)
    $common = @('--config', $Config, '--contimeout', '10s', '--timeout', '30s', '--retries', '1', '--low-level-retries', '2')
    $exclude = @('--exclude', '/.drive-pending', '--exclude', '/.pc-pending', '--exclude', '/complete.txt')
    & $Rclone copy $Folder $destination @common @exclude --max-duration 3m --cutoff-mode hard | Out-Host
    if ($LASTEXITCODE) { throw 'Backup copy failed.' }
    & $Rclone cryptcheck $Folder $destination @common @exclude | Out-Host
    if ($LASTEXITCODE) { throw 'Backup copy verification failed.' }
    & $Rclone copyto (Join-Path $Folder 'complete.txt') "$destination/complete.txt" @common | Out-Host
    if ($LASTEXITCODE) { throw 'Could not upload the backup completion marker.' }
    Remove-Item -LiteralPath (Join-Path $Folder $Marker) -Force
}

function Invoke-BackupMaintenance {
    $preferences = Get-BackupPreferences
    $status = Get-BackupState
    $request = Read-BackupPreference 'backup-request.txt'
    $manual = $request -cmatch '^[a-f0-9]{32}$' -and ($request -cne $status.request -or $status.localResult -eq 'running')
    $now = Get-Date
    $automatic = $false
    if ($preferences.schedule -ne 'off') {
        $cutoff = Get-BackupCutoff $preferences.schedule $now
        $automatic = (!$preferences.scheduleChangedAt -or $preferences.scheduleChangedAt -le $cutoff) -and
            (!$status.lastLocalAt -or [DateTimeOffset]::Parse($status.lastLocalAt).LocalDateTime -lt $cutoff) -and
            (!$status.lastAttemptAt -or [DateTimeOffset]::Parse($status.lastAttemptAt).LocalDateTime -lt $now.AddHours(-1))
    }
    $rclone = Join-Path $Runtime 'rclone.exe'
    $destination = Get-DriveBackupDestination $rclone
    if ($status.driveMode -and $status.driveMode -ne $destination.mode) { $status.lastDriveAt = $null }
    $status.driveMode = $destination.mode
    $status.driveConfigured = $destination.configured
    if ($manual -or $automatic) {
        if ($manual) { $status.request = $request }
        $status.localResult = 'running'
        $status.lastAttemptAt = [DateTime]::UtcNow.ToString('o')
        Publish-BackupStatus $status
        try {
            try {
                Stop-App
                $snapshot = New-UpdateBackup (Read-Active)
                if (!(Test-Path -LiteralPath (Join-Path $snapshot 'complete.txt'))) { throw 'No verified snapshot was created.' }
                $status.localResult = 'saved'
                $status.lastLocalAt = [DateTime]::UtcNow.ToString('o')
                if ($preferences.googleDrive) { Write-Atomic (Join-Path $snapshot '.drive-pending') '' }
            } finally {
                Start-Service -Name $AppService
                Wait-App (Read-Active)
            }
        } catch {
            $status.localResult = 'failed'
            Write-ServerLog "Backup failed: $($_.Exception.Message)"
        }
        Publish-BackupStatus $status
    }
    Invoke-SecondaryBackupCopy $status $rclone
    if (!$preferences.googleDrive) {
        $status.driveResult = 'off'
    } elseif (!$status.driveConfigured) {
        $status.driveResult = 'not-configured'
    } elseif (!$destination.available) {
        $status.driveResult = 'retry'
    } else {
        $backupRoot = Join-Path $DataRoot 'backups'
        $queued = Get-ChildItem -LiteralPath $backupRoot -Directory -ErrorAction SilentlyContinue |
            Where-Object {
                !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName 'complete.txt')) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName '.drive-pending'))
            } | Sort-Object Name | Select-Object -First 1
        if ($queued) {
            $status.driveResult = 'running'
            Publish-BackupStatus $status
            try {
                Copy-VerifiedBackupToDrive $queued.FullName $rclone $destination.config
                $status.driveResult = 'saved'
                $status.lastDriveAt = [DateTime]::UtcNow.ToString('o')
            } catch {
                $status.driveResult = 'retry'
                Write-ServerLog 'Google Drive backup deferred; the verified PC copy is retained.'
            }
        } else {
            $status.driveResult = if ($status.lastDriveAt) { 'saved' } else { 'idle' }
        }
    }
    Publish-BackupStatus $status
}

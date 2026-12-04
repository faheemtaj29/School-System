[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$helperPath = $PSCommandPath
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this release tool in Windows PowerShell as Administrator.'
}
$installed = Join-Path $env:ProgramFiles 'Sabaq School Server\runtime'
. (Join-Path $installed 'update.ps1')

$ran = Use-ServerLock {
    if (Test-Path -LiteralPath $Journal) { throw 'Wait for the pending app update to finish.' }
    $version = Read-Active
    if (!$version -or (Convert-Version $version) -lt [version]'0.1.4') {
        throw 'Let the signed app release install before upgrading the Windows backup runtime.'
    }
    # The app updater verified the ZIP before staging this read-only Program Files release.
    $worker = Join-Path $Releases "$version\scripts\windows"
    if ($helperPath -ine (Join-Path $worker 'Install-BackupRuntime.ps1')) {
        throw 'Run the helper from the active, verified app version in Program Files.'
    }
    $stamp = Join-Path $State 'backup-runtime-version.txt'
    if (Test-Path -LiteralPath $stamp) {
        $previousVersion = Convert-Version ([IO.File]::ReadAllText($stamp).Trim())
        if ($previousVersion -gt (Convert-Version $version)) { throw 'Refusing a Windows runtime downgrade.' }
    }
    $snapshot = Join-Path $State "backup-runtime-$([guid]::NewGuid())"
    $names = @('common.ps1', 'github-release.mjs', 'backup.ps1', 'drive-mirror.ps1', 'pc-backup.ps1', 'Open-PCBackupFolder.ps1', 'rollback.ps1', 'restore.ps1', 'update.ps1', 'maintenance.ps1')
    $scripts = @{}
    foreach ($name in $names) {
        $source = Get-Item -LiteralPath (Join-Path $worker "backup-runtime\$name") -ErrorAction SilentlyContinue
        if (!$source) { $source = Get-Item -LiteralPath (Join-Path $worker $name) -ErrorAction SilentlyContinue }
        if (!$source -or $source.PSIsContainer -or $source.Length -le 0 -or $source.Length -gt 128KB -or ($source.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Invalid signed runtime entry $name."
        }
        $scripts[$name] = [IO.File]::ReadAllText($source.FullName)
        if ($name -like '*.ps1') {
            $tokens = $null; $errors = $null
            $null = [System.Management.Automation.Language.Parser]::ParseInput($scripts[$name], [ref]$tokens, [ref]$errors)
            if ($errors) { throw "Invalid PowerShell in signed runtime entry $name." }
        }
    }
    $null = New-Item -ItemType Directory -Path $snapshot
    foreach ($name in $names) {
        $existing = Join-Path $Runtime $name
        if (Test-Path -LiteralPath $existing) { Copy-Item -LiteralPath $existing -Destination $snapshot }
    }
    try {
        $rclone = Join-Path $Runtime 'rclone.exe'
        if (!(Test-Path -LiteralPath $rclone)) {
            Copy-Item -LiteralPath (Join-Path $worker 'backup-runtime\rclone.exe') -Destination $rclone
        }
        foreach ($name in $names) { Write-Atomic (Join-Path $Runtime $name) $scripts[$name] }
        . (Join-Path $Runtime 'maintenance.ps1')
        $status = Get-BackupState
        $destination = Get-DriveBackupDestination $rclone
        $status.driveConfigured = $destination.configured
        $status.driveMode = $destination.mode
        $status.pcCopyPath = (Get-SecondaryBackupDestination $rclone).path
        Publish-BackupStatus $status
        Publish-RollbackStatus (Get-RollbackStatus)
        foreach ($kind in 'PC', 'Drive') {
            try { Register-BackupPicker $kind } catch { Write-ServerLog "$kind backup picker registration deferred: $($_.Exception.Message)" }
        }
        if (!(Test-Path -LiteralPath (Join-Path $PointerDirectory 'update-progress.json'))) { Write-UpdateProgress 'idle' }
        Write-Atomic $stamp $version
        Write-ServerLog "Backup runtime installed from signed release $version."
    } catch {
        foreach ($name in $names) {
            $original = Join-Path $snapshot $name
            if (Test-Path -LiteralPath $original) {
                Write-Atomic (Join-Path $Runtime $name) ([IO.File]::ReadAllText($original))
            }
        }
        throw
    }
    return $true
} -WaitSeconds 30
if (!$ran) { throw 'Another maintenance operation is in progress.' }
Write-Host 'Signed Windows backup runtime installed. Refresh Admin Settings to see the backup options.'

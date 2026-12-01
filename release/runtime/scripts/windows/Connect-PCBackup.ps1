[CmdletBinding()]
param([string]$Folder)

$ErrorActionPreference = 'Stop'
$helperPath = $PSCommandPath
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Open Windows PowerShell as Administrator to choose the server backup folder.'
}
. (Join-Path $env:ProgramFiles 'Sabaq School Server\runtime\update.ps1')
$version = Read-Active
if (!$version -or (Convert-Version $version) -lt [version]'0.1.9') { throw 'Wait for signed app release v0.1.9 or later.' }
$worker = Join-Path $Releases "$version\scripts\windows"
if ($helperPath -ine (Join-Path $worker 'Connect-PCBackup.ps1')) { throw 'Run the helper from the active signed release.' }
. (Join-Path $worker 'backup-runtime\pc-backup.ps1')
if (!$Folder) {
    Add-Type -AssemblyName System.Windows.Forms
    $picker = [Windows.Forms.FolderBrowserDialog]::new()
    try {
        $picker.Description = 'Choose a folder on a second local drive or USB. A Sabaq-School-Backups subfolder will be used.'
        $picker.ShowNewFolderButton = $true
        if ($picker.ShowDialog() -ne [Windows.Forms.DialogResult]::OK) { return }
        $Folder = $picker.SelectedPath
    } finally { $picker.Dispose() }
}
$selected = Get-SecondaryBackupDirectory $Folder
$destination = Join-Path $selected 'Sabaq-School-Backups'
Write-Host "Encrypted backup destination: $destination"
if ((Read-Host 'Type SECOND DRIVE to confirm this destination') -cne 'SECOND DRIVE') { return }

& (Join-Path $worker 'Install-BackupRuntime.ps1')
. (Join-Path $Runtime 'maintenance.ps1')

function Read-RecoveryPassphrase([string]$Prompt) {
    $value = Read-Host $Prompt -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($value)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer); $value.Dispose() }
}

$rclone = Join-Path $Runtime 'rclone.exe'
$existing = Get-SecondaryBackupDestination $rclone
if ($existing.path -ieq $destination) {
    if (!$existing.available) { throw 'Reconnect the original drive. Its existing encryption settings have been preserved.' }
    Write-Host 'This backup folder is already configured.'
    return
}
$password = Read-RecoveryPassphrase 'New backup recovery passphrase (at least 16 characters)'
$repeat = Read-RecoveryPassphrase 'Repeat recovery passphrase'
try {
    if ($password.Length -lt 16 -or $password -cne $repeat -or $password -match '[\r\n]' -or $password.Trim() -cne $password) {
        throw 'Use matching passphrases of at least 16 characters, with no leading or trailing spaces.'
    }
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $obscured = $password | & $rclone obscure -
    if ($LASTEXITCODE -ne 0 -or !$obscured) { throw 'Could not create the backup encryption settings.' }
} finally { $password = $null; $repeat = $null }

$ran = Use-ServerLock {
    if ((Read-Active) -cne $version -or (Test-Path -LiteralPath $Journal)) { throw 'An update is in progress. Retry after it finishes.' }
    $null = Get-SecondaryBackupDirectory $selected
    if (Test-Path -LiteralPath $destination) {
        $null = Get-SecondaryBackupDirectory $destination
        if (Get-ChildItem -LiteralPath $destination -Force | Select-Object -First 1) {
            throw 'This folder already contains a backup or recovery marker. To protect it, choose a different destination.'
        }
    } else {
        $null = New-Item -ItemType Directory -Path $destination
    }
    $path = (Get-SecondaryBackupDirectory $destination).Replace('\', '/')
    $config = Join-Path $State 'backup-pc.conf'
    $marker = Join-Path $State 'backup-pc-target.json'
    $previousConfig = if (Test-Path -LiteralPath $config) { [IO.File]::ReadAllText($config) }
    $previousMarker = if (Test-Path -LiteralPath $marker) { [IO.File]::ReadAllText($marker) }
    $id = [guid]::NewGuid().ToString('N')
    Write-Atomic (Join-Path $destination '.sabaq-pc-backup-id') $id
    try {
        Write-Atomic $config @"
[school-cloud]
type = crypt
remote = $path
filename_encryption = standard
directory_name_encryption = true
password = $obscured
"@
        Write-Atomic $marker (@{ path = $destination; id = $id } | ConvertTo-Json -Compress)
        if (!(Get-SecondaryBackupDestination $rclone).available) { throw 'Could not verify the dedicated backup destination.' }
    } catch {
        if ($previousConfig) { Write-Atomic $config $previousConfig }
        elseif (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config -Force }
        if ($previousMarker) { Write-Atomic $marker $previousMarker }
        elseif (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
        throw
    }
    if ($previousConfig) { Write-Atomic (Join-Path $State "backup-pc-former-$([guid]::NewGuid()).conf") $previousConfig }
    $status = Get-BackupState
    $status.pcCopyPath = $destination
    $status.lastPcCopyAt = $null
    $status.pcCopyResult = 'idle'
    $latest = Get-ChildItem -LiteralPath (Join-Path $DataRoot 'backups') -Directory -ErrorAction SilentlyContinue |
        Where-Object { !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'complete.txt')) } |
        Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if ($latest) { Write-Atomic (Join-Path $latest.FullName '.pc-pending') '' }
    Publish-BackupStatus $status
    Write-ServerLog 'Encrypted second-drive backup folder configured.'
    return $true
} -WaitSeconds 30
if (!$ran) { throw 'Another maintenance operation is running. Retry after it finishes.' }
Write-Host 'Folder configured. Keep the passphrase somewhere off this PC. Verify a copy in Settings before formatting Windows.'

[CmdletBinding()]
param([string]$Folder)

$ErrorActionPreference = 'Stop'
$helperPath = $PSCommandPath
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Open Windows PowerShell as Administrator to connect a school Drive folder.'
}
$installed = Join-Path $env:ProgramFiles 'Sabaq School Server\runtime'
. (Join-Path $installed 'update.ps1')
$version = Read-Active
if (!$version -or (Convert-Version $version) -lt [version]'0.1.7') { throw 'Wait for signed app release v0.1.7 or later.' }
$worker = Join-Path $Releases "$version\scripts\windows"
if ($helperPath -ine (Join-Path $worker 'Connect-DriveMirror.ps1')) {
    throw 'Run the helper from the active, verified app version in Program Files.'
}
. (Join-Path $worker 'backup-runtime\drive-mirror.ps1')
if (!$Folder) {
    Add-Type -AssemblyName System.Windows.Forms
    $picker = [Windows.Forms.FolderBrowserDialog]::new()
    try {
        $picker.Description = 'Choose the local Google Drive Mirror files folder for the approved school account.'
        $picker.ShowNewFolderButton = $false
        $suggestion = Join-Path $env:USERPROFILE 'My Drive'
        if (Test-Path -LiteralPath $suggestion -PathType Container) { $picker.SelectedPath = $suggestion }
        if ($picker.ShowDialog() -ne [Windows.Forms.DialogResult]::OK) { return }
        $Folder = $picker.SelectedPath
    } finally { $picker.Dispose() }
}
$selected = Get-LocalMirrorDirectory $Folder
Write-Host "Selected folder: $selected"
Write-Host 'Confirm that Google Drive for desktop syncs this folder to the school-approved account.'
if ((Read-Host 'Type SCHOOL DRIVE to confirm') -cne 'SCHOOL DRIVE') { return }

& (Join-Path $worker 'Install-BackupRuntime.ps1')
. (Join-Path $Runtime 'maintenance.ps1')

function New-MirrorSecret([string]$Rclone) {
    $bytes = [byte[]]::new(32)
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $secret = [Convert]::ToBase64String($bytes)
    $obscured = $secret | & $Rclone obscure -
    if ($LASTEXITCODE -ne 0 -or !$obscured) { throw 'Could not protect the backup encryption key.' }
    return $obscured
}

$ran = Use-ServerLock {
    if ((Read-Active) -cne $version -or (Test-Path -LiteralPath $Journal)) { throw 'An update is in progress. Retry after it finishes.' }
    $config = Join-Path $State 'backup-mirror.conf'
    $marker = Join-Path $State 'backup-mirror-target.txt'
    $folder = Join-Path (Get-LocalMirrorDirectory $selected) 'Sabaq-School-Backups'
    $rclone = Join-Path $Runtime 'rclone.exe'
    if (Test-Path -LiteralPath $config) {
        if (!(Test-Path -LiteralPath $marker) -or [IO.File]::ReadAllText($marker).Trim() -ine $folder) {
            throw 'A mirror backup is already configured. Its encryption keys and destination have been preserved.'
        }
    } else {
        if (Test-Path -LiteralPath $folder) {
            $null = Get-LocalMirrorDirectory $folder
            if (Get-ChildItem -LiteralPath $folder -Force | Select-Object -First 1) {
                throw 'Choose a different folder. An earlier Sabaq backup folder exists here and its encryption keys must not be replaced.'
            }
        } else {
            $null = New-Item -ItemType Directory -Path $folder
        }
        $root = (Get-LocalMirrorDirectory $folder).Replace('\', '/')
        $password = New-MirrorSecret $rclone
        $salt = New-MirrorSecret $rclone
        Write-Atomic $marker $folder
        Write-Atomic $config @"
[school-cloud]
type = crypt
remote = $root
filename_encryption = standard
directory_name_encryption = true
password = $password
password2 = $salt
"@
    }
    $destination = Get-DriveBackupDestination $rclone
    if (!$destination.configured -or !$destination.available) { throw 'The mirrored destination could not be verified.' }
    $status = Get-BackupState
    if ($status.driveMode -ne 'mirror') { $status.lastDriveAt = $null }
    $status.driveConfigured = $true
    $status.driveMode = 'mirror'
    $status.driveResult = 'idle'
    Publish-BackupStatus $status
    Write-ServerLog 'Encrypted Google Drive mirror backup destination configured.'
    return $true
} -WaitSeconds 30
if (!$ran) { throw 'Another maintenance operation is running. Retry once it finishes.' }
Write-Host 'Connected. In Admin Settings > Backups, enable Send a copy to Google Drive and select Back up now.'
Write-Host 'Store a secure offline copy of the protected backup-mirror.conf before relying on cloud recovery.'

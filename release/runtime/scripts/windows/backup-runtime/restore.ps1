# Restore a verified Sabaq update backup without changing the active release version.
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory)][string]$Backup,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\update.ps1"

$principal = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
if (!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Restoring a school backup requires an elevated Administrator PowerShell session.'
}

$backupItem = Get-Item -LiteralPath $Backup -Force -ErrorAction Stop
if (!$backupItem.PSIsContainer -or ($backupItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Choose a normal backup directory.'
}
$backupPath = $backupItem.FullName
$active = Read-Active
if (!$active) { throw 'No active release was found.' }
$version = Convert-Version $active

if (!$Force -and !$PSCmdlet.ShouldProcess($backupPath, 'Stop Sabaq, restore verified MongoDB backup with --drop, restart active release')) {
    return
}

Stop-App
try {
    # Preserve the current database before destructive restore.
    $safety = New-UpdateBackup $active
    Write-ServerLog "Pre-restore safety backup: $safety"
    Restore-UpdateBackup $backupPath
} finally {
    Start-Service -Name $AppService -ErrorAction SilentlyContinue
}

Wait-App $version
Wait-ReleaseHealth $version
Write-UpdateProgress 'installed' $version 'Database restored'
Write-ServerLog "Restored verified backup $backupPath for active release $version."

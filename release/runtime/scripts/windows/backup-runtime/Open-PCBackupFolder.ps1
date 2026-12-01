[CmdletBinding()]
param([ValidateSet('PC', 'Drive')][string]$Mode = 'PC')

$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -Verb RunAs -ArgumentList "-NoProfile -STA -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Mode $Mode"
    exit
}

try {
    . "$PSScriptRoot\common.ps1"
    $version = Read-Active
    if (!$version) { throw 'Sabaq School Server is not ready.' }
    $script = if ($Mode -eq 'Drive') { 'Connect-DriveMirror.ps1' } else { 'Connect-PCBackup.ps1' }
    $helper = Join-Path $Releases "$version\scripts\windows\$script"
    if (!(Test-Path -LiteralPath $helper -PathType Leaf)) { throw 'This Sabaq release does not contain the backup folder picker.' }
    & $helper
} catch {
    Write-Host $_.Exception.Message
    $null = Read-Host 'Press Enter to close'
    exit 1
}

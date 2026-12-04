param(
    [ValidateSet('Run','Apply','Check','Select','Install','Sync','VerifyBackup','RestoreBackup')][string]$Mode = 'Run',
    [string]$Package
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Publisher = Join-Path $PSScriptRoot 'Publish-Release.ps1'
$Runtime = Join-Path $env:ProgramFiles 'Sabaq School Server\runtime'
$Restore = Join-Path $Runtime 'restore.ps1'

# Legacy second updater removed: no unauthenticated MongoDB, no insecure Expand-Archive,
# no unsigned package path, no migration-bypassing activation. Use one signed release pipeline.
if ($Mode -eq 'RestoreBackup') {
    if (!$Package) { throw 'Supply the backup directory using -Package.' }
    if (!(Test-Path -LiteralPath $Restore -PathType Leaf)) { throw 'Signed restore.ps1 is not installed.' }
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Restore -Backup $Package
    if ($LASTEXITCODE) { throw 'Restore failed.' }
    return
}

if ($Mode -eq 'VerifyBackup') {
    throw 'Use elevated signed restore.ps1 -Backup <folder>; it verifies before restoring. No separate unsigned verifier.'
}

if ($Mode -in @('Apply','Select','Install','Check')) {
    Write-Warning 'Legacy Select/Apply/Check is disabled. Publish a signed release, or use signed local-update.ps1.'
    throw "Unsafe legacy mode $Mode removed. Use $Publisher or $Runtime\local-update.ps1."
}

throw "Legacy SeekSchoolServer mode $Mode removed. Run SabaqSchoolApp; updates use $Publisher. Root=$Root"

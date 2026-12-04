param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [string]$InstallRoot = (Join-Path $env:ProgramFiles 'Sabaq School Server')
)

$ErrorActionPreference = 'Stop'
$data = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$active = [IO.File]::ReadAllText((Join-Path $data 'version\active.txt')).Trim()
if ($active -cne $Version) { throw "Expected $Version as the active release; found $active." }

foreach ($service in 'SabaqSchoolApp', 'SabaqSchoolMongo') {
    $status = Get-CimInstance Win32_Service -Filter "Name='$service'"
    $expectedPath = Join-Path $InstallRoot "runtime\$service.exe"
    if (!$status -or $status.State -ne 'Running' -or
        $status.PathName.Trim('"') -ine $expectedPath) {
        throw "$service is not running from the expected Sabaq installation."
    }
}

$task = Get-ScheduledTask -TaskName 'Sabaq School Maintenance'
$script = Join-Path $InstallRoot 'runtime\maintenance.ps1'
if ($task.State -notin 'Ready', 'Running' -or !($task.Actions.Arguments | Where-Object { $_.Contains('"' + $script + '"') })) {
    throw 'The Sabaq maintenance task is disabled or points to a different runtime.'
}

$releaseRuntime = Join-Path $InstallRoot "versions\$Version\scripts\windows\backup-runtime"
foreach ($file in 'maintenance.ps1', 'update.ps1') {
    $installed = Join-Path $InstallRoot "runtime\$file"
    $packaged = Join-Path $releaseRuntime $file
    if ([IO.File]::ReadAllText($installed) -cne [IO.File]::ReadAllText($packaged)) {
        throw "The running task has a different $file from the verified release."
    }
}

$keyLine = Get-Content -LiteralPath (Join-Path $data 'settings\app.env') |
    Where-Object { $_.StartsWith('SCHOOL_HEALTH_KEY=') } | Select-Object -First 1
if (!$keyLine) { throw 'The installation health key is missing.' }
$key = $keyLine.Substring('SCHOOL_HEALTH_KEY='.Length)
$health = Invoke-RestMethod -Uri 'http://127.0.0.1:3002/api/public/school-health' -Headers @{'x-school-health' = $key} -TimeoutSec 10
if ($health.version -cne $Version -or $null -eq $health.migrationsPending -or $health.migrationsPending -ne 0) {
    throw 'Sabaq did not report the expected version with zero pending migrations.'
}
Write-Host "Verified ${Version}: app, database, migrations, maintenance task and installed updater files."

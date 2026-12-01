[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
throw 'This legacy helper targets a different updater and must not be used with the installed Sabaq School Server. Use Verify-Update.ps1 for read-only diagnostics.'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this helper in Windows PowerShell as Administrator.'
}

$root = Join-Path $env:ProgramFiles 'Sabaq School Server'
$runtime = Join-Path $root 'runtime'
$data = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$pointer = Join-Path $data 'active.txt'
$settings = Join-Path $data 'settings\app.env'
$node = Join-Path $runtime 'node.exe'
$shell = Join-Path $PSHOME 'powershell.exe'
$task = 'Sabaq School Server'
$updateTask = "$task-Update"
$syncTask = "$task-Sync"

if (!(Test-Path -LiteralPath $runtime)) { throw 'Sabaq School Server runtime is not installed.' }
if (!(Get-Service -Name 'SabaqSchoolApp' -ErrorAction SilentlyContinue)) { throw 'The SabaqSchoolApp service is not registered. Re-run the installer.' }

$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$options = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew -StartWhenAvailable

if (!(Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue)) {
    $action = New-ScheduledTaskAction -Execute $shell -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$runtime\run-app.ps1`""
    $trigger = New-ScheduledTaskTrigger -AtStartup
    Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Principal $principal -Settings $options -Force | Out-Null
    Write-Host "Registered startup task $task"
}

if (!(Get-ScheduledTask -TaskName $updateTask -ErrorAction SilentlyContinue)) {
    $argument = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$runtime\update.ps1`""
    $action = New-ScheduledTaskAction -Execute $shell -Argument "$argument -Mode Check"
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Days 3650)
    Register-ScheduledTask -TaskName $updateTask -Action $action -Trigger $trigger -Principal $principal -Settings $options -Force | Out-Null
    Write-Host "Registered update task $updateTask"
}

if (!(Get-ScheduledTask -TaskName $syncTask -ErrorAction SilentlyContinue)) {
    $argument = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$runtime\update.ps1`""
    $action = New-ScheduledTaskAction -Execute $shell -Argument "$argument -Mode Sync"
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration (New-TimeSpan -Days 3650)
    Register-ScheduledTask -TaskName $syncTask -Action $action -Trigger $trigger -Principal $principal -Settings $options -Force | Out-Null
    Write-Host "Registered sync task $syncTask"
}

if (Test-Path -LiteralPath $pointer) {
    $version = [IO.File]::ReadAllText($pointer).Trim()
    Write-Host "Active version: $version"
} else {
    Write-Host "WARNING: active.txt is missing. The installed version cannot be determined." -ForegroundColor Yellow
}

$svc = Get-Service -Name 'SabaqSchoolApp','SabaqSchoolMongo' -ErrorAction SilentlyContinue
foreach ($s in $svc) { Write-Host ("Service {0}: {1}" -f $s.Name, $s.Status) }
$port = Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue
Write-Host ("Port 3002: {0}" -f ($(if ($port) { "in use" } else { "free" })))

Write-Host ""
Write-Host "Update check can now be triggered with:"
Write-Host '  & "$env:ProgramFiles\Sabaq School Server\runtime\update.ps1"  (run via scheduled task or local-update.ps1)'

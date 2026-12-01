[CmdletBinding()]
param()

$ErrorActionPreference = 'Continue'
$data = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$active = Join-Path $data 'version\active.txt'
$root = Join-Path $env:ProgramFiles 'Sabaq School Server'
$versions = Join-Path $root 'versions'
$runtime = Join-Path $root 'runtime'

function Line($label, $value) { "{0,-34} {1}" -f $label, $value }

Write-Host "Sabaq School Server - update diagnostics" -ForegroundColor Cyan
Write-Host ""
Write-Host (Line "Installed root" $root)
Write-Host (Line "Data root" $data)
Write-Host (Line "Active version file" (Test-Path $active))
if (Test-Path $active) { Write-Host (Line "Active version" ([IO.File]::ReadAllText($active).Trim())) }
$dirs = Get-ChildItem $versions -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name
Write-Host (Line "Installed versions" ($dirs -join ', '))
$tasks = Get-ScheduledTask -TaskName 'Sabaq School Maintenance' -ErrorAction SilentlyContinue
Write-Host (Line "Scheduled tasks" (($tasks | ForEach-Object { "$($_.TaskName)=$($_.State)" }) -join ', '))
if (!$tasks) { Write-Host "  WARNING: no Sabaq School scheduled task found. Automatic updates and maintenance will not run." -ForegroundColor Yellow }
$svc = Get-Service -Name 'SabaqSchoolApp','SabaqSchoolMongo' -ErrorAction SilentlyContinue
foreach ($s in $svc) { Write-Host (Line "Service $($s.Name)" $s.Status) }
$port = Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue
Write-Host (Line "Port 3002" ($(if ($port) { "in use (PID $($port.OwningProcess))" } else { "free" })))
if ($port) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $($port.OwningProcess)" -ErrorAction SilentlyContinue
    if ($proc) { Write-Host ("  process: {0}" -f $proc.CommandLine) }
}

Write-Host ""
Write-Host "Recent updater log (if accessible):"
Get-Content -LiteralPath (Join-Path $data 'state\maintenance.log') -Tail 20 -ErrorAction Continue

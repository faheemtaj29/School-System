[CmdletBinding()]
param(
    [string]$Package,
    [string]$PublicKey = (Join-Path $PSScriptRoot 'release-public.pem')
)

$ErrorActionPreference = 'Continue'
$data = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$active = Join-Path $data 'active.txt'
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
$tasks = Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.TaskName -match 'Sabaq School' }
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

if ($Package) {
    Write-Host ""
    Write-Host "Package check: $Package" -ForegroundColor Cyan
    if (!(Test-Path $Package)) { Write-Host "  Package not found." -ForegroundColor Red; exit 1 }
    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'package.cjs')) {
        & node (Join-Path $PSScriptRoot 'package.cjs') verify $Package $PublicKey
        if ($LASTEXITCODE -eq 0) { Write-Host "  Signature: OK" -ForegroundColor Green } else { Write-Host "  Signature: FAILED" -ForegroundColor Red }
    } else {
        Write-Host "  package.cjs not found next to this script."
    }
    $zip = Get-Item -LiteralPath $Package
    Write-Host ("  Size: {0}" -f $zip.Length)
}

Write-Host ""
Write-Host "To force one update check now (elevated PowerShell):"
Write-Host '  & "$env:ProgramFiles\Sabaq School Server\server.ps1" -Mode Check'
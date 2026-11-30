[CmdletBinding()]
param(
  [int]$Port = 3002,
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Install Node.js LTS first, then run this script again.'
}
if (-not (Test-Path '.env.local')) {
  Copy-Item '.env.local.example' '.env.local'
  throw 'Created .env.local. Set MONGODB_URI and JWT_SECRET, then run this script again.'
}

& npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }

if (-not $SkipBuild) {
  & npm.cmd run local:build
  if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
}

$run = Join-Path $root 'scripts\run-school-production.ps1'
$taskCommand = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$run`" -Port $Port -NoBrowser"
schtasks.exe /Create /F /TN 'SchoolSystem-Production' /SC ONLOGON /RL LIMITED /TR $taskCommand | Out-Host

& "$PSScriptRoot\create-school-launcher.ps1"
& "$PSScriptRoot\run-school-production.ps1" -Port $Port
Write-Host 'Installed production startup task: SchoolSystem-Production'

[CmdletBinding()]
param(
  [int]$Port = 3002,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Test-PortOpen([int]$TargetPort) {
  try { return [bool](Get-NetTCPConnection -LocalPort $TargetPort -State Listen -ErrorAction Stop | Select-Object -First 1) }
  catch { return $false }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js LTS is not installed. Run scripts\\install-production.ps1 first.'
}

if (-not (Test-Path '.next-production\\BUILD_ID')) {
  Write-Host 'Creating the production build. This can take a few minutes...'
  & npm.cmd run local:build
  if ($LASTEXITCODE -ne 0) { throw 'The production build failed. Read the error above before starting the server.' }
}

if (-not (Test-PortOpen $Port)) {
  $env:SCHOOL_SERVER_HOST = '0.0.0.0'
  $node = (Get-Command node).Source
  $arguments = "scripts/local-server.mjs start $Port"
  Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden

  $deadline = (Get-Date).AddSeconds(25)
  do {
    Start-Sleep -Milliseconds 500
    if (Test-PortOpen $Port) { break }
  } while ((Get-Date) -lt $deadline)

  if (-not (Test-PortOpen $Port)) { throw "The server did not start on port $Port. Check the production-build log or run npm run local:start manually." }
}

$url = "http://localhost:$Port"
Write-Host "School System is running at $url"
if (-not $NoBrowser) { Start-Process $url }

[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$BuildDirectory,
    [Parameter(Mandatory)][string]$PayloadDirectory
)

$ErrorActionPreference = 'Stop'
$build = (Resolve-Path -LiteralPath $BuildDirectory).Path
$payload = (Resolve-Path -LiteralPath $PayloadDirectory).Path
$payloadBuild = Join-Path $payload '.next-production'
$sourceId = (Get-Content -LiteralPath (Join-Path $build 'BUILD_ID') -Raw).Trim()
$payloadId = (Get-Content -LiteralPath (Join-Path $payloadBuild 'BUILD_ID') -Raw).Trim()
if (!$sourceId -or $sourceId -cne $payloadId) {
    throw 'Static assets and standalone payload must come from the same Next.js build.'
}

$static = Join-Path $build 'static'
$destination = Join-Path $payloadBuild 'static'
if (!(Get-ChildItem -LiteralPath $static -Recurse -File -Filter '*.js' | Select-Object -First 1)) {
    throw 'The Next.js build produced no static JavaScript files.'
}
if (Test-Path -LiteralPath $destination) {
    throw 'Use a fresh staged payload without an existing static directory.'
}
Copy-Item -LiteralPath $static -Destination $destination -Recurse

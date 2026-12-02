param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [Parameter(Mandatory)][string]$PrivateKey,
    [Parameter(Mandatory)][string]$MongoMsi,
    [Parameter(Mandatory)][ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$MongoSha256,
    [Parameter(Mandatory)][string]$InnoCompiler,
    [switch]$UseExistingBuild
)
$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
if ($projectRoot.Contains('!')) { throw 'Build from a checkout whose path does not contain an exclamation mark.' }
if ($UseExistingBuild -and (
    !(Test-Path -LiteralPath (Join-Path $projectRoot '.next-windows-release/standalone/server.js')) -or
    !(Test-Path -LiteralPath (Join-Path $projectRoot '.next-windows-release/standalone/.next-windows-release/BUILD_ID'))
)) { throw 'No completed Windows standalone build is available to package.' }
$PrivateKey = (Resolve-Path -LiteralPath $PrivateKey).Path
$InnoCompiler = (Resolve-Path -LiteralPath $InnoCompiler).Path
if ((Get-FileHash -LiteralPath $MongoMsi).Hash -ne $MongoSha256) { throw 'MongoDB installer checksum mismatch.' }
$stage = Join-Path $PSScriptRoot 'stage'
$out = Join-Path $PSScriptRoot 'dist'
New-Item -ItemType Directory -Path $stage, $out | Out-Null
$tools = New-Item -ItemType Directory -Path (Join-Path $stage 'tools')
Copy-Item -LiteralPath $MongoMsi -Destination (Join-Path $stage 'mongodb.msi')
Copy-Item (Get-Command node.exe).Source -Destination (Join-Path $tools.FullName 'node.exe')
foreach ($name in @('server.ps1','package.cjs','download.cjs','snapshot.cjs','restore.cjs','sync.cjs')) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $tools.FullName
}
& node -e "const c=require('node:crypto'),f=require('node:fs'); f.writeFileSync(process.argv[2],c.createPublicKey(f.readFileSync(process.argv[1])).export({type:'spki',format:'pem'}));" $PrivateKey (Join-Path $tools.FullName 'release-public.pem')
if ($LASTEXITCODE -ne 0) { throw 'Could not load release key.' }
Push-Location $projectRoot
$previousMongoUri = $env:MONGODB_URI
try {
    # Next can evaluate server code at build time. Environment variables take
    # precedence over .env.local, so packaging cannot use the school database.
    $env:MONGODB_URI = 'mongodb://127.0.0.1:1/school_build?serverSelectionTimeoutMS=500'
    $env:SCHOOL_WINDOWS_PACKAGE = '1'
    $env:SCHOOL_DEV_DIST_DIR = '.next-windows-release'
    if (!$UseExistingBuild) {
        & node node_modules/next/dist/bin/next build --webpack
        if ($LASTEXITCODE -ne 0) { throw 'Next.js build failed.' }
    }
    $app = (Resolve-Path '.next-windows-release/standalone').Path
    $distDir = Join-Path $app '.next-windows-release'
    if (!(Test-Path (Join-Path $distDir 'BUILD_ID'))) { throw 'Missing standalone build ID.' }
    Copy-Item -Recurse -LiteralPath '.next-windows-release/static' -Destination (Join-Path $distDir 'static')
    & robocopy.exe public (Join-Path $app 'public') /E /XD uploads /NJH /NJS /NFL /NDL
    if ($LASTEXITCODE -ge 8) { throw 'Public asset staging failed.' }
    $payload = New-Item -ItemType Directory -Path (Join-Path $stage 'payload')
    foreach ($name in @('server.js','package.json','node_modules','public','.next-windows-release')) {
        Copy-Item -Recurse -LiteralPath (Join-Path $app $name) -Destination $payload.FullName
    }
    # Database migrations ship with the app and are run by the updater/startup fallback.
    $payloadScripts = New-Item -ItemType Directory -Force -Path (Join-Path $payload.FullName 'scripts\migrations')
    Copy-Item -LiteralPath (Join-Path $projectRoot 'scripts\migrations\run.js') -Destination $payloadScripts.FullName
    Copy-Item -Recurse -LiteralPath (Join-Path $projectRoot 'migrations') -Destination $payload.FullName
    [IO.File]::WriteAllText((Join-Path $payload.FullName 'version.txt'), $Version)
    & node (Join-Path $PSScriptRoot 'smoke.cjs') $payload.FullName
    if ($LASTEXITCODE -ne 0) { throw 'Packaged app startup check failed.' }
    $zip = Join-Path $out 'school-update.zip'
    & tar.exe -a -cf $zip -C $payload.FullName .
    if ($LASTEXITCODE -ne 0) { throw 'Package creation failed.' }
    & node (Join-Path $PSScriptRoot 'package.cjs') sign $zip $PrivateKey
    if ($LASTEXITCODE -ne 0) { throw 'Package signing failed.' }
    & $InnoCompiler "/DReleaseVersion=$Version" (Join-Path $PSScriptRoot 'Server.iss')
    if ($LASTEXITCODE -ne 0) { throw 'Installer build failed.' }
} finally {
    $env:MONGODB_URI = $previousMongoUri
    Pop-Location
}

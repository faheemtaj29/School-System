param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [Parameter(Mandatory)][string]$PackageDirectory,
    [Parameter(Mandatory)][string]$BootstrapRuntime,
    [Parameter(Mandatory)][string]$InnoCompiler,
    [string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$package = (Resolve-Path -LiteralPath $PackageDirectory).Path
$bootstrap = (Resolve-Path -LiteralPath $BootstrapRuntime).Path
$compiler = (Resolve-Path -LiteralPath $InnoCompiler).Path
$manifest = Get-Content -LiteralPath (Join-Path $package 'school-update.json') -Raw | ConvertFrom-Json
$zip = Get-Item -LiteralPath (Join-Path $package 'school-update.zip')
if ($manifest.version -cne $Version -or $manifest.bytes -ne $zip.Length -or
    $manifest.sha256 -ine (Get-FileHash -LiteralPath $zip.FullName).Hash) {
    throw 'Installer input does not match the signed release manifest.'
}

$stage = Join-Path $PSScriptRoot "stage\sabaq-$Version-$([guid]::NewGuid())"
$null = New-Item -ItemType Directory -Path $stage
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Install-WithDiagnostics.ps1') -Destination $stage
$freshInstallFiles = @(
    'install.ps1', 'bootstrap-mongo.mjs', 'run-app.ps1', 'local-update.ps1', 'show-setup-key.ps1',
    'node.exe', 'mongod.exe', 'mongodump.exe', 'mongorestore.exe', 'SabaqSchoolApp.exe', 'SabaqSchoolMongo.exe',
    'licenses\node-license.txt', 'licenses\rclone-license.txt', 'licenses\winsw-license.txt'
)
foreach ($file in $freshInstallFiles) {
    $source = Get-Item -LiteralPath (Join-Path $bootstrap $file)
    if ($source.PSIsContainer -or ($source.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Invalid bootstrap runtime file: $file"
    }
    $target = Join-Path $stage $file
    $null = New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force
    Copy-Item -LiteralPath $source.FullName -Destination $target
}

$worker = Join-Path $project 'release\runtime\scripts\windows'
foreach ($file in 'common.ps1','github-release.mjs') {
    Copy-Item -LiteralPath (Join-Path $worker $file) -Destination $stage
}
foreach ($file in 'backup.ps1','drive-mirror.ps1','pc-backup.ps1','Open-PCBackupFolder.ps1','rollback.ps1','restore.ps1','update.ps1','maintenance.ps1') {
    Copy-Item -LiteralPath (Join-Path $worker "backup-runtime\$file") -Destination $stage
}
Copy-Item -LiteralPath (Join-Path $project 'release\release-public.xml') -Destination $stage
$rclone = Join-Path $bootstrap 'rclone.exe'
$expectedRclone = (Get-Content -LiteralPath (Join-Path $project 'release\runtime\runtime.json') -Raw | ConvertFrom-Json).rclone.sha256
if ((Get-FileHash -LiteralPath $rclone).Hash -ine $expectedRclone) { throw 'rclone checksum mismatch.' }
Copy-Item -LiteralPath $rclone -Destination $stage

$compilerArguments = @("/DReleaseVersion=$Version", "/DRuntimeStage=$stage", "/DPackageDirectory=$package")
if ($OutputDirectory) { $compilerArguments += "/O$OutputDirectory" }
& $compiler @compilerArguments (Join-Path $PSScriptRoot 'Server.iss')
if ($LASTEXITCODE) { throw 'Installer build failed.' }

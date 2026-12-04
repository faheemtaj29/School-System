param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [Parameter(Mandatory)][string]$PackageDirectory,
    [Parameter(Mandatory)][string]$Installer,
    [string]$Destination = 'D:\Sabaq-v0.1.9'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$installation = Get-Item -LiteralPath $Installer
$destinationItem = Get-Item -LiteralPath $Destination
if (!$destinationItem.PSIsContainer -or ($destinationItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'The release destination must be an existing normal directory.'
}
$destinationPath = $destinationItem.FullName
$manifest = Get-Content -LiteralPath (Join-Path $PackageDirectory 'school-update.json') -Raw | ConvertFrom-Json
$package = Get-Item -LiteralPath (Join-Path $PackageDirectory 'school-update.zip')
if ($installation.VersionInfo.ProductVersion.Trim() -ne $Version -or
    $manifest.version -ne $Version -or $manifest.bytes -ne $package.Length -or
    $manifest.sha256 -ine (Get-FileHash -LiteralPath $package.FullName).Hash) {
    throw 'The installer, manifest and update ZIP must match the same release.'
}
$notes = Get-Content -LiteralPath (Join-Path $project 'src/backend/data/releases.json') -Raw | ConvertFrom-Json
if ($notes[0].version -ne $Version) { throw 'The source release notes have a different version.' }

$sourceRoot = "Sabaq-School-Server-$Version"
$sourceName = "Sabaq-School-Server-Source-$Version.zip"
$installerName = "Sabaq-School-Server-Setup-$Version-x64.exe"
$assetNames = @('school-update.zip', 'school-update.sig', 'school-update.json')
$lockPath = Join-Path $destinationPath '.sabaq-release.lock'
$lock = [IO.FileStream]::new($lockPath, [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None, 1, [IO.FileOptions]::DeleteOnClose)
$txn = Join-Path $destinationPath ".sabaq-release-$([guid]::NewGuid().ToString('N').Substring(0, 12))"
$stage = Join-Path $txn 'next'
$previous = Join-Path $txn 'previous'
$published = [Collections.Generic.List[string]]::new()
$moved = [Collections.Generic.List[string]]::new()
try {
    $null = New-Item -ItemType Directory -Path $stage, $previous
    $files = @(git -C $project -c core.quotepath=false ls-files -z)
    if ($LASTEXITCODE) { throw 'Could not enumerate source files.' }
    $added = @(git -C $project -c core.quotepath=false ls-files -z --others --exclude-standard -- src public scripts release deploy .github 'migrations/*.cjs')
    if ($LASTEXITCODE) { throw 'Could not enumerate new source files.' }
    $files += $added
    $files = @(($files -join '') -split "`0" | Sort-Object -Unique)
    $archivePath = Join-Path $stage $sourceName
    $archive = [IO.Compression.ZipFile]::Open($archivePath, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $files) {
            if (!$file) { continue }
            if ($file -ne '.env.local.example' -and
                $file -match '(^|/)(\.env[^/]*|node_modules|\.git)(/|$)|^(\.next[^/]*|dist|build|backups|storage|\.vercel|coverage|public/uploads|deploy/windows/(stage|dist))(/|$)|\.(pem|pfx|key|log)$') { continue }
            $source = Get-Item -LiteralPath (Join-Path $project $file) -Force -ErrorAction SilentlyContinue
            if (!$source) { continue }
            if ($source.PSIsContainer -or ($source.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                throw "Unsupported source entry: $file"
            }
            $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $source.FullName, "$sourceRoot/$file")
        }
    } finally { $archive.Dispose() }
    $archive = [IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
        foreach ($required in 'RELEASING.md', 'package.json', 'src/backend/data/releases.json', 'deploy/windows/build.ps1') {
            if (!$archive.GetEntry("$sourceRoot/$required")) { throw "Source archive is missing $required." }
        }
    } finally { $archive.Dispose() }

    Copy-Item -LiteralPath $installation.FullName -Destination (Join-Path $stage $installerName)
    foreach ($name in $assetNames) {
        Copy-Item -LiteralPath (Join-Path $PackageDirectory $name) -Destination (Join-Path $stage $name)
    }
    $names = @($sourceName, $installerName) + $assetNames
    $hashes = @{}
    foreach ($name in $names) { $hashes[$name] = (Get-FileHash -LiteralPath (Join-Path $stage $name)).Hash }
    if ($hashes['school-update.zip'] -ine $manifest.sha256 -or
        $hashes[$installerName] -ne (Get-FileHash -LiteralPath $installation.FullName).Hash) {
        throw 'Staged artifacts failed hash verification.'
    }

    $oldFiles = @(Get-ChildItem -LiteralPath $destinationPath -Force -File | Where-Object {
        $_.Name -in $assetNames -or $_.Name -match '^Sabaq-School-Server-(Source-\d+\.\d+\.\d+\.zip|Setup-\d+\.\d+\.\d+-x64\.exe)$'
    })
    foreach ($old in $oldFiles) {
        if ($old.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Linked release artifact: $($old.Name)" }
        if ($hashes.ContainsKey($old.Name) -and (Get-FileHash -LiteralPath $old.FullName).Hash -eq $hashes[$old.Name]) { continue }
        Move-Item -LiteralPath $old.FullName -Destination (Join-Path $previous $old.Name)
        $moved.Add($old.Name)
    }
    foreach ($name in $names) {
        $target = Join-Path $destinationPath $name
        if (!(Test-Path -LiteralPath $target)) {
            Move-Item -LiteralPath (Join-Path $stage $name) -Destination $target
            $published.Add($name)
        }
        if ((Get-FileHash -LiteralPath $target).Hash -ne $hashes[$name]) { throw "Final hash mismatch: $name" }
    }
} catch {
    foreach ($name in $published) { Remove-Item -LiteralPath (Join-Path $destinationPath $name) }
    foreach ($name in $moved) {
        Move-Item -LiteralPath (Join-Path $previous $name) -Destination (Join-Path $destinationPath $name)
    }
    throw
} finally {
    # Keep recovery files if rollback itself is interrupted.
    $lock.Dispose()
}

foreach ($folder in $stage, $previous) {
    Get-ChildItem -LiteralPath $folder -File -Force | Remove-Item -Force
    Remove-Item -LiteralPath $folder
}
Remove-Item -LiteralPath $txn
Write-Host "Verified installer, source and signed assets for $Version in $destinationPath."

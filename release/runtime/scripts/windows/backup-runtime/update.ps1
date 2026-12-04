. "$PSScriptRoot\common.ps1"

Add-Type -AssemblyName System.IO.Compression.FileSystem

function Invoke-Native([string]$File, [string[]]$Arguments) {
    # Native tools such as mongodump write progress to stderr. With
    # $ErrorActionPreference = 'Stop', Windows PowerShell turns that into a
    # terminating error, so run them with Continue and log their output.
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $File @Arguments 2>&1 | ForEach-Object { Write-ServerLog ([string]$_) }
    } finally {
        $ErrorActionPreference = $previous
    }
    return $LASTEXITCODE
}

$script:LastUpdatePhase = ''
function Write-UpdateProgress([string]$Phase, [string]$Version = '', [string]$Message = '') {
    try {
        $payload = @{
            phase = $Phase
            version = $Version
            changedAt = [DateTime]::UtcNow.ToString('o')
        }
        if ($Message) { $payload.message = $Message.Substring(0, [Math]::Min(300, $Message.Length)) }
        if ($Phase -eq 'failed' -and $script:LastUpdatePhase) { $payload.failedPhase = $script:LastUpdatePhase }
        if ($Phase -ne 'failed') { $script:LastUpdatePhase = $Phase }
        Write-Atomic (Join-Path $PointerDirectory 'update-progress.json') ($payload | ConvertTo-Json -Compress)
    } catch {
        # Status reporting must never block a verified update or its recovery.
    }
}

function Wait-ReleaseHealth([string]$Version) {
    $key = Get-Setting 'SCHOOL_HEALTH_KEY'
    $deadline = [DateTime]::UtcNow.AddSeconds(30)
    do {
        try {
            $result = Invoke-RestMethod -UseBasicParsing -TimeoutSec 4 `
                -Uri "http://127.0.0.1:$Port/api/public/school-health" -Headers @{ 'x-school-health' = $key }
            if ($result.version -ceq $Version -and
                (!$result.PSObject.Properties['migrationsPending'] -or [int]$result.migrationsPending -eq 0)) { return }
        } catch { }
        Start-Sleep -Seconds 1
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Release $Version started, but its database migrations or health check did not complete."
}

function Invoke-ReleaseMigrations([string]$ReleaseRoot, [string]$Version) {
    $runner = Join-Path $ReleaseRoot 'scripts\migrations\run.js'
    if (!(Test-Path -LiteralPath $runner -PathType Leaf)) {
        throw 'Release does not contain the database migration runner.'
    }
    $envFile = Join-Path $Settings 'app.env'
    $previousUri = $env:MONGODB_URI
    try {
        # The runner never invents a connection string; it uses the same authenticated
        # local MongoDB URI as the application.
        $env:MONGODB_URI = Get-LocalMongoUri
        $check = Invoke-Native $Node @("--env-file=$envFile", $runner, 'check')
        if ($check) { throw 'Release database migration validation failed.' }
        Write-UpdateProgress 'migrating' $Version
        $apply = Invoke-Native $Node @("--env-file=$envFile", $runner, 'up')
        if ($apply) { throw 'Database migration failed; the previous release remains active.' }
    } finally {
        if ($null -eq $previousUri) { Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue }
        else { $env:MONGODB_URI = $previousUri }
    }
}

# Small text files that make updates work. Native binaries and secrets are never
# replaced by this list. Add a signed file here when a future release needs it.
$script:ManagedRuntimeFiles = @(
    @{ Path = 'common.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'github-release.mjs'; MaxBytes = 128KB; PowerShell = $false },
    @{ Path = 'backup-runtime\backup.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\drive-mirror.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\pc-backup.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\Open-PCBackupFolder.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\rollback.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\restore.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\update.ps1'; MaxBytes = 128KB; PowerShell = $true },
    @{ Path = 'backup-runtime\maintenance.ps1'; MaxBytes = 128KB; PowerShell = $true }
)

function Install-ManagedRuntime([string]$ReleaseRoot) {
    $sourceRoot = Join-Path $ReleaseRoot 'scripts\windows'
    if (!(Test-Path -LiteralPath $sourceRoot -PathType Container)) {
        throw 'Release does not contain the Windows runtime scripts.'
    }
    $content = @{}
    $previous = @{}
    $existed = @{}
    foreach ($entry in $script:ManagedRuntimeFiles) {
        $relative = [string]$entry.Path
        if ($relative -match '(^|[\\/])\.\.([\\/]|$)' -or $relative -match '^[\\/]') {
            throw 'Invalid managed runtime path.'
        }
        $source = Join-Path $sourceRoot $relative
        if (!(Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "Release is missing signed runtime file $relative."
        }
        $item = Get-Item -LiteralPath $source
        if ($item.Length -le 0 -or $item.Length -gt [long]$entry.MaxBytes -or
            ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Invalid signed runtime file $relative."
        }
        $text = [IO.File]::ReadAllText($source)
        if ($text.IndexOf([char]0) -ge 0) { throw "Invalid signed runtime file $relative." }
        if ($entry.PowerShell) {
            $tokens = $null; $errors = $null
            $null = [System.Management.Automation.Language.Parser]::ParseInput($text, [ref]$tokens, [ref]$errors)
            if ($errors) { throw "Invalid PowerShell in signed runtime file $relative." }
        } else {
            if ((Invoke-Native $Node @('--check', $source))) {
                throw "Invalid JavaScript in signed runtime file $relative."
            }
        }
        # The installed service and scheduled task run the root runtime scripts.
        $target = Join-Path $Runtime (Split-Path -Leaf $relative)
        $existed[$target] = Test-Path -LiteralPath $target
        if ($existed[$target]) { $previous[$target] = [IO.File]::ReadAllText($target) }
        $content[$target] = $text
    }
    try {
        foreach ($target in $content.Keys) {
            Write-Atomic $target $content[$target]
        }
        Write-ServerLog "Windows runtime installed from signed release $(Split-Path -Leaf $ReleaseRoot)."
    } catch {
        $failure = $_
        foreach ($target in $content.Keys) {
            if ($existed[$target]) {
                Write-Atomic $target $previous[$target]
            } elseif (Test-Path -LiteralPath $target) {
                Remove-Item -LiteralPath $target -Force -ErrorAction SilentlyContinue
            }
        }
        throw $failure
    }
}

function Expand-VerifiedPackage([string]$Package, [string]$Destination) {
    $zip = [IO.Compression.ZipFile]::OpenRead($Package)
    try {
        $names = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
        $total = 0L
        foreach ($entry in $zip.Entries) {
            $relative = $entry.FullName.Replace('\', '/').TrimEnd('/')
            if (!$relative -or !$names.Add($relative)) { throw 'Unsafe ZIP entry.' }
            $attributes = $entry.ExternalAttributes
            if (($attributes -band 0x400) -or ((($attributes -shr 16) -band 0xF000) -notin 0, 0x4000, 0x8000)) {
                throw 'ZIP entries must be ordinary files or directories.'
            }
            foreach ($part in $relative.Split('/')) {
                if ($part -match '[:*?<>|"\x00-\x1f]' -or $part -in '.', '..' -or !$part -or
                    $part -match '[. ]$|^(CON|AUX|PRN|NUL|COM[1-9]|LPT[1-9])(\.|$)') {
                    throw 'Unsafe ZIP path.'
                }
            }
            $total += $entry.Length
            if ($total -gt 4GB) { throw 'Unpacked release exceeds 4 GiB.' }
        }
    } finally { $zip.Dispose() }
    # Windows PowerShell 5.1's ZIP extractor can fail on long Next.js paths.
    $null = New-Item -ItemType Directory -Path $Destination
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if ((Invoke-Native $tar @('-xf', $Package, '-C', $Destination))) { throw 'Could not extract the verified release ZIP.' }
}

function Get-VerifiedManifest([string]$Folder) {
    $manifest = Join-Path $Folder 'school-update.json'
    $signature = Join-Path $Folder 'school-update.sig'
    if ((Get-Item -LiteralPath $manifest).Length -gt 16KB -or (Get-Item -LiteralPath $signature).Length -gt 1KB) {
        throw 'Release metadata exceeds the size limit.'
    }
    $bytes = [IO.File]::ReadAllBytes($manifest)
    $rsa = [Security.Cryptography.RSACryptoServiceProvider]::new()
    try {
        $rsa.FromXmlString([IO.File]::ReadAllText((Join-Path $Runtime 'release-public.xml')))
        $algorithm = [Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256')
        if (!$rsa.VerifyData($bytes, $algorithm, [IO.File]::ReadAllBytes($signature))) {
            throw 'Release signature verification failed.'
        }
    } finally { $rsa.Dispose() }
    $info = [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
    $null = Convert-Version $info.version
    if ($info.format -ne 1 -or $info.epoch -ne 1 -or $info.product -cne 'sabaq-school-windows-x64' -or
        $info.sha256 -cnotmatch '^[a-f0-9]{64}$' -or $info.bytes -le 0 -or $info.bytes -gt 1GB) {
        throw 'Unsupported release manifest or incompatible data format.'
    }
    return $info
}

function New-UpdateBackup([string]$Version) {
    $backup = Join-Path $DataRoot "backups\$([DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ'))-$Version-$([guid]::NewGuid())"
    New-Item -ItemType Directory -Path $backup | Out-Null
    $config = Join-Path $backup 'dump-config.yml'
    $archive = Join-Path $backup 'mongo.archive.gz'
    try {
        Write-Atomic $config ("uri: " + ((Get-LocalMongoUri) | ConvertTo-Json -Compress))
        $dump = Invoke-Native (Join-Path $Runtime 'mongodump.exe') @("--config=$config", "--archive=$archive", '--gzip')
        if ($dump -or !(Test-Path -LiteralPath $archive) -or (Get-Item -LiteralPath $archive).Length -eq 0) {
            throw 'Database backup failed.'
        }
        if ((Invoke-Native (Join-Path $Runtime 'mongorestore.exe') @("--config=$config", "--archive=$archive", '--gzip', '--dryRun'))) {
            throw 'Database backup verification failed.'
        }
    } finally {
        if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config -Force }
    }
    Copy-Item -LiteralPath $Settings, $Files -Destination $backup -Recurse
    foreach ($name in 'sync.sqlite', 'sync.sqlite-journal') {
        $sync = Join-Path $State $name
        if (Test-Path -LiteralPath $sync) { Copy-Item -LiteralPath $sync -Destination $backup }
    }
    Write-Atomic (Join-Path $backup 'complete.txt') "Release $Version`nMongo archive SHA256: $((Get-FileHash -LiteralPath $archive).Hash)"
    if (Test-Path -LiteralPath (Join-Path $State 'backup-pc.conf') -PathType Leaf) {
        Write-Atomic (Join-Path $backup '.pc-pending') ''
    }
    return $backup
}

function Restore-UpdateBackup([string]$Backup) {
    $archive = Join-Path $Backup 'mongo.archive.gz'
    if (!(Test-Path -LiteralPath (Join-Path $Backup 'complete.txt') -PathType Leaf) -or
        !(Test-Path -LiteralPath $archive -PathType Leaf) -or (Get-Item -LiteralPath $archive).Length -eq 0) {
        throw "Rollback database backup is incomplete: $Backup"
    }
    $config = Join-Path $Backup 'restore-config.yml'
    try {
        Write-Atomic $config ("uri: " + ((Get-LocalMongoUri) | ConvertTo-Json -Compress))
        $restore = Invoke-Native (Join-Path $Runtime 'mongorestore.exe') @("--config=$config", "--archive=$archive", '--gzip', '--drop')
        if ($restore) { throw "Database rollback restore failed with exit code $restore." }
    } finally {
        if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config -Force }
    }
    Write-ServerLog "Restored verified database backup: $Backup"
}

function Repair-InterruptedUpdate {
    if (!(Test-Path -LiteralPath $Journal)) { return }
    $record = Get-Content -LiteralPath $Journal -Raw | ConvertFrom-Json
    $null = Convert-Version $record.previous
    $null = Convert-Version $record.candidate
    Stop-App
    # Migrations run before activation; undo any partial/applied migration from the verified snapshot.
    if ($record.phase -in 'migrating', 'activating') {
        if (!$record.PSObject.Properties['backup'] -or !$record.backup) { throw 'Rollback requires the pre-update database backup.' }
        Restore-UpdateBackup ([string]$record.backup)
    }
    Write-Atomic $Active $record.previous
    Start-Service -Name $AppService
    Wait-App $record.previous
    if ($record.phase -in 'migrating', 'activating') {
        Write-Atomic (Join-Path $State 'rejected.txt') $record.candidate
        Write-ServerLog "Candidate $($record.candidate) quarantined."
    }
    Remove-Item -LiteralPath $Journal -Force
    if ($record.phase -in 'backup', 'migrating', 'activating') { Write-UpdateProgress 'failed' $record.candidate }
    Write-ServerLog "Rolled back to $($record.previous)."
}

function Install-Package([string]$Folder, [switch]$Initial, [string]$ExpectedVersion) {
    $info = Get-VerifiedManifest $Folder
    if ($ExpectedVersion -and $info.version -cne $ExpectedVersion) { throw 'GitHub tag does not match the signed version.' }
    $current = Read-Active
    if ($Initial -and $current) { throw 'Server already installed. Use the update utility.' }
    if (!$Initial -and !$current) { throw 'Install the server before applying updates.' }
    if ($current -and (Convert-Version $info.version) -le (Convert-Version $current)) {
        throw 'Update version must be newer than the active version.'
    }
    Write-UpdateProgress 'verifying' $info.version
    $source = Join-Path $Folder 'school-update.zip'
    $work = Join-Path $Releases "staging-$([guid]::NewGuid())"
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        $copy = Join-Path $work 'package.zip'
        # Read the protected copy again to close the race with a removable disk or shared folder.
        $inputStream = [IO.File]::Open($source, 'Open', 'Read', 'Read')
        try {
            if ($inputStream.Length -ne $info.bytes) { throw 'Release ZIP size verification failed.' }
            $outputStream = [IO.File]::Create($copy)
            try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
        } finally { $inputStream.Dispose() }
        if ((Get-FileHash -LiteralPath $copy).Hash -ine $info.sha256) { throw 'Release ZIP hash verification failed.' }
        Write-UpdateProgress 'preparing' $info.version
        $content = Join-Path $work 'app'
        Expand-VerifiedPackage $copy $content
        if (!(Test-Path -LiteralPath (Join-Path $content 'server.js') -PathType Leaf) -or
            !(Test-Path -LiteralPath (Join-Path $content 'scripts\windows\sync.mjs') -PathType Leaf)) {
            throw 'Release does not contain the application and sync worker.'
        }
        $destination = Join-Path $Releases $info.version
        if (Test-Path -LiteralPath $destination) {
            # Preserve the failed artifact, so a manually retried version starts from a clean signed tree.
            Move-Item -LiteralPath $destination -Destination (Join-Path $Releases "retired-$($info.version)-$([guid]::NewGuid())")
        }
        Move-Item -LiteralPath $content -Destination $destination
        if ($Initial) {
            try {
                $envFile = Join-Path $Settings 'app.env'
                $env:MONGODB_URI = Get-LocalMongoUri
                $bootstrap = Invoke-Native $Node @("--env-file=$envFile", (Join-Path $Runtime 'bootstrap-mongo.mjs'), $destination, (Join-Path $DataRoot 'mongo-credentials.json'))
                if ($bootstrap) { throw 'Could not initialize the local MongoDB replica set.' }
                Invoke-ReleaseMigrations $destination $info.version
                Install-ManagedRuntime $destination
                Write-Atomic $Active $info.version
                Start-Service -Name $AppService
                Wait-App $info.version
                Wait-ReleaseHealth $info.version
                Write-Atomic (Join-Path $State 'managed-runtime-version.txt') $info.version
                Write-ServerLog "Installed release $($info.version)."
            } catch {
                Stop-App
                if (Test-Path -LiteralPath $Active) { Remove-Item -LiteralPath $Active -Force }
                throw
            }
            return
        }
        $record = @{ previous = $current; candidate = $info.version; phase = 'backup' }
        Write-Atomic $Journal ($record | ConvertTo-Json -Compress)
        try {
            Write-UpdateProgress 'backing-up' $info.version
            Stop-App
            $backup = New-UpdateBackup $current
            Write-ServerLog "Backup completed: $backup"
            $record.phase = 'migrating'
            $record.backup = $backup
            Write-Atomic $Journal ($record | ConvertTo-Json -Compress)
            Invoke-ReleaseMigrations $destination $info.version
            Install-ManagedRuntime $destination
            $record.phase = 'activating'
            Write-Atomic $Journal ($record | ConvertTo-Json -Compress)
            Write-UpdateProgress 'restarting' $info.version
            Write-Atomic $Active $info.version
            Start-Service -Name $AppService
            Wait-App $info.version
            Wait-ReleaseHealth $info.version
            Remove-Item -LiteralPath $Journal -Force
            Write-UpdateProgress 'installed' $info.version
            Write-ServerLog "Installed release $($info.version)."
        } catch {
            $failure = $_
            Repair-InterruptedUpdate
            throw $failure
        }
    } catch {
        Write-UpdateProgress 'failed' $info.version $_.Exception.Message
        throw
    } finally {
        try {
            Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction Stop
        } catch {
            & $Node -e "require('node:fs').rmSync(process.argv[1],{recursive:true,force:true})" $work
            if ($LASTEXITCODE) { throw }
        }
    }
}

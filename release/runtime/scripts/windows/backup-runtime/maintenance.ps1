. "$PSScriptRoot\update.ps1"
. "$PSScriptRoot\backup.ps1"
. "$PSScriptRoot\drive-mirror.ps1"
. "$PSScriptRoot\pc-backup.ps1"
. "$PSScriptRoot\rollback.ps1"

function Get-UpdateIntervalMinutes {
    $path = Join-Path $Files 'update-interval.txt'
    try {
        $file = Get-Item -LiteralPath $path -ErrorAction Stop
        if ($file.PSIsContainer -or $file.Length -gt 8 -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return 5 }
        $value = [IO.File]::ReadAllText($path).Trim()
        if ($value -in '5', '15', '30', '60', '120') { return [int]$value }
    } catch { }
    return 5
}

function Write-UpdateCheckStatus([string]$Result, [DateTime]$Time) {
    $nextTaskAt = $null
    try {
        $next = (Get-ScheduledTaskInfo -TaskName 'Sabaq School Maintenance' -ErrorAction Stop).NextRunTime
        if ($next -gt $Time.ToLocalTime()) { $nextTaskAt = $next.ToUniversalTime().ToString('o') }
    } catch { }
    Write-Atomic (Join-Path $PointerDirectory 'update-check.json') (@{
        result = $Result
        checkedAt = $Time.ToUniversalTime().ToString('o')
        nextTaskAt = $nextTaskAt
    } | ConvertTo-Json -Compress)
}

function Test-AutoUpdatePaused {
    $path = Join-Path $Files 'auto-update-pause.txt'
    try {
        $file = Get-Item -LiteralPath $path -ErrorAction Stop
        return (!$file.PSIsContainer -and $file.Length -le 64 -and !($file.Attributes -band [IO.FileAttributes]::ReparsePoint))
    } catch { return $false }
}

function Get-PendingUpdate {
    $path = Join-Path $Files 'pending-update.json'
    try {
        $file = Get-Item -LiteralPath $path -ErrorAction Stop
        if ($file.PSIsContainer -or $file.Length -gt 4096 -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return $null }
        $value = [IO.File]::ReadAllText($path) | ConvertFrom-Json
        $null = Convert-Version ([string]$value.version)
        $installAt = [long]$value.installAt
        $detectedAt = [long]$value.detectedAt
        $totalBytes = [long]$value.totalBytes
        if ($installAt -le 0 -or $totalBytes -le 0 -or $totalBytes -gt 1GB) { return $null }
        return [pscustomobject]@{
            version = [string]$value.version
            installAt = $installAt
            detectedAt = $detectedAt
            totalBytes = $totalBytes
        }
    } catch { return $null }
}

function Clear-PendingUpdate {
    Remove-Item -LiteralPath (Join-Path $Files 'pending-update.json') -Force -ErrorAction SilentlyContinue
}

function Sync-ManagedRuntime {
    $activeVersion = Read-Active
    if (!$activeVersion) { return }
    $stamp = Join-Path $State 'managed-runtime-version.txt'
    try {
        if ((Get-Content -LiteralPath $stamp -Raw).Trim() -ceq $activeVersion) { return }
    } catch { }
    try {
        Install-ManagedRuntime (Join-Path $Releases $activeVersion)
        Write-Atomic $stamp $activeVersion
        Write-ServerLog "Managed Windows runtime matches active release $activeVersion."
    } catch {
        Write-ServerLog "Managed Windows runtime sync deferred: $($_.Exception.Message)"
    }
}

function Invoke-GitHubRelease([switch]$Force) {
    $activeVersion = Read-Active
    # Prefer the signed helper that ships inside the active release so a release can
    # improve its own downloads; older releases fall back to the installed runtime copy.
    $github = Join-Path $Releases "$activeVersion\scripts\windows\github-release.mjs"
    if (!(Test-Path -LiteralPath $github)) { $github = Join-Path $Runtime 'github-release.mjs' }
    $previousErrorAction = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $latestOutput = @(& $Node $github latest 2>&1)
        $exitCode = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previousErrorAction }
    if ($exitCode) {
        $detail = (($latestOutput | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ }) -join ' ')
        $detail = ($detail -replace '[\r\n\t]+', ' ').Trim()
        if (!$detail) { $detail = "Node exited with code $exitCode and returned no error detail." }
        $detail = $detail.Substring(0, [Math]::Min(240, $detail.Length))
        Write-ServerLog "GitHub release lookup failed (exit code $exitCode): $detail"
        throw "GitHub release check failed (exit code $exitCode): $detail"
    }
    $latest = ($latestOutput | ForEach-Object { [string]$_ }) -join ''
    $latest = $latest.Trim()
    if (!$latest) { Clear-PendingUpdate; Write-UpdateProgress 'idle'; return }
    $version = Convert-Version $latest
    $hold = Join-Path $State 'rollback-hold.txt'
    if ((Test-Path -LiteralPath $hold) -and $version -le (Convert-Version ([IO.File]::ReadAllText($hold).Trim()))) {
        Clear-PendingUpdate
        Write-UpdateProgress 'held' $latest
        return
    }
    if ($version -le (Convert-Version $activeVersion)) { Clear-PendingUpdate; Write-UpdateProgress 'idle'; return }
    $rejected = Join-Path $State 'rejected.txt'
    $retryRejected = (Test-Path -LiteralPath $rejected) -and [IO.File]::ReadAllText($rejected).Trim() -ceq $latest
    if ($retryRejected -and !$Force) {
        Clear-PendingUpdate
        $progress = try { Get-Content -LiteralPath (Join-Path $PointerDirectory 'update-progress.json') -Raw -ErrorAction Stop | ConvertFrom-Json } catch { $null }
        $reason = if ($progress -and $progress.PSObject.Properties['version'] -and
            $progress.version -ceq $latest -and $progress.PSObject.Properties['message'] -and $progress.message) {
            [string]$progress.message
        } else {
            'This release failed activation and was rolled back. Use Install update to retry it, or wait for a newer release.'
        }
        Write-UpdateProgress 'failed' $latest $reason
        return
    }

    $paused = Test-AutoUpdatePaused
    $pending = Get-PendingUpdate
    $staged = Join-Path $State "pending-update-$latest"
    $ready = $pending -and $pending.version -ceq $latest -and
        (Test-Path -LiteralPath (Join-Path $staged 'school-update.zip') -PathType Leaf)

    if (!$Force -and $paused) {
        # Keep an already verified package so Resume installs without downloading again.
        Write-UpdateProgress $(if ($ready) { 'waiting' } else { 'paused' }) $latest
        return
    }

    if (!$ready) {
        Clear-PendingUpdate
        Get-ChildItem -LiteralPath $State -Directory -Filter 'pending-update-*' -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -cne "pending-update-$latest" } |
            Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $staged -Recurse -Force -ErrorAction SilentlyContinue
        $null = New-Item -ItemType Directory -Path $staged
        $progressFile = Join-Path $Files 'download-progress.json'
        Remove-Item -LiteralPath $progressFile -Force -ErrorAction SilentlyContinue
        Write-UpdateProgress 'downloading' $latest
        try {
            & $Node $github metadata $staged $latest
            if ($LASTEXITCODE) { throw 'GitHub release metadata download failed.' }
            $info = Get-VerifiedManifest $staged
            if ($info.version -cne $latest) { throw 'GitHub tag differs from signed manifest.' }
            & $Node $github package $staged $latest "$($info.bytes)" $progressFile
            if ($LASTEXITCODE) { throw 'GitHub release package download failed.' }
        } catch {
            Remove-Item -LiteralPath $staged -Recurse -Force -ErrorAction SilentlyContinue
            Clear-PendingUpdate
            throw
        }
        if (!$Force) {
            # The admin gets autoInstallMinutes to install by hand; the task installs it afterwards.
            $detected = [DateTimeOffset]::UtcNow
            Write-Atomic (Join-Path $Files 'pending-update.json') (@{
                version = $latest
                detectedAt = $detected.ToUnixTimeMilliseconds()
                installAt = $detected.AddMinutes(10).ToUnixTimeMilliseconds()
                totalBytes = [long]$info.bytes
            } | ConvertTo-Json -Compress)
            Write-UpdateProgress 'waiting' $latest
            Write-ServerLog "Release $latest downloaded and verified; automatic install scheduled."
            return
        }
        $pending = Get-PendingUpdate
    }

    if (!$Force -and $pending -and $pending.version -ceq $latest -and
        $pending.installAt -gt [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()) {
        Write-UpdateProgress 'waiting' $latest
        return
    }

    try {
        Install-Package $staged -ExpectedVersion $latest
        if ($retryRejected) { Remove-Item -LiteralPath $rejected -Force -ErrorAction SilentlyContinue }
    } finally {
        Clear-PendingUpdate
        Remove-Item -LiteralPath (Join-Path $Files 'download-progress.json') -Force -ErrorAction SilentlyContinue
        # A failed install must download a fresh package next time.
        Remove-Item -LiteralPath $staged -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-GitHubUpdate {
    $interval = Get-UpdateIntervalMinutes
    $statusFile = Join-Path $PointerDirectory 'update-check.json'
    $checkStamp = Join-Path $State 'last-release-check.txt'
    $now = [DateTime]::UtcNow
    # "Update now" from Settings drops update-request.txt; consume it and skip the interval wait once.
    $forced = $false
    $requestFile = Join-Path $Files 'update-request.txt'
    try {
        $request = Get-Item -LiteralPath $requestFile -ErrorAction Stop
        if (!$request.PSIsContainer -and $request.Length -le 64 -and !($request.Attributes -band [IO.FileAttributes]::ReparsePoint)) { $forced = $true }
        Remove-Item -LiteralPath $requestFile -Force -ErrorAction SilentlyContinue
    } catch { }
    if (Test-Path -LiteralPath (Join-Path $Settings 'auto-update.disabled')) {
        Write-UpdateCheckStatus 'paused' $now
        Write-UpdateProgress 'paused'
        return
    }
    # The discovery interval must not delay a previously downloaded update.
    $pending = Get-PendingUpdate
    $installDue = $pending -and $pending.installAt -le ([DateTimeOffset]$now).ToUnixTimeMilliseconds() -and !(Test-AutoUpdatePaused)
    if (!$forced -and !$installDue -and $interval -gt 5 -and (Test-Path -LiteralPath $checkStamp)) {
        $lastCheck = (Get-Item -LiteralPath $checkStamp).LastWriteTimeUtc
        if ($lastCheck -gt $now.AddMinutes(-$interval)) {
            $previous = try { Get-Content -LiteralPath $statusFile -Raw -ErrorAction Stop | ConvertFrom-Json } catch { $null }
            if ($previous -and $previous.PSObject.Properties['result'] -and $previous.result -eq 'retry') { return }
            if (!$previous -or !$previous.PSObject.Properties['result'] -or $previous.result -ne 'checked' -or
                !$previous.PSObject.Properties['nextTaskAt']) {
                Write-UpdateCheckStatus 'checked' $lastCheck
            }
            return
        }
    }
    try {
        Invoke-GitHubRelease -Force:$forced
    } catch {
        $reason = $_.Exception.Message
        Write-UpdateCheckStatus 'retry' ([DateTime]::UtcNow)
        $reported = try { Get-Content -LiteralPath (Join-Path $PointerDirectory 'update-progress.json') -Raw -ErrorAction Stop | ConvertFrom-Json } catch { $null }
        if (!$reported -or $reported.phase -ne 'failed') { Write-UpdateProgress 'retry' '' $reason }
        throw
    }
    $complete = [DateTime]::UtcNow
    Write-Atomic $checkStamp ($complete.ToString('o'))
    Write-UpdateCheckStatus 'checked' $complete
}

if ($MyInvocation.InvocationName -eq '.') { return }

Use-ServerLock {
    if (!(Read-Active)) { return }
    try { Repair-InterruptedUpdate } catch { Write-ServerLog "Recovery pending: $($_.Exception.Message)"; return }
    if (Test-Path -LiteralPath $Journal) { return }
    Sync-ManagedRuntime
    try { if (Invoke-ManualRollback) { return } } catch { Write-ServerLog "Manual rollback deferred: $($_.Exception.Message)"; return }
    try { Invoke-GitHubUpdate } catch { Write-ServerLog "Update deferred: $($_.Exception.Message)" }
    if (Test-Path -LiteralPath $Journal) { return }
    try { Invoke-BackupMaintenance } catch { Write-ServerLog "Backup maintenance deferred: $($_.Exception.Message)" }
    $syncConfig = Join-Path $Settings 'sync.json'
    if (!(Test-Path -LiteralPath $syncConfig)) { return }
    $version = Read-Active
    $worker = Join-Path $Releases "$version\scripts\windows\sync.mjs"
    $stdout = Join-Path $State 'sync-stdout.tmp'
    $stderr = Join-Path $State 'sync-stderr.tmp'
    $syncState = Join-Path $State 'sync.sqlite'
    $env:MONGODB_URI = Get-LocalMongoUri
    # Keep the network worker and updater bounded independently. A terminated worker is retried next run.
    $arguments = "--no-warnings --env-file=`"$(Join-Path $Settings 'app.env')`" `"$worker`" `"$syncConfig`" `"$syncState`""
    $process = Start-Process -FilePath $Node -ArgumentList $arguments -NoNewWindow -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    try {
        if (!$process.WaitForExit(180000)) {
            $process.Kill()
            $process.WaitForExit()
            Write-ServerLog 'Sync exceeded its time budget and will retry.'
        }
        foreach ($file in $stdout, $stderr) {
            Get-Content -LiteralPath $file | ForEach-Object { Write-ServerLog $_ }
        }
    } finally { $process.Dispose() }
}

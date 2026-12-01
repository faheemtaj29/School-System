. "$PSScriptRoot\update.ps1"
. "$PSScriptRoot\backup.ps1"
. "$PSScriptRoot\drive-mirror.ps1"
. "$PSScriptRoot\pc-backup.ps1"
. "$PSScriptRoot\rollback.ps1"

function Get-UpdateIntervalMinutes {
    $path = Join-Path $Files 'update-interval.txt'
    try {
        $file = Get-Item -LiteralPath $path -ErrorAction Stop
        if ($file.PSIsContainer -or $file.Length -gt 8 -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return 60 }
        $value = [IO.File]::ReadAllText($path).Trim()
        if ($value -in '15', '30', '60', '120') { return [int]$value }
    } catch { }
    return 60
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

function Invoke-GitHubRelease {
    $github = Join-Path $Runtime 'github-release.mjs'
    $latest = & $Node $github latest
    if ($LASTEXITCODE) { throw 'GitHub release check failed; will retry.' }
    if (!$latest) { Write-UpdateProgress 'idle'; return }
    $version = Convert-Version $latest
    $hold = Join-Path $State 'rollback-hold.txt'
    if ((Test-Path -LiteralPath $hold) -and $version -le (Convert-Version ([IO.File]::ReadAllText($hold).Trim()))) {
        Write-UpdateProgress 'held' $latest
        return
    }
    $rejected = Join-Path $State 'rejected.txt'
    if ($version -gt (Convert-Version (Read-Active)) -and
        (!(Test-Path -LiteralPath $rejected) -or [IO.File]::ReadAllText($rejected).Trim() -cne $latest)) {
        $scratch = Join-Path $State "download-$([guid]::NewGuid())"
        $null = New-Item -ItemType Directory -Path $scratch
        try {
            Write-UpdateProgress 'downloading' $latest
            & $Node $github metadata $scratch $latest
            if ($LASTEXITCODE) { throw 'GitHub release metadata download failed.' }
            $info = Get-VerifiedManifest $scratch
            if ($info.version -cne $latest) { throw 'GitHub tag differs from signed manifest.' }
            & $Node $github package $scratch $latest "$($info.bytes)"
            if ($LASTEXITCODE) { throw 'GitHub release package download failed.' }
            Install-Package $scratch -ExpectedVersion $latest
        } finally {
            Remove-Item -LiteralPath $scratch -Recurse -Force
        }
    } else {
        Write-UpdateProgress 'idle'
    }
}

function Invoke-GitHubUpdate {
    $interval = Get-UpdateIntervalMinutes
    $statusFile = Join-Path $PointerDirectory 'update-check.json'
    $checkStamp = Join-Path $State 'last-release-check.txt'
    $now = [DateTime]::UtcNow
    if (Test-Path -LiteralPath (Join-Path $Settings 'auto-update.disabled')) {
        Write-UpdateCheckStatus 'paused' $now
        Write-UpdateProgress 'paused'
        return
    }
    if (Test-Path -LiteralPath $checkStamp) {
        $lastCheck = (Get-Item -LiteralPath $checkStamp).LastWriteTimeUtc
        if ($lastCheck -gt $now.AddMinutes(-$interval)) {
            $previous = try { Get-Content -LiteralPath $statusFile -Raw -ErrorAction Stop | ConvertFrom-Json } catch { $null }
            if (!$previous -or !$previous.PSObject.Properties['result'] -or $previous.result -ne 'checked' -or
                !$previous.PSObject.Properties['nextTaskAt']) {
                Write-UpdateCheckStatus 'checked' $lastCheck
            }
            return
        }
    }
    try {
        Write-UpdateProgress 'checking'
        Invoke-GitHubRelease
    } catch {
        Write-UpdateCheckStatus 'retry' ([DateTime]::UtcNow)
        $reported = try { Get-Content -LiteralPath (Join-Path $PointerDirectory 'update-progress.json') -Raw -ErrorAction Stop | ConvertFrom-Json } catch { $null }
        if (!$reported -or $reported.phase -ne 'failed') { Write-UpdateProgress 'retry' }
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

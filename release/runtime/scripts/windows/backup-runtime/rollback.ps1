function Get-PreviousRelease([string]$Current) {
    $log = Join-Path $State 'maintenance.log'
    if (!(Test-Path -LiteralPath $log)) { return }
    $hold = Join-Path $State 'rollback-hold.txt'
    $excluded = if (Test-Path -LiteralPath $hold) { [IO.File]::ReadAllText($hold).Trim() }
    $currentVersion = Convert-Version $Current
    $history = @{}
    Get-Content -LiteralPath $log | ForEach-Object {
        if ($_ -cmatch '^\S+ Installed release ((?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5}))\.$') {
            $history[$Matches[1]] = $true
        } elseif ($_ -match '\bcandidate ((?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})) quarantined\.$') {
            $history[$Matches[1]] = $false
        }
    }
    $candidates = $history.Keys | Where-Object {
        $history[$_] -and $_ -cne $excluded -and (Convert-Version $_) -lt $currentVersion
    } | Sort-Object { Convert-Version $_ } -Descending
    foreach ($tag in $candidates) {
        $directory = Join-Path $Releases $tag
        $item = Get-Item -LiteralPath $directory -ErrorAction SilentlyContinue
        if ($item -and $item.PSIsContainer -and !($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -and
            (Test-Path -LiteralPath (Join-Path $directory 'server.js') -PathType Leaf)) {
            return $tag
        }
    }
}

function Publish-RollbackStatus($Status) {
    Write-Atomic (Join-Path $PointerDirectory 'rollback-status.json') ($Status | ConvertTo-Json -Compress)
}

function Get-RollbackStatus {
    $status = [ordered]@{
        current = Read-Active; previous = $null; held = $null; request = $null
        result = 'idle'; attempted = $null
    }
    if (!$status.current) { return ,$status }
    $status.previous = Get-PreviousRelease $status.current
    $hold = Join-Path $State 'rollback-hold.txt'
    if (Test-Path -LiteralPath $hold) { $status.held = [IO.File]::ReadAllText($hold).Trim() }
    try {
        $old = Get-Content -LiteralPath (Join-Path $PointerDirectory 'rollback-status.json') -Raw -ErrorAction Stop | ConvertFrom-Json
        foreach ($key in 'request', 'result', 'attempted') {
            if ($old.PSObject.Properties[$key]) { $status[$key] = $old.$key }
        }
        if ($status.result -eq 'running' -and !(Test-Path -LiteralPath $Journal)) {
            $status.result = if ($status.current -ceq $status.attempted) { 'done' } else { 'failed' }
        }
    } catch { }
    return ,$status
}

function Invoke-ManualRollback {
    $status = Get-RollbackStatus
    $path = Join-Path $Files 'rollback-request.json'
    $request = $null
    try {
        $item = Get-Item -LiteralPath $path -ErrorAction Stop
        if (!$item.PSIsContainer -and $item.Length -le 512 -and !($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            $request = [IO.File]::ReadAllText($path) | ConvertFrom-Json -ErrorAction Stop
        }
    } catch { }
    if (!$request -or !$request.PSObject.Properties['id'] -or $request.id -isnot [string] -or
        $request.id -cnotmatch '^[a-f0-9]{32}$' -or $request.id -ceq $status.request) {
        Publish-RollbackStatus $status
        return $false
    }
    $status.request = $request.id
    if (!$status.current -or !$status.previous -or !$request.PSObject.Properties['current'] -or
        !$request.PSObject.Properties['target'] -or $request.current -isnot [string] -or $request.target -isnot [string] -or
        $request.current -cne $status.current -or $request.target -cne $status.previous) {
        $status.result = 'failed'
        $status.attempted = $null
        Publish-RollbackStatus $status
        return $false
    }
    $from = $status.current
    $to = $status.previous
    $status.result = 'running'
    $status.attempted = $to
    Publish-RollbackStatus $status
    $record = @{ previous = $from; candidate = $to; phase = 'manual' }
    Write-Atomic $Journal ($record | ConvertTo-Json -Compress)
    try {
        Stop-App
        $backup = New-UpdateBackup $from
        if (!(Test-Path -LiteralPath (Join-Path $backup 'complete.txt'))) { throw 'Rollback backup is incomplete.' }
        Write-Atomic $Active $to
        Start-Service -Name $AppService
        Wait-App $to
        Write-Atomic (Join-Path $State 'rollback-hold.txt') $from
        Remove-Item -LiteralPath $Journal -Force
    } catch {
        $reason = $_.Exception.Message
        Repair-InterruptedUpdate
        $status.result = 'failed'
        Write-ServerLog "Manual rollback from $from to $to failed: $reason"
        Publish-RollbackStatus $status
        return $true
    }
    $status.result = 'done'
    $status.current = $to
    $status.previous = Get-PreviousRelease $to
    $status.held = $from
    Publish-RollbackStatus $status
    Write-ServerLog "Manual rollback from $from to $to completed. Backup: $backup"
    return $true
}

param([ValidateSet('Run','Apply','Check','Select','Install','Sync','VerifyBackup','RestoreBackup')][string]$Mode = 'Run', [string]$Package)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$data = Join-Path $env:ProgramData 'SeekSchoolServer'
$shared = Join-Path $data 'shared'
$pointer = Join-Path $data 'active.txt'
$pending = Join-Path $data 'previous.pending'
$node = Join-Path $root 'node.exe'
$settings = Join-Path $shared 'server.env'
$task = 'SeekSchoolServer'
$port = 3002

if ($Mode -eq 'Select') {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $admin = [Security.Principal.WindowsPrincipal]::new($identity)
    if (!$admin.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Mode Select"
        exit
    }
}

function Set-Active([string]$version) {
    $next = Join-Path $data 'active.new'
    [IO.File]::WriteAllText($next, $version)
    if (Test-Path $pointer) { [IO.File]::Replace($next, $pointer, $null) }
    else { [IO.File]::Move($next, $pointer) }
}
function Read-Version([string]$file) {
    $version = [IO.File]::ReadAllText($file)
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid server version.' }
    return $version
}
function Stop-School {
    Stop-ScheduledTask -TaskName $task
    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-ScheduledTask -TaskName $task).State -eq 'Running') {
        if ((Get-Date) -gt $deadline) { throw 'Server task did not stop.' }
        Start-Sleep -Milliseconds 300
    }
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw 'The application port is still in use. Backup was skipped.'
    }
}
function Wait-Healthy {
    for ($i = 0; $i -lt 30; $i++) {
        try {
            $reply = Invoke-WebRequest -Uri "http://127.0.0.1:$port/login" -UseBasicParsing -TimeoutSec 2
            if ($reply.StatusCode -eq 200 -and (Get-ScheduledTask -TaskName $task).State -eq 'Running') { return }
        } catch { }
        Start-Sleep -Seconds 1
    }
    throw 'Server failed the login route check.'
}
function Apply-Package([string]$zip) {
    $staging = Join-Path $data ('stage-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $staging | Out-Null
    $copy = Join-Path $staging 'update.zip'
    Copy-Item -LiteralPath $zip -Destination $copy
    Copy-Item -LiteralPath "$zip.sig" -Destination "$copy.sig"
    & $node (Join-Path $root 'package.cjs') verify $copy (Join-Path $root 'release-public.pem')
    if ($LASTEXITCODE -ne 0) { throw 'Package signature rejected.' }
    $payload = Join-Path $staging 'payload'
    Expand-Archive -LiteralPath $copy -DestinationPath $payload
    Remove-Item -LiteralPath $copy, "$copy.sig"
    $version = Read-Version (Join-Path $payload 'version.txt')
    $old = if (Test-Path $pointer) { Read-Version $pointer } else { $null }
    if ($old -and [version]$version -le [version]$old) { return }
    if (!(Test-Path (Join-Path $payload 'server.js')) -or
        !(Test-Path (Join-Path $payload '.next-windows-release/BUILD_ID'))) { throw 'Incomplete production build.' }
    foreach ($entry in @(@{Path='public/uploads'; Target='uploads'}, @{Path='storage'; Target='storage'})) {
        $link = Join-Path $payload $entry.Path
        if (Test-Path $link) { throw 'Package unexpectedly contains a persistent data directory.' }
        New-Item -ItemType Directory -Force -Path (Split-Path $link) | Out-Null
        New-Item -ItemType Junction -Path $link -Target (Join-Path $shared $entry.Target) | Out-Null
    }
    $destination = Join-Path $data "versions/$version"
    if (Test-Path $destination) { throw 'This version directory already exists. Review the previous attempt before retrying.' }
    Move-Item -LiteralPath $payload -Destination $destination
    $env:NODE_PATH = Join-Path $destination 'node_modules'
    & $node "--env-file=$settings" (Join-Path $root 'snapshot.cjs') --ping
    if ($LASTEXITCODE -ne 0) { throw 'Local MongoDB did not respond.' }
    if ($old) {
        try {
            Stop-School
            $backup = Join-Path $data ('backups/' + [guid]::NewGuid().ToString('N'))
            New-Item -ItemType Directory -Path $backup -Force | Out-Null
            Copy-Item -LiteralPath $shared -Destination (Join-Path $backup 'shared') -Recurse
            $env:NODE_PATH = Join-Path $data "versions/$old/node_modules"
            & $node "--env-file=$settings" (Join-Path $root 'snapshot.cjs') $backup
            if ($LASTEXITCODE -ne 0) { throw 'Database backup failed.' }
            [IO.File]::WriteAllText($pending, $old)
            Set-Active $version
            Start-ScheduledTask -TaskName $task
            Wait-Healthy
            Remove-Item -LiteralPath $pending
        } catch {
            if (Test-Path $pending) {
                Set-Active $old
                Stop-School
                Remove-Item -LiteralPath $pending
            }
            if ((Get-ScheduledTask -TaskName $task).State -ne 'Running') { Start-ScheduledTask -TaskName $task }
            throw
        }
    } else {
        Set-Active $version
        Start-ScheduledTask -TaskName $task
        Wait-Healthy
    }
}

if ($Mode -eq 'Run') {
    if (Test-Path $pending) {
        $recovery = [Threading.Mutex]::new($false, 'Global\SeekSchoolServerUpdate')
        try {
            try { $canRecover = $recovery.WaitOne(0) } catch [Threading.AbandonedMutexException] { $canRecover = $true }
            if ($canRecover -and (Test-Path $pending)) {
                Set-Active (Read-Version $pending)
                Remove-Item -LiteralPath $pending
            }
        } finally {
            if ($canRecover) { $recovery.ReleaseMutex() }
            $recovery.Dispose()
        }
    }
    $version = Read-Version $pointer
    Set-Location (Join-Path $data "versions/$version")
    $env:HOSTNAME = '0.0.0.0'
    $env:PORT = "$port"
    & $node "--env-file=$settings" server.js 2>> (Join-Path $data 'server-errors.log')
    exit $LASTEXITCODE
}

$mutex = [Threading.Mutex]::new($false, 'Global\SeekSchoolServerUpdate')
try {
    try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'Another school server operation is in progress.' }
    if (Test-Path $pending) {
        # The previous updater exited before committing the version switch.
        # Restore the old pointer before stopping the candidate so the startup
        # task also selects the old build if this recovery is interrupted.
        Set-Active (Read-Version $pending)
        Stop-School
        Start-ScheduledTask -TaskName $task
        Wait-Healthy
        Remove-Item -LiteralPath $pending
    }
    if ($Mode -eq 'Install') {
        if (Test-Path $pointer) { throw 'Use the update command for an existing installation.' }
        New-Item -ItemType Directory -Path $data -Force | Out-Null
        & icacls.exe $data /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not protect server data.' }
        if (!(Get-Service -Name MongoDB -ErrorAction SilentlyContinue)) { throw 'Install MongoDB Community as the MongoDB Windows service first.' }
        Set-Service MongoDB -StartupType Automatic
        Start-Service MongoDB
        New-Item -ItemType Directory -Path $shared, (Join-Path $shared 'uploads'), (Join-Path $shared 'storage') -Force | Out-Null
        if (!(Test-Path $settings)) {
            $bytes = New-Object byte[] 48
            $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
            $secret = [Convert]::ToBase64String($bytes)
            [IO.File]::WriteAllLines($settings, @('MONGODB_URI=mongodb://127.0.0.1:27017/seek-school-server', "JWT_SECRET=$secret"))
        }
        $exe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $argument = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$PSCommandPath`""
        $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
        $options = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew -StartWhenAvailable
        Register-ScheduledTask -TaskName $task -Action (New-ScheduledTaskAction -Execute $exe -Argument "$argument -Mode Run") -Trigger (New-ScheduledTaskTrigger -AtStartup) -Principal $principal -Settings $options -Force | Out-Null
        if (!(Get-NetFirewallRule -Name 'SeekSchoolServer-LAN' -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -Name 'SeekSchoolServer-LAN' -DisplayName 'Seek School Server LAN' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -RemoteAddress LocalSubnet -Profile Private,Domain | Out-Null
        }
        Apply-Package $Package
        $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 1)
        Register-ScheduledTask -TaskName "$task-Update" -Action (New-ScheduledTaskAction -Execute $exe -Argument "$argument -Mode Check") -Trigger $trigger -Principal $principal -Settings $options -Force | Out-Null
        $syncTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 5)
        Register-ScheduledTask -TaskName "$task-Sync" -Action (New-ScheduledTaskAction -Execute $exe -Argument "$argument -Mode Sync") -Trigger $syncTrigger -Principal $principal -Settings $options -Force | Out-Null
    } elseif ($Mode -eq 'Select') {
        Add-Type -AssemblyName System.Windows.Forms
        $dialog = New-Object Windows.Forms.OpenFileDialog
        $dialog.Filter = 'Signed update (*.zip)|*.zip'
        if ($dialog.ShowDialog() -eq 'OK') { Apply-Package $dialog.FileName }
    } elseif ($Mode -eq 'Apply') { Apply-Package $Package }
    elseif ($Mode -in @('VerifyBackup', 'RestoreBackup')) {
        if (!$Package) { throw 'Supply the snapshot directory using -Package.' }
        $version = Read-Version $pointer
        $env:NODE_PATH = Join-Path $data "versions/$version/node_modules"
        $option = if ($Mode -eq 'VerifyBackup') { '--verify' } else { '--restore-new' }
        & $node "--env-file=$settings" (Join-Path $root 'restore.cjs') $Package $option
        if ($LASTEXITCODE -ne 0) { throw 'Snapshot operation failed.' }
    }
    elseif ($Mode -eq 'Sync') {
        $version = Read-Version $pointer
        $env:NODE_PATH = Join-Path $data "versions/$version/node_modules"
        & $node "--env-file=$settings" (Join-Path $root 'sync.cjs') *>> (Join-Path $data 'sync.log')
        if ($LASTEXITCODE -ne 0) { throw 'Sync failed.' }
    }
    else {
        $download = Join-Path $data ('download-' + [guid]::NewGuid().ToString('N'))
        & $node "--env-file=$settings" (Join-Path $root 'download.cjs') $download (Read-Version $pointer)
        if ($LASTEXITCODE -ne 0) { throw 'GitHub update check failed.' }
        $zip = Join-Path $download 'school-update.zip'
        if (Test-Path "$zip.sig") {
            try { Apply-Package $zip }
            finally { Remove-Item -LiteralPath $zip, "$zip.sig" }
        }
    }
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}

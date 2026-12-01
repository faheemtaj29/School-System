function Register-BackupPicker([string]$Kind, [string]$RegistryRoot = 'HKLM:\Software\Classes') {
    $launcher = Join-Path $Runtime 'Open-PCBackupFolder.ps1'
    if (!(Test-Path -LiteralPath $launcher -PathType Leaf)) { throw 'The signed backup picker launcher is missing.' }
    $isDrive = $Kind -eq 'Drive'
    $name = if ($isDrive) { 'sabaq-drive-backup' } else { 'sabaq-backup' }
    $scheme = Join-Path $RegistryRoot $name
    $commandKey = "$scheme\shell\open\command"
    $powershell = Join-Path $PSHOME 'powershell.exe'
    # No URI placeholder: callers cannot pass a command, folder or arguments.
    $command = "`"$powershell`" -NoProfile -STA -ExecutionPolicy Bypass -File `"$launcher`""
    if ($isDrive) { $command += ' -Mode Drive' }
    if (Test-Path -LiteralPath $scheme) {
        $existing = if (Test-Path -LiteralPath $commandKey) { (Get-Item -LiteralPath $commandKey).GetValue('') }
        if ($existing -cne $command) { throw "An existing $name handler differs; it was left unchanged." }
    } else {
        $null = New-Item -Path $scheme -Value "URL:$name"
        $null = New-ItemProperty -LiteralPath $scheme -Name 'URL Protocol' -PropertyType String -Value ''
        $null = New-Item -Path $commandKey -Force -Value $command
    }
    $marker = if ($isDrive) { 'drive-backup-picker-ready.txt' } else { 'pc-backup-picker-ready.txt' }
    Write-Atomic (Join-Path $PointerDirectory $marker) '1'
}

function Get-SecondaryBackupDirectory([string]$Folder) {
    if ($Folder -cnotmatch '^[A-Za-z]:\\' -or $Folder -match '[\r\n]') { throw 'Choose a Windows folder on a second local drive.' }
    $item = Get-Item -LiteralPath $Folder
    if (!$item.PSIsContainer) { throw 'Choose a folder or drive, not a file.' }
    if ($item.Root.FullName.TrimEnd('\') -ieq $env:SystemDrive) { throw 'Choose a drive other than the Windows system drive.' }
    $drive = [IO.DriveInfo]::new($item.Root.FullName)
    if ($drive.DriveType -notin [IO.DriveType]::Fixed, [IO.DriveType]::Removable -or $drive.DriveFormat -inotmatch '^(NTFS|exFAT)$') {
        throw 'Choose a local NTFS or exFAT drive.'
    }
    for ($entry = $item; $entry; $entry = $entry.Parent) {
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'A backup folder cannot be a link, junction, or mount point.' }
    }
    return $item.FullName
}

function Get-SecondaryBackupDestination([string]$Rclone) {
    $config = Join-Path $State 'backup-pc.conf'
    $record = $null
    try { $record = [IO.File]::ReadAllText((Join-Path $State 'backup-pc-target.json')) | ConvertFrom-Json -ErrorAction Stop } catch { }
    $target = if ($record -and $record.PSObject.Properties['path']) { $record.path }
    $configured = [bool]($target -and (Test-Path -LiteralPath $config -PathType Leaf))
    $available = $false
    if ($configured -and $record.PSObject.Properties['id'] -and [string]$record.id -cmatch '^[a-f0-9]{32}$' -and
        (Test-Path -LiteralPath $Rclone -PathType Leaf)) {
        try {
            $folder = Get-SecondaryBackupDirectory $target
            $marker = [IO.File]::ReadAllText((Join-Path $folder '.sabaq-pc-backup-id')).Trim()
            $remote = 'remote = ' + $folder.Replace('\', '/')
            $settings = & $Rclone --config $config config redacted school-cloud
            $available = $marker -ceq $record.id -and $LASTEXITCODE -eq 0 -and ($settings -contains 'type = crypt') -and
                ($settings -ccontains $remote) -and !($settings -match '^filename_encryption\s*=\s*off\s*$')
        } catch { }
    }
    return @{ configured = $configured; available = $available; path = $target; config = $config }
}

function Invoke-SecondaryBackupCopy($Status, [string]$Rclone) {
    $destination = Get-SecondaryBackupDestination $Rclone
    $Status.pcCopyPath = $destination.path
    if (!$destination.configured) { $Status.pcCopyResult = 'off'; return }
    if (!$destination.available) { $Status.pcCopyResult = 'retry'; return }
    $queued = Get-ChildItem -LiteralPath (Join-Path $DataRoot 'backups') -Directory -ErrorAction SilentlyContinue |
        Where-Object { !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'complete.txt')) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName '.pc-pending')) } |
        Sort-Object Name | Select-Object -First 1
    if (!$queued) {
        $Status.pcCopyResult = if ($Status.lastPcCopyAt) { 'saved' } else { 'idle' }
        return
    }
    $Status.pcCopyResult = 'running'
    Publish-BackupStatus $Status
    try {
        Copy-VerifiedBackupToDrive $queued.FullName $Rclone $destination.config '.pc-pending'
        $Status.pcCopyResult = 'saved'
        $Status.lastPcCopyAt = [DateTime]::UtcNow.ToString('o')
    } catch {
        $Status.pcCopyResult = 'retry'
        Write-ServerLog 'Secondary PC backup deferred; the primary backup is retained.'
    }
}

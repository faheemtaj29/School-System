function Get-LocalMirrorDirectory([string]$Folder) {
    if ($Folder -cnotmatch '^[A-Za-z]:\\' -or $Folder -match '[\r\n]') {
        throw 'Choose an existing folder on a local NTFS drive.'
    }
    $item = Get-Item -LiteralPath $Folder
    if (!$item.PSIsContainer -or $item.FullName -ieq $item.Root.FullName) { throw 'Choose a folder, not a drive root.' }
    $drive = [IO.DriveInfo]::new($item.Root.FullName)
    if ($drive.DriveType -ne [IO.DriveType]::Fixed -or $drive.DriveFormat -ine 'NTFS') {
        throw 'Choose a Google Drive Mirror files folder on NTFS. The streamed Google Drive letter is not supported.'
    }
    for ($entry = $item; $entry; $entry = $entry.Parent) {
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw 'A mirrored backup path cannot use a symlink, mount point or junction.'
        }
    }
    foreach ($protected in $DataRoot, $InstallRoot, $env:WINDIR) {
        if ($protected) {
            $prefix = $protected.TrimEnd('\') + '\'
            $selected = $item.FullName.TrimEnd('\') + '\'
            if ($selected.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) -or
                $prefix.StartsWith($selected, [StringComparison]::OrdinalIgnoreCase)) {
                throw 'Choose a dedicated mirrored folder outside the Windows and Sabaq installation folders.'
            }
        }
    }
    return $item.FullName
}

function Get-DriveBackupDestination([string]$Rclone) {
    $mirrorConfig = Join-Path $State 'backup-mirror.conf'
    $marker = Join-Path $State 'backup-mirror-target.txt'
    if (Test-Path -LiteralPath $mirrorConfig) {
        $target = if (Test-Path -LiteralPath $marker) { [IO.File]::ReadAllText($marker).Trim() }
        $ready = $false
        if ($target -and [IO.Path]::GetFileName($target) -ceq 'Sabaq-School-Backups' -and
            (Test-Path -LiteralPath $Rclone -PathType Leaf)) {
            $config = & $Rclone --config $mirrorConfig config redacted school-cloud
            $remote = 'remote = ' + $target.Replace('\', '/')
            $ready = $LASTEXITCODE -eq 0 -and ($config -contains 'type = crypt') -and ($config -ccontains $remote) -and
                !($config -match '^filename_encryption\s*=\s*off\s*$')
        }
        $available = $false
        if ($ready) { try { $available = (Get-LocalMirrorDirectory $target) -ieq $target } catch { } }
        return @{ configured = [bool]$ready; available = $available; mode = 'mirror'; config = $mirrorConfig }
    }
    $config = Join-Path $State 'backup-rclone.conf'
    $configured = Test-CloudBackupConfig $Rclone $config
    return @{ configured = $configured; available = $configured; mode = 'api'; config = $config }
}

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2

$InstallRoot = Split-Path -Parent $PSScriptRoot
$DataRoot = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$Runtime = Join-Path $InstallRoot 'runtime'
$State = Join-Path $DataRoot 'state'
$Settings = Join-Path $DataRoot 'settings'
$Files = Join-Path $DataRoot 'files'
$Releases = Join-Path $InstallRoot 'versions'
$Node = Join-Path $Runtime 'node.exe'
$AppService = 'SabaqSchoolApp'
$MongoService = 'SabaqSchoolMongo'
$PointerDirectory = Join-Path $DataRoot 'version'
$Active = Join-Path $PointerDirectory 'active.txt'
$Journal = Join-Path $State 'update.json'
$Port = 3002

function Write-Atomic([string]$Path, [string]$Text) {
    $temp = "$Path.$([guid]::NewGuid()).tmp"
    $old = "$temp.old"
    try {
        [IO.File]::WriteAllText($temp, $Text, [Text.UTF8Encoding]::new($false))
        if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temp, $Path, $old) }
        else { [IO.File]::Move($temp, $Path) }
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
        if ([IO.File]::Exists($old)) { [IO.File]::Delete($old) }
    }
}

function Convert-Version([string]$Text) {
    if ($Text -cnotmatch '^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$') {
        throw 'Expected a canonical release version, e.g. 1.0.0.'
    }
    return [version]$Text
}

function Read-Active {
    if (Test-Path -LiteralPath $Active) {
        $text = [IO.File]::ReadAllText($Active).Trim()
        $null = Convert-Version $text
        return $text
    }
}

function Get-Setting([string]$Name, [string]$File = (Join-Path $Settings 'app.env')) {
    $line = Get-Content -LiteralPath $File | Where-Object { $_.StartsWith("$Name=") } | Select-Object -Last 1
    if ($null -eq $line) { return '' }
    return $line.Substring($Name.Length + 1)
}

function Get-LocalMongoUri {
    $uri = Get-Setting 'MONGODB_URI'
    if ($uri -cnotmatch '^mongodb://schoolApp:[a-f0-9]{64}@127\.0\.0\.1:27019/school-system\?replicaSet=schoolLocal$') {
        throw 'The installed server must use its authenticated local school MongoDB.'
    }
    return $uri
}

function Wait-App([string]$Version, [int]$TargetPort = $Port, [int]$Seconds = 75) {
    $key = Get-Setting 'SCHOOL_HEALTH_KEY'
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    do {
        try {
            $result = Invoke-RestMethod -UseBasicParsing -TimeoutSec 4 -Uri "http://127.0.0.1:$TargetPort/api/public/school-health" -Headers @{ 'x-school-health' = $key }
            if ($result.version -ceq $Version -and
                (!$result.PSObject.Properties['migrationsPending'] -or [int]$result.migrationsPending -eq 0)) { return }
        } catch {
            Start-Sleep -Seconds 1
        }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Application $Version did not pass its MongoDB and database migration health check on port $TargetPort."
}

function Stop-App {
    $service = Get-Service -Name $AppService
    if ($service.Status -ne 'Stopped') {
        Stop-Service -Name $AppService
        $service.WaitForStatus('Stopped', [TimeSpan]::FromSeconds(45))
    }
}

function Use-ServerLock([scriptblock]$Action, [int]$WaitSeconds = 0) {
    # The protected lock file works across interactive and SYSTEM sessions. Windows releases it after a crash.
    $deadline = [DateTime]::UtcNow.AddSeconds($WaitSeconds)
    $handle = $null
    do {
        try {
            $handle = [IO.File]::Open((Join-Path $State 'operation.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
        } catch [IO.IOException] {
            if ([DateTime]::UtcNow -ge $deadline) { return }
            Start-Sleep -Seconds 1
        }
    } while (!$handle)
    try { & $Action } finally { $handle.Dispose() }
}

function Write-ServerLog([string]$Message) {
    Add-Content -LiteralPath (Join-Path $State 'maintenance.log') -Encoding UTF8 `
        -Value "$([DateTime]::UtcNow.ToString('o')) $Message"
}

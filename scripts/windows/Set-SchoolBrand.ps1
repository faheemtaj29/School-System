[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Name
)

$ErrorActionPreference = 'Stop'

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (!([Security.Principal.WindowsPrincipal]::new($identity)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this helper in Windows PowerShell as Administrator.'
}

$name = $Name.Trim()
if (!$name -or $name.Length -gt 60 -or $name -match '[\\/:*?"<>|]' -or $name -match '[\r\n]') {
    throw 'Supply a school name of 1-60 characters without path characters.'
}

$data = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) 'SabaqSchoolServer'
$log = Join-Path $data 'brand.log'
$config = Join-Path $data 'brand.json'
$null = New-Item -ItemType Directory -Path $data -Force
function Write-Log([string]$message) {
    Add-Content -LiteralPath $log -Value ("{0} {1}" -f (Get-Date).ToString('s'), $message)
}

# Internal identifiers (service names, task name, data folder, update product) must stay
# stable — only user-visible names are changed here.
$appService = 'SabaqSchoolApp'
$mongoService = 'SabaqSchoolMongo'
$firewallRule = 'SabaqSchoolLAN'
$programs = [Environment]::GetFolderPath('CommonPrograms')
$oldFolders = @('Sabaq School Server', 'Seek School Server')
$newFolder = "$name Server"

$previous = @{}
if (Test-Path -LiteralPath $config) {
    try { $previous = (Get-Content -LiteralPath $config -Raw | ConvertFrom-Json -AsHashtable) } catch { $previous = @{} }
}
$backup = Join-Path $data ("brand-previous-" + (Get-Date).ToString('yyyyMMdd-HHmmss') + ".json")
$previous | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $backup -Encoding UTF8

try {
    foreach ($old in $oldFolders) {
        $source = Join-Path $programs $old
        if (Test-Path -LiteralPath $source) {
            $dest = Join-Path $programs $newFolder
            if (Test-Path -LiteralPath $dest) { throw "Start menu folder $dest already exists." }
            Move-Item -LiteralPath $source -Destination $dest
            Write-Log "Start menu: $old -> $newFolder"
        }
    }

    foreach ($pair in @(@($appService, "$name Server"), @($mongoService, "$name MongoDB"))) {
        if (Get-Service -Name $pair[0] -ErrorAction SilentlyContinue) {
            & sc.exe config $pair[0] "displayname= $($pair[1])" | Out-Null
            if ($LASTEXITCODE) { throw "Could not rename display name for service $($pair[0])." }
            Write-Log "Service display: $($pair[0]) -> $($pair[1])"
        }
    }

    if (Get-NetFirewallRule -Name $firewallRule -ErrorAction SilentlyContinue) {
        Set-NetFirewallRule -Name $firewallRule -DisplayName "$name Server LAN"
        Write-Log "Firewall display: $name Server LAN"
    }

    @{ name = $name; folder = $newFolder; updatedAt = (Get-Date).ToString('o'); backup = $backup } |
        ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $config -Encoding UTF8
    Write-Host "Server identity set to '$name'. Internal service IDs and update channel are unchanged."
} catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    throw
}

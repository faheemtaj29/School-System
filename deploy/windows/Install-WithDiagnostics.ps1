param([Parameter(Mandatory)][string]$PackageDirectory)

$ErrorActionPreference = 'Stop'
$diagnostics = Join-Path $PSScriptRoot 'setup-diagnostics.log'
try {
    & (Join-Path $PSScriptRoot 'install.ps1') -PackageDirectory $PackageDirectory
    exit 0
} catch {
    # Keep the exception and failing command, without serializing environment or command arguments.
    $message = $_.Exception.Message -replace '(?i)mongodb(?:\+srv)?://[^\s"''<>]+', '[database connection redacted]'
    $message = $message -replace '(?i)((?:password|secret|token|setup[_ ]key|health[_ ]key)\s*[:=]\s*)[^\s,;]+', '$1[redacted]'
    $functionName = $_.InvocationInfo.MyCommand.Name
    $line = $_.InvocationInfo.ScriptLineNumber
    $log = "{0:o}  {1} (line {2}){3}{4}{3}" -f [DateTime]::UtcNow, $functionName, $line, [Environment]::NewLine, $message
    try { [IO.File]::AppendAllText($diagnostics, $log, [Text.UTF8Encoding]::new($false)) }
    catch { [Console]::Error.WriteLine("Could not save setup diagnostics: $($_.Exception.Message)") }
    [Console]::Error.WriteLine($message)
    exit 1
}

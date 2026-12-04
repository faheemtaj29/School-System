$ErrorActionPreference = 'Continue'
$out = 'C:\Users\fahee\Downloads\School-System-complete\School-System\debug-update.txt'
try { Add-Content -Path $out -Value ("start $(Get-Date -Format o)") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("start err: $($_.Exception.Message)") -Encoding UTF8 }
try { . 'C:\Program Files\Sabaq School Server\runtime\common.ps1' } catch { Add-Content -Path $out -Value ("common err: $($_.Exception.Message)") -Encoding UTF8 }
try { . 'C:\Program Files\Sabaq School Server\runtime\update.ps1' } catch { Add-Content -Path $out -Value ("update err: $($_.Exception.Message)") -Encoding UTF8 }
try { Add-Content -Path $out -Value ("ActiveVar=$Active") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("ActiveVar err: $($_.Exception.Message)") -Encoding UTF8 }
try { Add-Content -Path $out -Value ("ReadActive=$(Read-Active)") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("ReadActive err: $($_.Exception.Message)") -Encoding UTF8 }
try { Add-Content -Path $out -Value ("TestPath=$(Test-Path -LiteralPath $Active)") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("TestPath err: $($_.Exception.Message)") -Encoding UTF8 }
try { Add-Content -Path $out -Value ("Raw=[$([IO.File]::ReadAllText($Active))]") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("Raw err: $($_.Exception.Message)") -Encoding UTF8 }
try {
  $current = Read-Active
  Add-Content -Path $out -Value ("current=[$current] null=$($null -eq $current) falsy=$(!$current)") -Encoding UTF8
} catch { Add-Content -Path $out -Value ("current err: $($_.Exception.Message)") -Encoding UTF8 }
try {
  $info = Get-PendingUpdate
  Add-Content -Path $out -Value ("pending=$($info | ConvertTo-Json -Compress)") -Encoding UTF8
} catch { Add-Content -Path $out -Value ("pending err: $($_.Exception.Message)") -Encoding UTF8 }
try { Add-Content -Path $out -Value ("done $(Get-Date -Format o)") -Encoding UTF8 } catch { Add-Content -Path $out -Value ("done err: $($_.Exception.Message)") -Encoding UTF8 }

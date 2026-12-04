$Runtime = 'C:\Program Files\Sabaq School Server\runtime'
$shell = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
$action = New-ScheduledTaskAction -Execute $shell -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$Runtime\maintenance.ps1`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration (New-TimeSpan -Days 3650)
$startup = New-ScheduledTaskTrigger -AtStartup
$taskSettings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName 'Sabaq School Maintenance' -Action $action -Trigger $trigger,$startup -Settings $taskSettings -User 'SYSTEM' -RunLevel Highest -Force
Start-ScheduledTask -TaskName 'Sabaq School Maintenance'
Write-Host 'Done. Press Enter to close.'
Read-Host
@echo off
REM Daily backup: database + uploaded files, copied to a second drive. Keeps the last 14 days.
REM Change BK to a different drive/folder (a USB or a second disk is best).
setlocal
set BK=D:\SchoolBackups
if not exist D:\ set BK=%USERPROFILE%\SchoolBackups
cd /d "%~dp0\.."
call npm run db:backup || exit /b 1
for /f "delims=" %%d in ('dir /b /ad /o-d backups') do (set LAST=%%d& goto :got)
:got
call npm run backup:verify -- "backups\%LAST%" || exit /b 1
mkdir "%BK%" 2>nul
robocopy "backups\%LAST%" "%BK%\%LAST%" /E /NFL /NDL /NJH /NJS >nul
if exist storage robocopy "storage" "%BK%\storage" /MIR /NFL /NDL /NJH /NJS >nul
REM remove backup folders older than 14 days (here and in the project)
forfiles /p "%BK%" /d -14 /c "cmd /c if @isdir==TRUE if not @file==\"storage\" rd /s /q @path" 2>nul
forfiles /p "backups" /d -14 /c "cmd /c if @isdir==TRUE rd /s /q @path" 2>nul
echo Verified backup saved in %BK%\%LAST%
exit /b 0

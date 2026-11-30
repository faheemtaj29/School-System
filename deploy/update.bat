@echo off
REM One click update: backup, fetch the new version, rebuild, restart. Takes a few minutes.
cd /d "%~dp0.."
REM Keep the production server reachable on the trusted school LAN after every update.
set SCHOOL_SERVER_HOST=0.0.0.0
echo 1/5 Backing up the database...
call npm run db:backup || goto :fail
echo 2/5 Getting the new version...
git pull || goto :fail
echo 3/5 Installing parts...
call npm install || goto :fail
echo 4/5 Updating the database structure...
call npm run db:migrate || goto :fail
echo 5/5 Building and restarting...
call pm2 stop school
call npm run local:build || goto :fail
call pm2 restart school --update-env
echo.
echo Update finished.
pause
exit /b 0
:fail
echo.
echo Something went wrong - the old version keeps its data. Send this window's text to your developer.
call pm2 restart school --update-env
pause
exit /b 1

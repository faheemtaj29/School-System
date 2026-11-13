@echo off
REM First-time start: runs the school server in the background and keeps it running.
cd /d "%~dp0.."
call npm install -g pm2 pm2-windows-startup
call npm run local:build
call pm2 start scripts\local-server.mjs --name school -- start 3002
call pm2 save
call pm2-startup install
echo.
echo Server is running at http://localhost:3002
pause

@echo off
REM One-click installer for a school PC. Right-click -> Run as administrator.
setlocal
cd /d "%~dp0\.."
echo === School System installer ===

where node >nul 2>nul || (echo Installing Node.js... & winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements)
sc query MongoDB >nul 2>nul || (echo Installing MongoDB... & winget install -e --id MongoDB.Server --accept-source-agreements --accept-package-agreements)
set /p AI="Install the free local AI (Ollama, ~5 GB)? [y/N] "
if /i "%AI%"=="y" (
  where ollama >nul 2>nul || winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
  "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" pull qwen2.5:7b
  set MODEL=qwen2.5:7b
) else set MODEL=

if not exist .env.local (
  echo Creating .env.local with a new secret...
  powershell -NoProfile -Command "$s=-join ((1..64)|%%{'{0:x}' -f (Get-Random -Max 16)}); (Get-Content .env.local.example) -replace '^JWT_SECRET=.*',('JWT_SECRET='+$s) -replace '^AI_ASSISTANT_MODEL=.*',('AI_ASSISTANT_MODEL='+$env:MODEL) | Set-Content .env.local"
)

echo Installing packages and building (a few minutes)...
call npm install || goto :fail
call npm run build || goto :fail

echo Setting the app to start automatically when Windows starts...
schtasks /create /f /tn "SchoolSystem" /sc onstart /ru SYSTEM /tr "cmd /c cd /d \"%CD%\" && npm start" >nul
schtasks /run /tn "SchoolSystem" >nul
schtasks /create /f /tn "SchoolBackup" /sc daily /st 02:00 /ru SYSTEM /tr "\"%CD%\scripts\backup-school.bat\"" >nul

> "%PUBLIC%\Desktop\School System.url" echo [InternetShortcut]
>> "%PUBLIC%\Desktop\School System.url" echo URL=http://localhost:3000

echo.
echo Done. Open "School System" on the desktop. Other computers on the school WiFi use http://THIS-PC-IP:3000
echo Next: log in as admin and change the default password.
pause
exit /b 0
:fail
echo Something failed - take a photo of this window and send it to support.
pause
exit /b 1

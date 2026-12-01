@echo off
title Publish school update
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\windows\Publish-Release.ps1"
echo.
pause

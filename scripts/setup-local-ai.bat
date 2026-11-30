@echo off
REM One-click: install Ollama (free, open source) and download the school assistant model.
where ollama >nul 2>nul || winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
echo Downloading model (about 5 GB, one time)...
ollama pull qwen2.5:7b
echo.
echo Done. Restart "npm run dev", then open AI Control Center - status should say READY.
pause

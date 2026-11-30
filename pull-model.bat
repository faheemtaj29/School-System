@echo off
"%LOCALAPPDATA%\Programs\Ollama\ollama.exe" pull qwen2.5:7b
"%LOCALAPPDATA%\Programs\Ollama\ollama.exe" list
echo.
echo Model ready. Now double-click start-school.bat
pause

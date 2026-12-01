@echo off
set "RUNTIME=%LOCALAPPDATA%\agentes-local"
if not exist "%RUNTIME%\agentes-desktop.exe" (
  echo Missing desktop runtime: %RUNTIME%
  pause
  exit /b 1
)
cd /d "%RUNTIME%"
start "" "agentes-desktop.exe"

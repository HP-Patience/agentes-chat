@echo off
setlocal

set "DATA=%USERPROFILE%\.agentes"
set "APP_ROOT=%DATA%\app"
set "RUNNER=%LOCALAPPDATA%\agentes-local\agentes-runner.exe"

if not exist "%APP_ROOT%\current" (
  echo Missing current app version: "%APP_ROOT%\current"
  pause
  exit /b 1
)
set /p VERSION=<"%APP_ROOT%\current"
set "APP=%APP_ROOT%\%VERSION%"
set "NATIVE=%APP%\server\native.js"
set "RUNNER_WEB=%APP%\web\runner\agentes-runner.mjs"
set "BUN=%USERPROFILE%\.bun\bin\bun.exe"

if not exist "%RUNNER%" (
  echo Missing server runner: "%RUNNER%"
  pause
  exit /b 1
)
if not exist "%NATIVE%" (
  echo Missing server entry: "%NATIVE%"
  pause
  exit /b 1
)

powershell.exe -NoProfile -Command "try { $h=Invoke-RestMethod 'http://127.0.0.1:4311/api/health' -TimeoutSec 1; if ($h.status -eq 'ok') { exit 0 } } catch {}; exit 1"
if errorlevel 1 (
  start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "Set-Location '%APP%\server'; $env:BUN_BE_BUN='1'; & '%RUNNER%' '%NATIVE%' --until-stdin-ends --data '%DATA%'"
  powershell.exe -NoProfile -Command "$end=(Get-Date).AddSeconds(30); do { try { $h=Invoke-RestMethod 'http://127.0.0.1:4311/api/health' -TimeoutSec 1; if ($h.status -eq 'ok') { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 } while ((Get-Date) -lt $end); exit 1"
  if errorlevel 1 (
    echo The desktop server did not start within 30 seconds.
    pause
    exit /b 1
  )
)

if exist "%BUN%" if exist "%RUNNER_WEB%" (
  for /d %%D in ("%USERPROFILE%\.agentes-runner\orgs\*") do (
    start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "& '%BUN%' '%RUNNER_WEB%' start --home '%%~fD'"
  )
) else (
  for /d %%D in ("%USERPROFILE%\.agentes-runner\orgs\*") do (
    start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "& '%RUNNER%' start --home '%%~fD'"
  )
)

start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\agentes-webapp\profile" --app=http://127.0.0.1:4311/ --window-size=1440,900
exit /b 0

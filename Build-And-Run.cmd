@echo off
setlocal
pushd "%~dp0" || exit /b 1
powershell.exe -NoProfile -File "%~dp0tools\Build-Desktop.ps1" -Run
set "RC=%ERRORLEVEL%"
popd
if not "%RC%"=="0" (
  echo ODMS command failed with exit code %RC%.
  pause
)
exit /b %RC%

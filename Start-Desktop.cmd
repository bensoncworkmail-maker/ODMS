@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "src\ODMS.Desktop\bin\Debug\net10.0-windows\ODMS.Desktop.exe" (
  echo Desktop has not been built. Run Build-And-Run.cmd first.
  popd
  pause
  exit /b 1
)
dotnet run --project src/ODMS.Desktop/ODMS.Desktop.csproj --no-build --no-restore
set "RC=%ERRORLEVEL%"
popd
if not "%RC%"=="0" pause
exit /b %RC%

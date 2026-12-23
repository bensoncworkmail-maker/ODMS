@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "ROOT=%~dp0"
if not exist "%ROOT%tests\acceptance\run.py" set "ROOT=C:\Tools\ODMS-Preview\"
if not exist "%ROOT%tests\acceptance\run.py" (
 echo Run your PR preview CMD with 3 first, or place this CMD in your ODMS rc.22.1 checkout.
 goto fail
)
pushd "%ROOT%" || goto fail
echo Testing the CURRENT local checkout, without fetching or changing branches.
echo %CD%
git rev-parse --short=12 HEAD || goto stop
where dotnet >nul 2>&1 || goto stop
set "PYTHONUTF8=1"
set "PYTHONOPTIMIZE="
set "ODMS_TEST_INLINE="
set "ODMS_CHROMIUM="
set "ENV_DIR=artifacts\acceptance-venv"
if not exist "%ENV_DIR%\Scripts\python.exe" (
 where py >nul 2>&1
 if errorlevel 1 (
  python -m venv "%ENV_DIR%" || goto stop
 ) else (
  py -3 -m venv "%ENV_DIR%" || goto stop
 )
)
set "PATH=%CD%\%ENV_DIR%\Scripts;%PATH%"
python tests\acceptance\preflight.py --bootstrap
if errorlevel 1 echo Resolve missing prerequisites above. Continuing to collect diagnostics.
python -m pip install playwright openpyxl Pillow || goto stop
python -m playwright install chromium || goto stop
set "FLAGS="
choice /C FR /T 8 /D F /M "F full acceptance (default), R retry failed checks"
if errorlevel 3 goto stop
if errorlevel 2 set "FLAGS=--retry-failed"
python tests\acceptance\run.py %FLAGS% || goto stop
popd
echo Checks completed. Review the opened report before making release decisions.
pause
exit /b 0
:stop
popd
:fail
echo Acceptance not complete. Check Git, Python 3.12, .NET 10 SDK, WebView2 and the errors above.
pause
exit /b 1

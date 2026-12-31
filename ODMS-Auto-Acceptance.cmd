@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "ROOT=%~dp0"
if not exist "%ROOT%tests\acceptance\run.py" set "ROOT=C:\Tools\ODMS-Preview\"
if not exist "%ROOT%tests\acceptance\run.py" (
 echo Run your PR preview CMD with 3 first, or place this CMD in your ODMS rc.28.5 checkout.
 goto fail
)
pushd "%ROOT%" || goto fail
findstr /L /C:"3.1.0-rc.28.5<" Version.props >nul || (echo Expected RC28.5. Update PR 3 preview first. & goto stop)
echo Testing the CURRENT local checkout, without fetching or changing branches.
echo %CD%
git rev-parse --short=12 HEAD || goto stop
where dotnet >nul 2>&1 || goto stop
set "PYTHONUTF8=1"
set "PYTHONOPTIMIZE="
set "ODMS_TEST_INLINE="
set "ODMS_CHROMIUM="
set "ENV_DIR=artifacts\acceptance-venv"
where py >nul 2>&1
if errorlevel 1 (
 python -I tests\acceptance\bootstrap.py || goto stop
) else (
 py -3 -I tests\acceptance\bootstrap.py || goto stop
)
set "PYTHONHOME="
set "PYTHONPATH="
set "PYTHONNOUSERSITE=1"
set "PY=%CD%\%ENV_DIR%\Scripts\python.exe"
set "PATH=%CD%\%ENV_DIR%\Scripts;%PATH%"
"%PY%" tests\acceptance\preflight.py --bootstrap
if errorlevel 1 echo Resolve missing prerequisites above. Continuing to collect diagnostics.
"%PY%" -I -m pip install playwright openpyxl Pillow || goto stop
"%PY%" -I -m playwright install chromium || goto stop
echo Each run writes NativeDiagnostics.zip under artifacts\acceptance\RUN-ID.
echo Keep this desktop interactive. Existing clipboard contents are preserved.
set "FLAGS="
set "ODMS_ACCEPTANCE_FIXED="
set "ODMS_EXPECT_RUNTIME="
set "CLIP_FLAG="
choice /C FRB /T 8 /D F /M "F full (default), R retry failed checks, B clipboard recheck with a fresh full run"
if errorlevel 4 goto stop
if not errorlevel 1 goto stop
if errorlevel 3 (
 set "CLIP_FLAG=--require-empty"
) else if errorlevel 2 (
 set "FLAGS=--retry-failed"
 goto execute
)
"%PY%" -I tests\acceptance\windows_session.py %CLIP_FLAG% || goto stop
if not defined ODMS_CI_REFERENCE goto execute
echo S uses the system WebView2. V requires a provisioned Fixed Version in an isolated VM.
choice /C SV /T 5 /D S /M "S system (default), V isolated validation VM"
if errorlevel 3 goto stop
if errorlevel 2 set "ODMS_ACCEPTANCE_FIXED=1"
:execute
"%PY%" tests\acceptance\run.py --ci-auto %FLAGS% || goto stop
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

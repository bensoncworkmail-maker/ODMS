# No database required. Assumes Debug build completed.
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
$root=Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    & python tools/build-webui.py --check
    if ($LASTEXITCODE -ne 0) { throw 'Generated assets are stale.' }
    foreach ($project in @('tests/DesktopPolicyChecks','tests/GovernanceChecks','tests/EnterpriseChecks')) {
        & dotnet run --project $project --no-build --no-restore
        if ($LASTEXITCODE -ne 0) { throw "Test failed: $project" }
    }
    foreach ($test in @('test_profile_validation','test_pilot_policy','test_commit_policy','test_phase6a_policy','test_offline','test_excel','test_connected_ui','test_diagnostics_ui','test_pilot_ui','test_commit_ui','test_enterprise_ui','test_journal_viewer','test_desktop_ui','test_explorer_ui')) {
        & python "tests/$test.py"
        if ($LASTEXITCODE -ne 0) { throw "Test failed: $test" }
    }
    if (Get-Command openssl -ErrorAction SilentlyContinue) { & python tests/test_sign_approval.py; if ($LASTEXITCODE -ne 0) { throw 'Signature test failed.' } } else { Write-Warning 'Signature test NOT RUN (OpenSSL unavailable).' }
    & ./tools/Test-Portable.ps1
    & ./Connector/Test-Connector.ps1
    if ($LASTEXITCODE -ne 0) { throw 'Connector smoke test failed.' }
} finally { Pop-Location }

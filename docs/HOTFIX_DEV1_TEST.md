# v3.0.0-dev.1 — Desktop policy test hotfix 1

User-reported failure: `PROFILE_PASSWORD_ENV_DUPLICATE` at `DesktopPolicyChecks/Program.cs:18`. Two enabled synthetic profiles shared a password environment name. The production validator correctly rejected the fixture; no Oracle connection was attempted.

- Fix test fixture names (`ODMS_DEV_READ_PASSWORD`, `ODMS_DEV_EXEC_PASSWORD`). Add negative test that deliberately duplicates the name and expects the exact error. Strengthen execution-profile, enterprise and PROD assertions to require the intended error codes.
- Add explicit build/launch status to Build-Desktop.ps1 and clarify README. Build and regression scripts remain independent.
- No production policy, Desktop binary version, dependency, profile, journal or Oracle changes; no files to delete.

## Verification

- PASS: generated WebUI artifacts check (`python tools/build-webui.py --check`); static fixture and patch scope checks; ZIP and manifest verification.
- BLOCKED: actual C# compilation and execution, PowerShell scripts, native Windows launch, Oracle integration. No .NET SDK/PowerShell/Windows in the authoring environment. The user's screenshot proves earlier policy tests ran and failed at the fixture; it does not establish native Desktop startup.

## Apply and retest

Extract the upgrade ZIP at the v3.0.0-dev.1 root (the folder containing ODMS.sln). Overwrite the listed source files. Then:

```powershell
dotnet build ODMS.sln --no-restore -warnaserror
dotnet run --project tests/DesktopPolicyChecks --no-build --no-restore
.\tools\Build-Desktop.ps1 -Run
```

After closing the Desktop, run `./tools/Test-Desktop.ps1` for the full suite. Do not use an old binary if build fails. If PowerShell warns about a downloaded file, review the exact script and use Unblock-File on that trusted script only if appropriate; do not disable execution policy globally.

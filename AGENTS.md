# Oracle Data Maintenance Studio (ODMS)

## Scope and workflow
- Apply these rules throughout the repository. Check for more specific instructions in affected directories.
- Read-only reviews, including Phase 0, must leave the repository unchanged. Use a disposable copy for builds and generated outputs. Do not push or open a PR for reviews.
- For new implementation, inspect current main, record the base SHA and check git status. For ongoing work, preserve the requested branch and unrelated local changes. Never reset a user's working tree to start a task.
- Use a focused codex/feature/, codex/fix/, codex/refactor/ or codex/docs/ branch. Review the final diff and publish a draft PR against main when authorized. Direct pushes to main, merges, force pushes and branch deletion require explicit authorization.

## Architecture
- Inspect ODMS.sln and affected projects before editing. Preserve Windows WPF / .NET 10 and WebView2 integration unless the task explicitly changes the baseline.
- Keep shell, native credential handling and the restricted bridge in src/ODMS.Desktop. Put shared typed operations in src/ODMS.Application and Oracle access in src/ODMS.Infrastructure.
- Desktop uses local WebView2 assets. Keep Connector as a separate legacy HTTP host. Preserve offline operation without external network dependencies.
- Edit src/ODMS.WebUI/index.template.html, styles/ and modules/ under that WebUI directory. Respect classic script order and shared state. Never patch generated editions by hand.
- After WebUI edits run python tools/build-webui.py, review the generated Desktop, Offline and legacy diffs, and commit required outputs. Verify with python tools/build-webui.py --check.
- Preserve keyboard access, resizing, readable layouts, appropriate edition restrictions and protection against lost edits.

## Oracle and data protection
- Target Oracle 19c. Bind values, validate identifiers and handle NULL, NLS, date and numeric precision explicitly. Review WHERE scope, row counts, cancellation, concurrency, partial failures and rollback where relevant.
- Keep preview, validation, execution and commit distinct. Keep Direct Execution and Commit disabled unless explicitly authorized. Never bypass policies, approval, audit or recovery controls. Preserve UNKNOWN transaction records.
- Use synthetic fixtures. Do not access live databases without authorization. Never write to real data without explicit approval for the target and operation.
- Preserve bridge allowlists, source checks, CSP, message limits, timeout and cancellation. Keep AI Context export review mandatory. Never persist confidential rows, SQL or credentials in layout storage or expose them in logs, fixtures, reports or commits.

## Verification
Choose checks by impact. For isolated changes use focused checks. For features cover affected editions and integration paths. For high-risk changes document rollback and run full applicable regression, including denied operations and failure recovery.

From the repository root on Windows, for a full Debug verification use these commands in order. Stop dependent checks if a prerequisite fails.

```powershell
python tools/build-webui.py --check
dotnet restore ODMS.sln
dotnet build ODMS.sln --configuration Debug --no-restore -warnaserror
powershell.exe -NoProfile -File .\tools\Test-Desktop.ps1
```

The test script expects a successful Debug build. Check Python, Playwright Chromium, openpyxl and OpenSSL prerequisites. Never test a stale binary. Check the current release gate in docs/ and docs/WINDOWS_ACCEPTANCE.md for native and database validation. Browser mocks cannot verify native WebView2, Windows ACLs or Oracle behavior.

## Completion
- Inspect git diff --check, staged changes and changed files for unresolved conflict markers, accidental secrets and build debris.
- Update relevant docs, tests, backlog and release notes. Keep version references consistent when a release changes. Do not promote an RC without completed gates and approval.
- Report scope, evidence, changed files, actual commands and outcomes. Distinguish Passed, Failed, Blocked, Not Run and Requires Manual Verification. Give reproducible steps for remaining checks and links for any published branch or PR.


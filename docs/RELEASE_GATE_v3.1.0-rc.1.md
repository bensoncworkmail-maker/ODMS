# ODMS 3.1.0-rc.1 — Final phase / release gate

Source baseline: uploaded ODMS.zip, dev.2. Apply the patch at the ODMS.sln directory. No deletions or actual configuration migration required. RC is unsigned, not Stable. The existing major upgrade plan is retained as history.

| Plan | Scope / status |
|---|---|
| D1 | WPF/WebView2/Application/Infrastructure architecture retained; dev.1 build/start reported successful, current RC native acceptance BLOCKED |
| D2 | Single WebUI source + three deterministic outputs, existing workspace and mock regression PASS. Full ES module isolation remains deferred |
| D3 | Native draft and local policy validation, bundled offline tools, per-request native password, existing save/import/drop/preferences. Direct active profile CRUD, credential cache/Windows Credential Manager, theme/recent workspace features deferred; no policy mutation |
| D4 | Existing offline and read-only operations preserved; true DEV Oracle acceptance BLOCKED |
| D5 | Existing 10 non-Oracle suites pass; Windows/C# and true WebView2/Oracle/enterprise security gates BLOCKED |
| D6 | Source implementation for self-contained Portable folder/ZIP with hash, staging and verification. Actual publish, clean VM, signing and installer BLOCKED |

## Windows sequence
1. Close all versions, back up source and administrator-approved settings/journal separately. Apply Upgrade Only ZIP to dev.2 root. No profile/policy/journal is in the patch.
2. Run Build-And-Run.cmd, close Desktop, then run Test-Desktop.cmd (Python/Playwright/OpenPyXL required for development tests; see README). If scripts are blocked, review and unblock only trusted scripts; never bypass global policy.
3. Run `dotnet list ODMS.sln package --vulnerable --include-transitive`. Review results and warnings; no vulnerabilities or audit errors permitted for release. Validate all native cases in WINDOWS_ACCEPTANCE.md.
4. Run Publish-Desktop.cmd. If successful, verify the archive SHA-256 using Get-FileHash, extract entire folder and run Verify-Portable.ps1. Test on clean Windows x64 with/without WebView2 Runtime and without .NET SDK/Python. Never execute a partially built output.
5. DBA validates actual DEV read-only identity, grants, encryption, wrong-password/no-retry, cancellation and policy restrictions. If any required gate fails, keep the affected capability unavailable; do not promote RC to Stable.
6. Obtain approved signing certificate and signed installer/portable distribution, establish trusted checksum distribution and validated clean-machine upgrade/rollback. Do not claim Stable before signed release acceptance. No production execution is enabled by completing these steps.

Direct execution, commit, enterprise sign-in and PROD remain unavailable; actual transactional verification, central audit, independent reviewer and Transaction Guard require separate authorization and implementation. Never omit policy files or clear UNKNOWN journals. Source release hashes and candidate hashes establish integrity, not publisher identity. Do not treat the local draft validator as DBA approval.

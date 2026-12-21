# RC6 Release Gate

Apply only to verified RC5. No deletions, no bundled user settings. RC6 is source-only, unsigned, not Stable. All prior gates remain.

Required before release: Windows .NET restore/build with warnings-as-errors, NuGet audit, C# policy/session/import tests, Python and PowerShell regressions, native profile import with synthetic config and ACL/backup verification, actual WebView2 preference persistence, source editor/clipboard/save and expiry, Oracle 19c DEV metadata/DDL/FK/read-only identity/encryption tests, Windows DPI/clean VM portable publish/verification, Authenticode and installer acceptance. See WINDOWS_ACCEPTANCE.md. No execution, commit, PROD or enterprise bypass.

Rollback: close all applications, restore verified RC5 source/binaries separately; never delete or revert approved policies or journal to bypass governance. If an intentional profile import must be reverted, only authorized administrators may review the saved backup against current policies before restoring. Preserve evidence.

# RC5 release gate

Apply to verified RC4 only. No file deletion or user setting overwrite. All preceding RC gates remain. Source candidate only, not Stable. Do not grant DBA roles or relax policies for DDL retrieval.

Required: Windows .NET build with warnings as errors, NuGet audit, C# policy/session tests, Python/PowerShell regression suites, native profile draft safety (including invalid data and configuration path), actual approved DEV Oracle DDL and FK tests, native UI/bridge/download/clipboard and Windows clean VM checks, publish ZIP validation, Authenticode and installer release gates. No direct execution/commit or PROD, no enterprise bypass. See WINDOWS_ACCEPTANCE.md.

Rollback: close program, restore complete verified RC4 source/binaries from backup, do not roll back policy/journal or clear UNKNOWN. Retain draft file separately if needed. No file deletion required for upgrade.

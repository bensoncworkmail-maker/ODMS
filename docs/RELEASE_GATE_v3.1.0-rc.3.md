# RC3 release gate

Source candidate only; apply on RC2. All RC1/RC2 release gates remain in force. The native credential lease changes the security model and requires the new S01–S08 tests in WINDOWS_ACCEPTANCE.md before Stable promotion. Do not use unapproved accounts. Direct Execution/Commit remain disabled, enterprise-enabled profiles remain fail-closed, PROD remains prohibited.

No changes to Oracle query services, policy rules, SQL generator or metadata SQL. No persistent credential store. SecureString is defense in depth and does not protect against malicious same-user processes; the driver needs transient managed password strings. The 2-hour limit prevents new requests from acquiring the secret after expiry; an already-started bounded request may complete before the idle timer clears the lease.

Windows .NET build, native WPF/WebView2, PowerShell, NuGet audit, actual Oracle authentication, read-only metadata and portable/signing checks remain BLOCKED in the authoring environment. Full Connection Profile CRUD, Credential Manager and installer are not included.

Rollback: close the application and restore the entire verified RC2 source/binaries in a separate folder, keeping approved policies and journals intact. No file deletion required for RC3 upgrade.

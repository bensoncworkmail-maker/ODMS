# RC4 release gate

Source candidate only; apply on RC3. Previous release gates remain in force. Direct execution, direct commit and PROD remain prohibited; enterprise-enabled profiles remain fail-closed. RC4 reuses native read-only bridge, approved policy, identity/transport checks and existing metadata queries. The only native behavior change permits trusted local blob downloads for the two fixed AI Context Markdown/ZIP filenames; existing SQL/JSON/TXT/CSV behavior is unchanged. No new native command or Oracle SQL.

Before Stable promotion: build with warnings as errors, NuGet audit, policy tests, all browser regressions, native WebView2 origin/CSP/download tests, real DEV Oracle metadata, release packaging/signing and previous session acceptance. Verify source restrictions using a profile with customized metadata views. See WINDOWS_ACCEPTANCE.md and AI_CONTEXT_RC4.md. Native validation blocked in current environment. No release binaries or installer included.

Rollback: close application, restore entire verified RC3 source/binaries in separate folder. Keep approved policies/journals. Never clear UNKNOWN. No files to delete for upgrade.

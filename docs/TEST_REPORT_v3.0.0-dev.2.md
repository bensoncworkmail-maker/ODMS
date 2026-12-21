# ODMS v3.0.0-dev.2 — Development regression report

Baseline: original dev.1 full source plus Hotfix 1, supplied in this conversation. User reported dev.1 Windows Solution build succeeded and `dotnet run --project src/ODMS.Desktop/ODMS.Desktop.csproj --no-build --no-restore` opened the window. This is not evidence that dev.2 has compiled or run on Windows. Date: 2026-12-07.

## Implemented scope
- Five root CMD wrappers, explicit PowerShell -File invocation, no execution-policy bypass. Build and test are separate from launching.
- Independent Data/Mapping/Policy views; adjustable result dock (SQL, validation, evidence), collapsible rail, keyboard support. Preserve existing DOM and processing code. Store only non-sensitive rail/dock/width preferences.
- Connection Manager: search/filter the approved catalog, preserve selected profile, show non-secret profile summary, busy, failure and empty states. No configuration editing or password persistence. Existing diagnostics, cancellation, identity verification and native password prompt remain.
- Native window bounds and maximized state preference, separate file `desktop-window.json`; restore to primary work area; atomic replacement, nonfatal failure. Native window preference behavior not tested on Windows.
- Existing file import/drop and export retained; no new native file bridge or credential cache. Direct execution/commit, arbitrary SQL and Desktop enterprise-enabled connection remain blocked.

## Executed tests (Linux Chromium / Python / Node)

| Suite | Status |
|---|---|
| `test_commit_ui` | PASS |
| `test_connected_ui` | PASS |
| `test_desktop_ui` | PASS |
| `test_diagnostics_ui` | PASS |
| `test_enterprise_ui` | PASS |
| `test_excel` | PASS |
| `test_journal_viewer` | PASS |
| `test_offline` | PASS |
| `test_pilot_ui` | PASS |
| `test_sign_approval` | PASS |

Additional PASS: deterministic asset build check, Node JS syntax, XAML/csproj XML parsing, unchanged Application/Infrastructure/Connector runtime and SQL/data/state modules, CMD static checks, ZIP integrity and SHA-256 check (packaging step).

Desktop test uses test-only inline mock bridge, not a real WebView2 instance; origin enforcement, CSP and native message dispatch are NOT RUN. Width checks 1440/1280/900 CSS pixels, not Windows DPI/monitor checks. All results above are non-Oracle tests.

## Pending gates
| Item | Status |
|---|---|
| dev.2 .NET solution build / C# tests / NuGet audit | BLOCKED: SDK unavailable |
| CMD/PowerShell actual launch and scripts | BLOCKED: Windows/PowerShell unavailable |
| Windows native window preferences, multi-monitor, WebView2 origin/security/clipboard/download | BLOCKED: Windows unavailable |
| Oracle NNE/TCPS / identity / permissions / cancellation | BLOCKED: isolated Oracle unavailable |
| Native file manager, profile mutation/approval workflow, credential manager, separate Oracle session, enterprise auth | NOT RUN: not implemented in this increment |
| Portable binary/installer, execution/commit/enterprise integration | NOT RUN: independent acceptance needed; no executable delivered |

## Windows verification
Close old Desktop, back up source, preserve policies and journals, overlay ZIP at dev.1 + Hotfix 1 solution root. Run `Build-And-Run.cmd` from CMD or double-click. Verify `Start-Desktop.cmd` opens the built app; `Build-Desktop.cmd` and `Test-Desktop.cmd` do not. Run `Test-Desktop.cmd` after build and follow `docs/WINDOWS_ACCEPTANCE.md`. If build fails do not launch stale binary. For diagnosis use explicit `powershell.exe -NoProfile -File .\tools\Build-Desktop.ps1 -Run`. Rollback: restore backed-up source; preserve actual configuration and journals. No deletions required.

## Raw test output

### test_commit_ui

```text
PASS no commit option without explicit server approval
PASS approved routine still defaults rollback
PASS server rejection without rehearsal shown, no run
PASS simulated rollback prerequisite
PASS commit preview and unique confirmation, wrong batch rejected in UI
PASS committed result clearly distinguished, single-use UI
PASS changed case invalidates commit preview
PASS unknown commit explicitly warns against replay

```

### test_connected_ui

```text
PASS mock profile not auto-connected
PASS verified identity display
PASS dynamic owners and NNE identity
PASS object explorer and column metadata
PASS owner change clears object metadata
PASS metadata selection and overload identity
PASS narrow viewport
PASS import resets safety policy and maps source
PASS explicit read permission, minimal payload, HTML escaping
PASS duplicate keys blocked before request
PASS identity mismatch clears all read state
PASS UI rejects missing NNE integrity
PASS disconnect and no script errors
PASS standalone HTML offline no network

```

### test_desktop_ui

```text
NOTE mock inline harness; production origin/CSP and external asset loading NOT RUN
PASS independent workspace, keyboard tabs, dock resize/collapse and rail
PASS desktop module bodies and existing SQL workflow
PASS profiles, verified identity, objects, no credential or HTTP transport
PASS unsupported bridge command and policy mutation blocked client-side
PASS cancellation and cleared stale results
PASS desktop 1440/1280/900 widths, no external HTTP, no JS errors

```

### test_diagnostics_ui

```text
PASS failed diagnostic shows fixed stages, account and reason; no automatic retry or verified state
PASS success is diagnostic only, text escaped
PASS profile change clears diagnostics
PASS malformed report rejected

```

### test_enterprise_ui

```text
PASS enterprise authentication prompt on 401
PASS invalid token not sent
PASS enterprise and local token both sent; input cleared
PASS clear token removes auth and profile state

```

### test_excel

```text
PASS Excel import and existing mapping
PASS CSV paste, duplicate blocking, stale SQL reset
PASS production required success code and case validation
PASS library export/import roundtrip

```

### test_journal_viewer

```text
PASS journal grouping and missing/unknown evidence
PASS text-only rendering
PASS filter and search
PASS evidence summary export
PASS reviewer mismatch flagged
PASS enterprise missing audit acknowledgement
PASS enterprise actor mismatch
PASS clear and narrow layout

```

### test_offline

```text
loaded []
PASS existing sample
PASS generate rollback
PASS function parser
PASS zero arg function
PASS anchor parser
PASS metadata return
PASS valid evidence
PASS incomplete evidence blocked
PASS wrong batch rejected
['-- Pre / Post-check | Intended environment: DEV (NOT verified)\n-- Use the same query before and after; verify DB identity and transaction state.\nSET DEFINE OFF\nSELECT LEAVE_ID, STATUS, STAFF_ID\nFROM HR.F_LEAVE\nWHERE LEAVE_ID IN (\n  1.0001E4,\n  1.0002E4,\n  1.0003E4\n)\nORDER BY LEAVE_ID;\nSET DEFINE ON\n', '已產生 3 個唯一鍵的查詢；不會自動執行']
PASS structured pre/post check
PASS injection blocked
PASS snapshot diff
PASS duplicate key blocked
PASS unresolved anchor blocks
PASS function generation
PASS template return metadata
PASS template legacy
PASS new template version
PASS legacy template import
PASS prod manual only
PASS prod missing case blocks
PASS prod validation with case
PASS prod explicit approval required
PASS prod generated no commit
PASS no script errors
mobile widths {'scroll': 390, 'view': 390}

```

### test_pilot_ui

```text
PASS pilot opt-in card, no automatic execute
PASS mapped input, server preview before execution
PASS explicit confirmation, single use, escaped output
PASS change invalidates preview
PASS unknown result warning

```

### test_sign_approval

```text
PASS exact-byte approval signature
PASS altered mapping fails signature verification
PASS signer refuses PROD
PASS signer refuses expired request

```

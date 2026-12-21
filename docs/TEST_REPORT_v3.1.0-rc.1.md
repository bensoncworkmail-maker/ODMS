# ODMS 3.1.0-rc.1 — Regression report

Baseline: user-supplied ODMS.zip (dev.2), source files only. 2026-12-07. Linux / Python / Chromium / Node / OpenSSL.

| Suite | Baseline | RC |
|---|---|---|
| test_commit_ui | PASS | PASS |
| test_connected_ui | PASS | PASS |
| test_desktop_ui | PASS | PASS |
| test_diagnostics_ui | PASS | PASS |
| test_enterprise_ui | PASS | PASS |
| test_excel | PASS | PASS |
| test_journal_viewer | PASS | PASS |
| test_offline | PASS | PASS |
| test_pilot_ui | PASS | PASS |
| test_sign_approval | PASS | PASS |

Additional PASS: generated WebUI consistency; Node JS syntax; XML/XAML parsing and matching menu handlers; byte-for-byte unchanged Oracle Infrastructure, ReadOnlyOperations, Connector Program and all WebUI JS source modules. ZIP diff and source SHA-256 checked during packaging.

Desktop UI uses ODMS_TEST_INLINE=1 (mock bridge); production origin/CSP and external asset loading NOT RUN. No browser test is actual Oracle or Windows acceptance.

| Gate | Status |
|---|---|
| .NET RC compilation / C# policy tests / NuGet audit | BLOCKED (SDK unavailable) |
| Native settings/draft dialog, native password and WebView2 | BLOCKED (Windows unavailable) |
| PowerShell manifest tests, CMD, self-contained publish | BLOCKED (PowerShell/.NET unavailable) |
| DEV Oracle NNE/TCPS, identity, grants and real query | BLOCKED (no test DB) |
| Clean Windows VM / signing / installer | BLOCKED |
| Enterprise IdP / central audit / transaction tests | BLOCKED; writes remain disabled |

New C# draft tests cover non-mutation, BOM, duplicate keys and oversized file. New PowerShell tests cover hash mismatch, missing/extra files and duplicate/traversal manifest paths. They are provided for Windows and were not executed here.

## Actual RC test output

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

# RC2 regression report
Baseline: uploaded ODMS.zip + RC1 overlay. Linux authoring environment. No .NET SDK, PowerShell, Windows, actual Oracle credentials or connection.

## Executed suites

### test_commit_ui — PASS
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

### test_connected_ui — PASS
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

### test_desktop_ui — PASS
```text
NOTE mock inline harness; production origin/CSP and external asset loading NOT RUN
PASS independent workspace, keyboard tabs, dock resize/collapse and rail
PASS desktop module bodies and existing SQL workflow
PASS profiles, verified identity, objects, no credential or HTTP transport
PASS catalog pagination, quick filters, structure section routing, inert source, filter reset and responsive dialog
PASS unsupported bridge command and policy mutation blocked client-side
PASS cancellation and cleared stale results
PASS desktop 1440/1280/900 widths, no external HTTP, no JS errors
```

### test_diagnostics_ui — PASS
```text
PASS failed diagnostic shows fixed stages, account and reason; no automatic retry or verified state
PASS success is diagnostic only, text escaped
PASS profile change clears diagnostics
PASS malformed report rejected
```

### test_enterprise_ui — PASS
```text
PASS enterprise authentication prompt on 401
PASS invalid token not sent
PASS enterprise and local token both sent; input cleared
PASS clear token removes auth and profile state
```

### test_excel — PASS
```text
PASS Excel import and existing mapping
PASS CSV paste, duplicate blocking, stale SQL reset
PASS production required success code and case validation
PASS library export/import roundtrip
```

### test_journal_viewer — PASS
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

### test_offline — PASS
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

### test_pilot_ui — PASS
```text
PASS pilot opt-in card, no automatic execute
PASS mapped input, server preview before execution
PASS explicit confirmation, single use, escaped output
PASS change invalidates preview
PASS unknown result warning
```

### test_sign_approval — PASS
```text
PASS exact-byte approval signature
PASS altered mapping fails signature verification
PASS signer refuses PROD
PASS signer refuses expired request
```

## Other checks
- PASS: deterministic three-edition build (`--check`), JS syntax via node --check, project XML parse.
- PASS: source delta comparison, no deletions, ZIP CRC and SHA-256 content verification (packaging step).
- BLOCKED: C# build/nullable/compiler verification, C# policy and HTTP smoke tests, PowerShell portable tests, NuGet audit, native WebView2 origin/CSP enforcement and file operations, Oracle queries/permissions/identity/transport, actual Windows portable build and signing.
- Browser checks used mock transport and test-only inline harness where required; not proof of native or Oracle behavior. No runtime performance benchmark or true DPI/accessibility audit.
- No actual executable or installer generated. See OBJECT_EXPLORER_RC2.md and release gate.

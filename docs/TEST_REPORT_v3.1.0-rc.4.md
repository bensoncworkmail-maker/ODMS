# Test report — v3.1.0-rc.4

Environment: Linux authoring container, Python/Playwright + installed Chromium, Node, OpenSSL. Latest available baseline: ODMS.zip plus RC1–RC3 upgrade-only patches; all 127 RC3 manifest entries verified. The baseline desktop mock test passed before changes. Actual local user changes outside these archives are not available. All existing Infrastructure/Application files and Connector/Program.cs byte-identical to baseline.

## Results
- PASS: 10 executable browser/offline/synthetic signature suites (including expanded Desktop AI Context cases). UI tests use synthetic metadata and a test-only inline Chromium harness, not production WebView2 CSP/origin enforcement. Download bytes/clipboard captured using mock; actual native SaveFileDialog not run. ZIP checked with Python zipfile.testzip and parsed JSON.
- PASS: deterministic UI generation (`python tools/build-webui.py --check`), Node syntax checks, archive delta and SHA-256 verification.
- BLOCKED: .NET build, C# policy/HTTP regression tests, NuGet audit, PowerShell packaging, Windows WebView2 and native clipboard/Save dialog, real Oracle and actual schema performance, DPI and signing. .NET SDK, Windows and PowerShell/Oracle environment unavailable. Existing RC gates retained.
- NOT RUN: full manual accessibility, native performance, DLP effectiveness, cross-profile comparison; no full DDL/business row support. Tests include heuristic synthetic secret blocking but not proof of comprehensive secret detection.

## Captured outputs

### offline — PASS (exit 0)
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

### excel — PASS (exit 0)
```text
PASS Excel import and existing mapping
PASS CSV paste, duplicate blocking, stale SQL reset
PASS production required success code and case validation
PASS library export/import roundtrip

```

### connected_ui — PASS (exit 0)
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

### diagnostics_ui — PASS (exit 0)
```text
PASS failed diagnostic shows fixed stages, account and reason; no automatic retry or verified state
PASS success is diagnostic only, text escaped
PASS profile change clears diagnostics
PASS malformed report rejected

```

### pilot_ui — PASS (exit 0)
```text
PASS pilot opt-in card, no automatic execute
PASS mapped input, server preview before execution
PASS explicit confirmation, single use, escaped output
PASS change invalidates preview
PASS unknown result warning

```

### commit_ui — PASS (exit 0)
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

### enterprise_ui — PASS (exit 0)
```text
PASS enterprise authentication prompt on 401
PASS invalid token not sent
PASS enterprise and local token both sent; input cleared
PASS clear token removes auth and profile state

```

### journal_viewer — PASS (exit 0)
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

### sign_approval — PASS (exit 0)
```text
PASS exact-byte approval signature
PASS altered mapping fails signature verification
PASS signer refuses PROD
PASS signer refuses expired request

```

### desktop_ui — PASS (exit 0)
```text
NOTE mock inline harness; production origin/CSP and external asset loading NOT RUN
PASS independent workspace, keyboard tabs, dock resize/collapse and rail
PASS desktop module bodies and existing SQL workflow
PASS profiles, verified identity, objects, no credential or HTTP transport
PASS catalog pagination, quick filters, structure section routing, inert source, filter reset and responsive independent workspace
PASS unsupported bridge command and policy mutation blocked client-side
PASS busy response preserves verified session, no automatic retry
PASS cancellation and cleared stale results
PASS expiry notification clears workspace and requires reconnect
PASS desktop 1440/1280/900 widths, no external HTTP, no JS errors
PASS AI multi-selection, package pairing, bounded related discovery, full metadata pages, review gate, Markdown/JSON/SQL/ZIP and CRC
PASS AI paging cap explicitly marked incomplete
PASS AI arguments/source, inert preview, secret warning, invalidation, cancellation, expiry, responsive layout and no new bridge commands

```

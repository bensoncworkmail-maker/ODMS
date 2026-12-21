# Phase 6A test report

Version: baseline v2.2.1 / candidate v2.3.0. Execution environment: Linux, Python 3.13, Chromium, Playwright, OpenSSL. Authoring environment has no .NET SDK, PowerShell, Windows, Oracle, IdP or central audit endpoint. Tester: ChatGPT automated local checks; Windows/DEV acceptance owner: user/DBA (not yet assigned).

| Suite | Baseline | Candidate | Evidence |
|---|---|---|---|
| `test_commit_ui.py` | PASS | PASS | exit 0, 8 PASS output lines |
| `test_connected_ui.py` | PASS | PASS | exit 0, 14 PASS output lines |
| `test_diagnostics_ui.py` | NOT RUN (new) | PASS | exit 0, 4 PASS output lines |
| `test_enterprise_ui.py` | PASS | PASS | exit 0, 4 PASS output lines |
| `test_excel.py` | PASS | PASS | exit 0, 4 PASS output lines |
| `test_journal_viewer.py` | PASS | PASS | exit 0, 8 PASS output lines |
| `test_offline.py` | PASS | PASS | exit 0, 25 PASS output lines |
| `test_pilot_ui.py` | PASS | PASS | exit 0, 5 PASS output lines |
| `test_sign_approval.py` | PASS | PASS | exit 0, 4 PASS output lines |

## Acceptance matrix

| ID | Status | Evidence / limitation |
|---|---|---|
| T01 | BLOCKED | Build, NuGet audit, C# policy tests and actual HTTP smoke not executed: .NET SDK / PowerShell unavailable. CI recipe and tests provided, not executed. |
| T02 | BLOCKED | No Oracle/INTDEV credentials or network. ORA-01017 not resolved; NNE/TCPS, identity, grants and query limits unverified. |
| T03 | PASS (available tests) | Browser offline, Excel, CSV, templates, SQL generator, journal UI. Same original test suites on new version. No claim of complete UI coverage. |
| T04 | NOT RUN | Phase 6B modularization not implemented. New diagnostics UI tests are mocked only. |
| T05/T06/T09 | NOT RUN | Desktop Host, native workspace, packaging deferred by dependencies. |
| T07 | BLOCKED | No isolated Oracle execution / central receipt or failure injection. Direct execution hard disabled. |
| T08 | BLOCKED | Real IdP not available. Synthetic C# tests also not run. |
| T10 | NOT RUN | Phase 8 not started. |

## Local test output (candidate)

### test_commit_ui.py.log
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

### test_connected_ui.py.log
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

### test_diagnostics_ui.py.log
```text
PASS failed diagnostic shows fixed stages, account and reason; no automatic retry or verified state
PASS success is diagnostic only, text escaped
PASS profile change clears diagnostics
PASS malformed report rejected
```

### test_enterprise_ui.py.log
```text
PASS enterprise authentication prompt on 401
PASS invalid token not sent
PASS enterprise and local token both sent; input cleared
PASS clear token removes auth and profile state
```

### test_excel.py.log
```text
PASS Excel import and existing mapping
PASS CSV paste, duplicate blocking, stale SQL reset
PASS production required success code and case validation
PASS library export/import roundtrip
```

### test_journal_viewer.py.log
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

### test_offline.py.log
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

### test_pilot_ui.py.log
```text
PASS pilot opt-in card, no automatic execute
PASS mapped input, server preview before execution
PASS explicit confirmation, single use, escaped output
PASS change invalidates preview
PASS unknown result warning
```

### test_sign_approval.py.log
```text
PASS exact-byte approval signature
PASS altered mapping fails signature verification
PASS signer refuses PROD
PASS signer refuses expired request
```

## Static review and limitations

- Reviewed supplied source, policy and UI contracts. No full penetration test, dependency vulnerability verification, journal ACL validation or performance benchmark. Historical versions remain unchanged.
- PowerShell smoke, C# policy checks, CI and SQL probe are new unexecuted artifacts. Existing mock tests (including rollback/commit UI) do not test live Oracle execution; runtime gate disables those paths.
- Source code candidate: no signed EXE or built DLL supplied. C# build warnings and actual driver behavior cannot be certified. No claim of zero warnings.
- 6A-01 baseline source manifest and feature inventory done; complete build/audit pending. 6A-02 diagnostic source/UI implemented; integration pending. 6A-03 tools added; Windows execution pending. 6A-04 scoped static hardening, no full security certification. 6A-05 blocked. Phase 6B onwards deferred.

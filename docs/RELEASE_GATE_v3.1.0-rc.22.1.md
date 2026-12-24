# ODMS 3.1.0-rc.22.1 · Explorer clipboard and ZIP

[RC22 gates](RELEASE_GATE_v3.1.0-rc.22.md) still apply. Keep RC21 Phase 2F paused, PR #3 draft and direct execution disabled.

| Cases | Expected evidence |
| --- | --- |
| DE41–43 | Export five tables as ZIP. Verify SQL contents, manifest and Schema/type paths. Numbering is off by default. Check optional 001_ prefix, case-insensitive collisions (_2, _3), reserved names and sanitized paths. |
| DE44–46 | Right-click a selection of five, copy selected DDL and confirm count and length. Failure to write shows recovery. If metadata is incomplete, no automatic partial copy. |
| DE47–48 | With both clipboard methods refused, verify preview, Select All, retry and confirmed SQL save. The detail header targets the current object only. Right-click or use the selection menu to copy multiple. |
| DE49 | Full Windows acceptance runs the production writer against five synthetic definitions in WebView2 and compares the resulting Windows text. A non-empty clipboard skips this probe. An empty clipboard receives synthetic SQL. Avoid copying other data during the test. No clipboard data is logged. |
| DE50 | Run tests/test_explorer_ui.py through acceptance for archive integrity, paths, contents, partial failure, explicit consent and cancellation. |

Before release reproduce the original five-table case on an approved read-only profile, check app focus changes, Ctrl+C and paste into Notepad. No actual Oracle access in automation. ZIP order follows collection order, never dependency order. SQL remains for review only.

Roll back the patch as a unit including generated editions, version and integrity manifest. No settings migration, database change or additional host permission.

# Windows / Oracle acceptance (NOT RUN in authoring environment)

Record environment, exact version, actual result, evidence, date and reviewer for every gate. Do not use a development mock as native acceptance.

| ID | Required case | Expected |
|---|---|---|
| W01 | Restore/build solution, NuGet audit, `Test-Desktop.ps1` | zero errors/unresolved warnings, audit clean, all required tests pass |
| W02 | Launch with Runtime available, missing Runtime, assets missing | valid start or safe explanatory error; no localhost listener |
| W03 | Double launch / close during init, native dialog, read | one instance, cancel/wait, no orphan process or extra connection |
| W04 | Attempt external URL, iframe, popup, scheme, permissions, malformed/oversized message, wrong source, unknown command, repeated request | denied, no Oracle command; stale reply ignored; file save explicitly chosen |
| W05 | Import XLSX/CSV/TSV, templates, SQL download/copy, clipboard, keyboard, 1280×720 and 100/125/150% DPI | preserve leading zeros, existing SQL and safety semantics; no overflow/clipping |
| W06 | Approved policy bundle with enterprise enabled, missing/invalid/duplicate config, execution profile, PROD, policy change | deny; no prompt against unapproved or changed target; no policy downgrade |
| O01 | Isolated DEV approved read-only account, wrong password, wrong service/identity, no retry | valid only if identity verified; actionable ORA code and no secret |
| O02 | NNE/TCPS separately, grants missing, query restrictions | fail closed; verified encryption, fixed bound queries, explicit view permission |
| O03 | Profile switching and cancel during Oracle query | no stale data, closes read-only connection; cancellation is not a rollback claim |
| O04 | Journal UNKNOWN in prior folder and new release | original journal intact; all Direct Execution/Commit still unavailable |
| W08 | From CMD and PowerShell, run Build-And-Run.cmd, Start-Desktop.cmd, Build-Desktop.cmd, Test-Desktop.cmd; verify launch only for run commands and non-zero exit on failure | no lost -Run argument; no stale binary launched on build failure |
| W09 | Toggle rail/dock, drag/keyboard resize, navigate and reopen, maximize and close, restart after monitor change, corrupt preference file | state persists safely, no sensitive fields, window visible, invalid preferences ignored |
| W10 | Search/select approved profiles, verify identity, cancel and refresh, policy changes | no silent profile changes, stale results cleared; no mutation route |
| W07 | Self-contained publish on clean Windows x64 VM without SDK/Python, Runtime missing/present | explicit prerequisite handling; no leaked settings, signed installer not yet approved |
| W11 | Native settings validation, draft BOM/invalid/oversized/duplicate JSON, valid draft, absent profiles | safe code/count, no policy mutation or Oracle connection |
| W12 | Native Tools menu launches all three offline tools, cancelled password prompt, About | correct bundled files, no password persistence, correct RC status |
| W13 | `Test-Portable.ps1`; publish, ZIP extraction/hash, tampered/missing/extra files, duplicate/traversal manifest paths, rerun on existing output | reject bad manifest/contents, no overwrite, no real settings/journal in distribution |
| W14 | Check trusted Authenticode certificate, installer upgrade/rollback and clean VM test | mandatory for Stable; currently BLOCKED |

The supplied Oracle SQL probe (`tests/oracle/phase6a_readonly_probe.sql`) is for DBA review and isolated read-only verification. Real transaction, commit, failure injection, enterprise IdP, audit receipts, Transaction Guard and reviewer separation remain independent blocked gates. Never run against PROD.

## RC3 additional checks (NOT RUN)

| ID | Case | Expected |
|---|---|---|
| S01 | Connect once, select 3 objects, change structure tab, page catalog, search routine | Only one password prompt; each request verifies actual DB and uses separate read-only connection |
| S02 | Disconnect; switch profile; refresh profile list; close/reopen app | Credential lease and old metadata cleared; reconnect required |
| S03 | Change profile host/user or policy while connected; revoke access | Changed/unauthorized target rejected before credential reuse; no automatic retry |
| S04 | Wait 15 minutes without successful query; exercise 2-hour absolute deadline using synthetic tests | No new requests use expired credential; workspace returns to disconnected |
| S05 | Wrong password, cancel password dialog, Oracle failure, timeout, cancel a query, rapid search during cancellation | No silent reauthentication; no stale data; transient BUSY does not force reconnect; no automatic retry |
| S06 | Close window/renderer reload or failure while query runs | Lease disposed, request cancelled; no stale result or secret in renderer/disk |
| S07 | Dedicated object page, routine-to-mapping workflow, resize split with mouse/keyboard, 900/1280/1440 widths, 100/125/150% DPI | No clipped buttons, columns keep identifiers unbroken, independent table scrolling, light contrast, existing mapping preserved |
| S08 | Native secure memory inspection by approved security reviewer (synthetic credentials only) | No secret in WebView message, logs, settings, environment or publish files; transient managed strings acknowledged |

## RC4 AI Context Export acceptance (pending Windows/Oracle)
- A01: Connect approved DEV read-only Profile; add multiple real objects across pages, pair package/body, discover authorized related objects; verify exact names/types, same owner, and no duplicate objects.
- A02: Collect table with >100 columns or package with >100 source lines, compare first/last and total with SQL Developer; confirm unavailable/truncated sections and view/constraint preview limitations are explicit.
- A03: Test customized metadata-view Profile; source remains unavailable and arguments obey configured policy. No arbitrary SQL, DBA or actual business data read requests.
- A04: Verify no download before review confirmation. Native Save dialog for .md/.zip/.json/.sql; cancel, save, verify archive extracts, entries match preview, SQL all comments. Verify untrusted/non-blob download restrictions still work. Clipboard and 100/125/150% DPI.
- A05: Test using synthetic hardcoded secret in approved test source; export disabled; remove section and recollect. No actual secrets in test fixture. Review scanner limitations.
- A06: Profile refresh/change, disconnect, expiry and cancellation clear/invalidate pending data and preview; do not reuse after login. Verify password not sent to WebView, no new commands, no external network or files unless explicitly saved.
- A07: 20 objects / 200 requests / 30 pages / 2 MiB limits, clear incomplete coverage. Test realistic source size and compare responsiveness at 1440/1280/900 widths; no automatic retry.

## RC5 advanced tools (NOT RUN)
- V01: native draft manager new/edit/duplicate/remove/import/export; confirm `profile-drafts.json` disabled, approved profiles/policy/journal hashes unchanged, same-ID import skips, invalid JSON/oversize safe, export extension restricted, unsaved form prompt, keyboard/focus and 100/125/150% DPI. No real credentials.
- V02: actual Oracle 19c selected table/view/index/package/spec/body/sequence/trigger/type DDL compared to SQL Developer, own-schema vs other-schema privilege, ORA-31603, capped large CLOB, custom metadata views blocked, cancel, export/clipboard confirmation and no auto execute.
- V03: approved DEV same-owner FK with multi-column key, incoming/outgoing and empty cases, paging. No cross-owner relations. Compare against DBA-approved dictionary result.
- V04: favorites/recent lookup and clear on reconnect, complete single-page compare, multi-page AI compare, package/header exact-row comparison and skipped unavailable sections.
- V05: AI ZIP per-object reference SQL comments; optional raw DDL only when selected/collected/reviewed, manifest labels and safe file paths; saved classification-only preference. Verify heuristic scanner and no external upload.
- V06: publish refuses draft JSON, no profile/policy/password/journal leak; Windows native save and runtime; all previous release gates remain.

## RC6 additional acceptance (NOT RUN on Windows)
- C61: With synthetic approved profiles and complete test policy bundle, import one new enabled read-only ID into empty/existing config; verify original profile entries and all policies retained, backup exact bytes, no overwrite on duplicate/invalid/disabled/execution profiles. Verify no auto-connect; test error paths (read-only folder, concurrent external edit, denied enterprise policy). Stop other editors for import.
- C62: New native settings command, confirmation default No, cancellation leaves configuration unchanged. Existing credential lease clears before import; refresh and reconnect. Actual DBA approval must be verified outside ODMS.
- C63: Enable bookmarks only on an approved workstation; restart, reconnect to same profile, re-search names through current permission checks; modified profile must not show old entries. Clear all while disconnected, confirm persistent storage empty. Recent history must remain session-only.
- C64: Open source/DDL in SQL editor, edit, search, wrap, compare, restore, cancel, copy/save after review; disconnect/expiry clears editor even when open. No execution route or SQL autosave; test large source, line cap, 100/125/150% DPI.
- C65: Create/load/overwrite/delete multiple named AI sets, restart to verify persistence; inspect WebView2 preferences for categories/name only and old format compatibility. Changing template invalidates preview/ack.
- C66: Windows build with warnings-as-errors, .NET policy suites, HTTP smoke, NuGet audit, publish portable, validate manifest/extract, clean VM and signing/installer requirements still apply.

## RC10 additional gate

Run the [Unified Workspace walkthroughs](RELEASE_GATE_v3.1.0-rc.10.md) with existing
settings and a clean test user. Confirm the close prompt defaults to No, dismissal
leaves the session intact and confirmed close still cancels outstanding requests.

## RC11 SQL Generator v5

Run the [seven SQL Generator scenarios](RELEASE_GATE_v3.1.0-rc.11.md) after the RC10 walkthroughs. Record the About version, build revision, WebView2 runtime and display scale with the outcome. Do not execute generated SQL.

## RC12 date and grid regression

Run the [D101–D112 checks](RELEASE_GATE_v3.1.0-rc.12.md). Record display scaling, WebView2 version and the build revision. Confirm ISO offset handling, pinned columns and 54-row validation scope with synthetic values only.

## RC13 · Unified Workspace v6

Run the [ten RC13 acceptance cases](RELEASE_GATE_v3.1.0-rc.13.md) in addition to the previous gates. Record the About build revision, Windows and WebView2 versions, scaling, outcomes and redacted failures. Use approved synthetic fixtures only.

## RC14 · Explorer and clipboard

Run the [RC14 checks](RELEASE_GATE_v3.1.0-rc.14.md) alongside previous gates. Include permitted and denied clipboard read paths using synthetic data and record the build revision.

## RC15 · Batch Studio v7

Complete [all 15 scenarios](RELEASE_GATE_v3.1.0-rc.15.md) on the exact PR Build. Record native visual checks separately from Chromium mock runs.

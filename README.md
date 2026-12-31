# Oracle Data Maintenance Studio · v3.1.0-rc.28.7

Windows Desktop **unsigned release candidate**, based on the verified dev.1 full source plus Hotfix 1, dev.2 and RC1–RC7 changes. This is source, not an approved Stable or production release. The previous dev.1 build/start was reported successful; RC Windows and Oracle verification are still required. Direct Execution/Commit remain disabled in both hosts.

RC28.7 · Final Stabilization。產生 SQL 前會檢查 NUMBER 精度、固定長度字元鍵及來源映射。批次草稿、分頁偏好、人工紀錄與授權失效均納入回歸。首次選 F，確認功能一致性、已核准環境與剪貼簿讀回。同一提交的兩套核准環境各自達標時列為 APPROVED VARIANT。剪貼簿保護略過仍列 NOT RUN，若只有本機讀回被保護，請以同一 Windows 帳戶和固定版 CMD 選 B 獨立補驗。無須降級系統 WebView2。在「工具與說明 → Phase 2J 走查」核對 200 項。核對正式基準的來源及完整性，逐一驗證 6 個 WebUI 與 8 個原生場景。比較與快照保留 RC19，其餘 5 個 WebUI 場景沿用 RC28.2。原生畫面依 20 組精確環境基準判定。維持 3% 門檻。環境差異保留供覆核，未知環境不得放行。詳見[驗收與回退說明](docs/RELEASE_GATE_v3.1.0-rc.28.7.md)。

RC28 · 從連線管理新增草稿、匯入核准設定或切換最多三個獨立的唯讀工作區。「工具與說明」收納偏好設定、核准 View、驗收、診斷、指南與更新歷史。跨區比較限兩端授權及確認的完整中繼資料。

Desktop 上方選擇 **工作區工具** 開啟方案 C，按 **2I.101–200** 進入 v19 的 200 項走查，或按 **2I 走查** 使用舊版清單。演練和實際文件分開，按返回工作區可沿用原有工具。工作階段副本不寫入磁碟。

## Automated acceptance (RC28.7)

Run `ODMS-Auto-Acceptance.cmd` from the reviewed checkout. See [Phase 2J gates](docs/RELEASE_GATE_v3.1.0-rc.28.7.md) for prerequisites, evidence and manual exceptions.

The pinned RC28.7 launcher includes a compact push CI reference. In a checkout, the runner can use a local reference or an authenticated GitHub CLI. Set ODMS_CI_FETCH=0 to disable online CI lookup. Manual observations never change approval status.

## Batch Studio v7 (RC15)

Open a loaded package member in Database Explorer, check the signature and apply it to the batch. Review input mappings, then choose result collection or an explicit business rule. Paste results in 結果分析 for local review. This does not execute SQL. See [RC15 scenarios and limits](docs/RELEASE_GATE_v3.1.0-rc.15.md).

## Clipboard import and Explorer detail tabs (RC14)

In Desktop batch step 1, choose whether the first row is a header and press Ctrl + V outside an editor. Existing data requires a choice. The clipboard button falls back to manual paste when unavailable. See [RC14 checks and limits](docs/RELEASE_GATE_v3.1.0-rc.14.md).

## Unified Workspace v6 (RC13)

Desktop separates connection, routine mapping and approved queries. Capture a structure or source in Database Explorer for session-only comparison. Review exports before saving. Batch preview adapts to the current step. See the [RC13 acceptance checks](docs/RELEASE_GATE_v3.1.0-rc.13.md).

## SQL Generator (RC12)

Desktop now checks fractional seconds against timestamp metadata. Use 日期轉換 to review selected rows before applying UTC conversions. Excess nonzero digits block output. See the [date and grid checks](docs/RELEASE_GATE_v3.1.0-rc.12.md).

## SQL Generator (RC11)

Desktop adds a fixed two-line grid, per-mode layouts, mapping, paged validation and linked SQL preview. See the [seven walkthroughs and limits](docs/RELEASE_GATE_v3.1.0-rc.11.md). All output requires review.

## Unified Workspace (RC10)

Desktop adds a local SQL Generator, draft editor, shared navigation and Explorer
actions. Use Ctrl+K for commands, F8 for focus mode, and Ctrl+Enter in Generator.
For quick templates paste four Excel columns, or right-click a table in the
verified Explorer to map metadata. Scripts are local drafts for manual review.
See the [three walkthroughs, coverage and limitations](docs/RELEASE_GATE_v3.1.0-rc.10.md).

## Version and update history (RC7)

Open the header version button in any edition or Help → About ODMS in Desktop.
The Desktop rail also opens searchable release notes. Copy includes only product,
edition, version, build identification and safety mode. If clipboard access fails,
use Ctrl+C in the selected text. No external release feed or new bridge command.

Version.props is the RC version source for both .NET hosts, packaging and the web
generator. Keep the newest released heading in CHANGELOG.md in sync, regenerate
all editions, verify them and update the source manifest last. Desktop/Connector
show the first 12 Git SHA characters from SDK assembly metadata, or unavailable
when built without revision metadata. This identifies the checkout, not uncommitted
edits. Standalone Offline uses a deterministic 12-hex content ID (SHA-256 of the
rendered UTF-8 HTML with the build placeholder before substitution). This avoids
a self-referential Git hash. It is not a signature or the portable file checksum.
Independent bundled utilities keep their own versions.

Desktop opens the batch home with an empty workspace. Use Ctrl+K to find commands.
The four batch steps share selection, mappings, review, and output. The layout toggle
uses the existing dock preference. Narrow windows stack the panels. Settings and
Tools in the Windows menu continue to own profile files and external utilities.

Desktop Database Explorer uses the existing verified session. Expand a schema and type, or use Ctrl+Shift+F to search loaded schemas. Ctrl+F searches loaded source and Ctrl+G jumps to a line. Tabs and stars are session-only. The classic browser remains available.

See docs/RELEASE_GATE_v3.1.0-rc.28.7.md for additional checks.

## Before updating an existing checkout

Close Desktop and Connector. **Before pulling**, privately back up any local
`Connector/execution-profiles.json` and `ODMS.v12.suo` outside the checkout.
Git may remove previously tracked copies when updating. Preserve approved
settings, policies and journal separately. Never clear UNKNOWN records.
The extra profile is not the Connector input. Do not activate it or rename
it to profiles.json. Ask the owner to review historical exposure privately.
Untracking files does not remove older Git objects.

## Clean clone (Windows Desktop development)

Requirements: Windows, .NET 10 SDK, Microsoft Edge WebView2 Evergreen Runtime, normal user rights. No Python needed to build the checked-in assets. NuGet restore requires access to the approved package source.

1. Clone the repository and open the directory containing `ODMS.sln`. Use a clean checkout without overlaying an upgrade ZIP.
2. Double-click `Build-And-Run.cmd` (build then launch). Alternatively run `Build-Desktop.cmd` (build only), `Start-Desktop.cmd` (launch existing Debug build, requires SDK), `Test-Desktop.cmd` (tests only) or `Publish-Desktop.cmd` (publish). The .cmd build wrappers explicitly use `powershell.exe -NoProfile -File`; they do not bypass Windows execution policy. If launching from CMD manually, use `powershell.exe -NoProfile -File .\tools\Build-Desktop.ps1 -Run`. In PowerShell at the root:

```powershell
.\tools\Build-Desktop.ps1 -Run
```

`Build-Desktop.ps1` without `-Run` only compiles; `Test-Desktop.ps1` runs tests and never opens the Desktop. Launch and regression testing are separate commands. After a successful Debug build, you may run only the Desktop with the last command below.

Equivalent:

```powershell
dotnet restore ODMS.sln
dotnet build ODMS.sln --no-restore -warnaserror
dotnet run --project src/ODMS.Desktop/ODMS.Desktop.csproj --no-build --no-restore
```

The development binary is normally `src/ODMS.Desktop/bin/Debug/net10.0-windows/ODMS.Desktop.exe`. Do not use a stale binary if build fails. No localhost server or Connector launcher is needed for Desktop. An absent runtime or asset failure is reported in the native shell; use Offline Edition if necessary.

## Historical RC5 upgrade only

For the original RC6 upgrade ZIP only, back up the verified RC5 installation
and approved settings first. Apply only to that RC5 root, never to v2.x,
a new clone or a newer checkout. Do not mix old binaries with current sources.

## Legacy Connector (optional)

After a Debug build, use `Connector/Start-Connector.ps1` only with approved
DEV/UAT settings at `Connector/profiles.json`. Keep the local launch URL
private. For synthetic smoke testing use `Connector/Test-Connector.ps1`
without switches. Desktop and Offline need no HTTP host.

## Offline mode

Open `ODMS_Offline.html` directly. Import Excel/CSV/TSV or paste data, select rows, map parameters, validate, preview and export SQL, import/export templates, generate Pre/Post-check SQL, compare snapshots and parse script evidence. SQL is not executed by this HTML. Do not use generated SQL against a database without review and authorization; rollback cannot undo internal COMMIT/DDL/autonomous transactions. This artifact has no API/bridge activation and CSP `connect-src 'none'`. The standalone Profile Generator and Journal Viewer are also included.

## Desktop configuration and credentials

Desktop reads an administrator-approved configuration bundle from `%LOCALAPPDATA%\ODMS` (native menu 設定 → 開啟設定資料夾). With no profiles file, the workspace still works offline. Use the existing profile generator or the **disabled fictional** example in `examples/profiles.example.json` for structure; the actual enabled profiles and policies must be approved by the DBA. Do not copy binaries or password environment values from the old version.

- Stop the old Connector before migration; preserve the original configuration, including `profiles.json`, `execution-policy.json`, `commit-policy.json`, `governance-policy.json`, `enterprise-policy.json` and `execution-journal/` in their original protected location. If using Desktop on an authorized local-read-only workstation, copy the entire approved policy configuration to the new directory under administrator guidance, not just profiles.json. Never omit or disable an enterprise policy to bypass authorization. Existing journal records stay in their protected location; Desktop does not perform or reconcile transactions. Keep a record of that location for any future write engine.
- Desktop reloads and validates all configuration files per operation; no saved Oracle credentials, arbitrary SQL, client-supplied endpoint, or process environment password fallback. Desktop excludes execution profiles and refuses any configured enterprise-enabled policy until native enterprise identity is implemented. Enterprise-enabled environments must remain on their approved legacy read-only workflow; this source is not a replacement authorization system.
- In Desktop, choose 資料庫連線 → profile → 連線. Enter the password once in the native WPF dialog. A successful identity-verified test creates a native-only credential lease for the unchanged approved profile. Each subsequent query still opens and disposes a separate read-only Oracle connection and verifies identity/encryption/policy. The new read-only Connection Manager filters and summarizes approved profiles, displays busy/empty/error states and supports existing diagnostics and cancellation. The native Settings menu validates the current complete policy bundle and checks a selected draft JSON without importing it. Draft validation checks format and profile rules only, not authorization or Oracle connectivity. Use Tools > Connection Profile Generator to create drafts, and the administrator-approved workflow to activate them. No approved profile/policy mutation is offered. The native lease expires after 15 minutes of inactivity or 2 hours absolute (no extension past the absolute limit for new queries). Disconnect, profile change/refresh, failed requests, renderer reload/failure and application exit discard the lease. Diagnostics uses a separate one-time prompt and does not establish a session. No persistent credential store is implemented. Passwords never enter the WebView or command line; managed password strings necessarily exist briefly in process memory and cannot be guaranteed zeroized. Do not debug/dump process memory with real credentials.
- Every request revalidates profile, Oracle identity, required NNE/TCPS and read-only transaction. DEV/UAT only according to the existing policy, PROD rejected. Oracle grants must be genuinely least privilege; local configuration and read-only SQL are not a substitute for DB security. Use an isolated test DB first.
- Native download prompts for a target file. File import/drop and template workflow reuse existing browser file controls. Do not save sensitive data in templates/fixed values without explicit authorization.
- WebView2 data directory is `%LOCALAPPDATA%\ODMS\WebView2`; no deliberate app persistence of employee data. OS/browser crash dumps, user exports and temporary files are outside that guarantee.

## Developer layout

```
ODMS.sln
src/ODMS.Desktop/        WPF shell, native credentials, restricted message bridge
src/ODMS.Application/    typed shared read operations, Desktop policy adapter
src/ODMS.Infrastructure/ Oracle, profiles, legacy governance/audit/execution source
src/ODMS.WebUI/          HTML template, CSS, classic JS modules, generated Desktop assets
Connector/              legacy HTTP development/regression host (not used by Desktop)
tests/                  existing and new tests, synthetic fixtures and Oracle probe
tools/                  build, test, publish, web bundler
examples/               disabled fictional configuration
ODMS_Offline.html        generated single-file offline application
```

One source of truth: change `src/ODMS.WebUI/index.template.html`, `styles/` or `modules/`, then run `python tools/build-webui.py` (Python 3, stdlib only). Generated files are included for a no-Python build. `python tools/build-webui.py --check` detects stale artifacts. The modules remain classic scripts with shared state. Desktop now has independent Data / Mapping / Policy views, a resizable result dock with SQL / Validation / Evidence tabs, keyboard navigation, rail/dock collapse and non-sensitive layout persistence. Full ES module isolation and typed frontend state remain future D2 work. Native window bounds and maximized state are kept in `%LOCALAPPDATA%\ODMS\desktop-window.json`; restore is clamped to the primary work area. WebView2 localStorage stores non-sensitive layout choices, named AI classification preferences, and explicitly opted-in object-name bookmarks scoped by a profile configuration hash. Never persist actual data rows, SQL/source, passwords or tokens; bookmark names and user-entered template names may be confidential.

The Desktop bridge has an explicit eight-command read-only allowlist, request ID, 64 KiB request/8 MiB response cap, one active operation, cancellation/deadline, source validation and no generic host objects. WebView2 uses a virtual local host, local assets and no HTTP API. Desktop CSP uses external local scripts; Offline script uses a hash. Styles retain inline compatibility for existing code. This is a defense-in-depth design for a trusted local workstation, not a sandbox against the same Windows user or administrator.

## Source integrity (Python 3.10+ and Git)

Run `python tools/source-integrity.py --check` from the repository root.
The manifest covers every tracked working file except the root manifest
itself, sorted by path. Stage new files and removals first. Untracked files
are outside the scope. Tracked local settings, build debris and conflict
markers fail the check. Git stores text as LF. CMD checkouts use CRLF,
converted to LF only for source checks. Other files are hashed as read.
After reviewing an intentional change run `python tools/source-integrity.py --write`, stage SHA256SUMS.txt and check again. Do not blindly regenerate
to suppress a failure. This check is not publisher authentication.
Portable manifests use exact packaged bytes with no conversion.

## Regression testing

```powershell
python tools/build-webui.py --check
python tests/test_baseline.py
python -m pip install -r tests/acceptance/requirements.txt
python -m playwright install chromium
.\tools\Test-Desktop.ps1
```

OpenSSL is needed for signature tests. The suite validates generated assets, .NET policy tests, legacy HTTP smoke and UI mock regressions. It does NOT certify the native WebView2 bridge, real Oracle, actual policy ACLs or enterprise security. See `docs/TEST_REPORT_v3.1.0-rc.6.md` and `docs/WINDOWS_ACCEPTANCE.md` for required manual/DB steps.

## Release candidate publish (after build and tests)

```powershell
.\tools\Publish-Desktop.ps1
```

Or double-click `Publish-Desktop.cmd`. Generates an unsigned self-contained Windows x64 folder, ZIP and outer ZIP SHA-256 file under `artifacts/ODMS_Desktop_3.1.0-rc.28.7_win-x64*`. Uses a new staging directory, rejects sensitive/unexpected configuration files, checks the published UI and verifies the manifest before and after ZIP extraction. Existing outputs are not overwritten. On failure a staging folder may remain for inspection; archive or remove only that failed staging folder after closing the publisher. No Python or SDK is needed on the target machine, but WebView2 Evergreen Runtime is required. Extract the complete ZIP and launch `ODMS.Desktop.exe`; verify the ZIP hash against a trusted separately obtained value before extraction. `Verify-Portable.ps1` checks the extracted folder, not the identity of its publisher. No actual EXE or signed installer is delivered in the source patch.

The native Tools menu opens packaged offline HTML in the Windows default browser. The About menu identifies the RC and safety limits. On Windows, run `Test-Desktop.cmd` (includes synthetic portable tamper/missing/extra/path tests) and the manual acceptance matrix. See `docs/RELEASE_GATE_v3.1.0-rc.6.md` for promotion criteria. Stable promotion, signing, installer and enterprise/write capability are separate gates, not enabled by publishing an RC.

## Rollback

Close Desktop, preserve configuration/log evidence and use the previous verified read-only source/binary separately if necessary. Do not overwrite policy/journal or use old binaries to re-enable writes. The ZIP excludes actual profiles, private keys, runtime secrets, journals, build outputs, and obsolete duplicated studio HTML. No deletion from the old folder is required. See `docs/MIGRATION.md` and the new HTML plan.

## Object Explorer (RC2, Desktop only)

Use the left rail or toolbar **Object Explorer / 物件瀏覽**, select an approved Profile and test the connection. Jump to the explorer, select Schema and search. All types (including subobjects) are listed from the authorized `SYS.ALL_OBJECTS` catalog with 100-row pages; no arbitrary SQL or table-data access. Use type shortcuts, Enter to search, refresh, previous/next, clear filters or cancel. Click an object for its type-specific structure, local section filter, copy qualified name, copy current page or explicitly export current page as JSON. Package / Procedure / Function can jump to the existing approved routine search and mapping workflow. Source is paginated, read-only, not persisted, and unavailable when filtered routine metadata views are configured. The explorer now occupies a dedicated full-width workspace, not the connection dialog; adjust the list width by dragging the separator or using arrow keys. Subsequent DB operations reuse the short-lived native credential lease and re-verify the identity. Use 中斷連線 or switch/refresh profiles to clear it.

See `docs/OBJECT_EXPLORER_RC2.md` for coverage, security restrictions, Oracle test matrix and external design references. This is an unsigned release candidate, not a Stable release. The old Connector remains compatible with its original 11-type catalog, not the new Desktop metadata commands.

## RC4 — AI Context Export
Use Object Explorer to add selected objects to AI Context, select metadata and request presets, collect and review, then copy or save Markdown, JSON, comment-only SQL or ZIP. Only approved read-only metadata is collected; no actual business rows or external AI service. See `docs/AI_CONTEXT_RC4.md` for usage, collection limits, security caveats and Windows acceptance.

## RC5 — Advanced developer tools
- Native Settings > Connection Profile Manager (drafts): create, edit, duplicate, remove, import, copy existing approved profiles into disabled drafts, validate individual candidate fields and export `.draft.json`. Storage is `%LOCALAPPDATA%\ODMS\profile-drafts.json`; no automatic promotion or policy changes. For activation follow the DBA-approved configuration workflow.
- Object Explorer: DDL tab uses Oracle DBMS_METADATA for supported named objects, with a bounded result and no partial SQL. Oracle privileges are authoritative; no role escalation. Copy and save DDL only after review. Same-schema foreign key relationships, session-only favorites/recent objects, and exact single-page metadata comparisons.
- AI Context: optional DDL/relationships, saved section-selection preference, bounded comparison of two fully collected objects, per-object comment-only reference SQL plus optional raw DDL in `ddl/`, and a manifest. No SQL is executed. Review the complete preview before export; do not share internal definitions without approval.
- See `docs/ADVANCED_TOOLS_RC5.md` and `docs/RELEASE_GATE_v3.1.0-rc.5.md` for remaining limitations and required validation.

## RC6 — connection and developer workflow
- Native Settings > Import approved new Profile: select an administrator-reviewed enabled JSON file (new IDs only), inspect the account/target summary, confirm and import. Revalidate the merged set and all existing policies; refuse disabled drafts, duplicate IDs/password-envs, or execution profiles. If replacing an existing configuration document, preserve original bytes in `profiles.<guid>.backup.json`. Stop all other configuration editors; no distributed or cross-process approval/locking guarantee. Do not remove any policies. Refresh profiles and connect again.
- Object Explorer: opt in to Remember favorites to store owner/name/type/subobject only under a configuration fingerprint. Reconnect to the same profile to load; changing the profile configuration hides old entries. Opening a bookmark re-searches the authorized catalog, never trusts a saved object ID. Clear all saved bookmarks from the Object Explorer header, even offline. Recent objects remain session-only.
- SQL Editor: local text scratchpad or open current source/DDL. Find next, wrap, restore original, bounded line difference, copy/save after review. Clears on disconnect, timeout or close; no SQL execution or autosave. Object comparison has a side-by-side exact-row view; not cross-profile schema comparison or semantic diff.
- AI Context > My export templates: save/load/delete up to 20 named category sets. Do not use secret names. No stored task prompts, selected objects or data; preview/review gate remains mandatory. Existing one-set preference remains compatible.
- See `docs/PRODUCTIVITY_RC6.md`, `docs/RELEASE_GATE_v3.1.0-rc.6.md`, and `docs/TEST_REPORT_v3.1.0-rc.6.md`.

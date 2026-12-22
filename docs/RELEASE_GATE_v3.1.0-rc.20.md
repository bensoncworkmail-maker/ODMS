# ODMS v3.1.0-rc.20 · Phase 2E

Draft PR #3. No publication or merge. Reviewed prototype v9 SHA-256
`42e7962b2c9f3556f9d7c11d4d555ad0055a6f9df688b51f3f33451a63eb2380`.

Run ODMS-Auto-Acceptance.cmd from the matching checkout. Choose F for a full run.
R retries failed components only. See [RC19 gates](RELEASE_GATE_v3.1.0-rc.19.md)
for prerequisites, screen profiles and review conditions. Use synthetic inputs.
The prototype's simulated host, sample data, environment controls and lab remain
isolated in tests and the report. Production keeps the approved profile and identity
gates, existing template formats, confirmation prompts and the real shell.

| Case | Workspace and evidence |
|---|---|
|2E.1|Switch density and check focus and contrast.|
|2E.2|Search the template library, filter and preview. SQL and text use local JSON. Procedure templates retain their separate loader and reset confirmations.|
|2E.3|Toggle the object pane and use Ctrl+Shift+F. Check history, long names, duplicate names and schema tooltips.|
|2E.4|Switch SQL drafts and generator tabs. Exercise pins, context menus, copies, close confirmation and unsaved data. Explorer holds a single live view per object and supports reopening.|
|2E.5|Collapse the target and verify it releases the upper splitter. Reopen and resize.|
|2E.6|Review 9 columns against 2. Block duplicate or missing required mappings. Cancel restores the paste buffer. Confirm and verify only mapped values appear in SQL.|
|2E.7|Pin columns, resize, select rows and filter mapped columns.|
|2E.8|Filter by package, type, favorite or recent selection on the current page. Use arrows and Enter. Lists are session-only.|
|2E.9|Follow Next after 200 routines. Each page repeats owner and identity checks and returns at most 200 entries. Offsets must be multiples of 200 from 0 through 10000. Refine the search at the bound. Concurrent DDL may change ordering.|
|2E.10|Review Parameters, Signature, Source, Dependencies and Usage. Structure access remains permission-limited. Verify the exact overload in the target environment.|
|2E.11|Cancel a pending search. Reconnect and retry after a failed identity check. Never retry execution automatically.|
|2E.12|Review mapping, cancel or accept using the existing reset confirmation. Direct execution stays disabled.|
|2E.13|Resize the library and reopen it. Only the numeric split is added to settings.|
|2E.14|Check 1184, 944, 740 and 390 pixels plus the existing viewport matrix.|
|2E.15|Check visual, desktop, policy and isolation suites. Offline and Connector use generated CSP hashes. No test may replace approved evidence automatically.|

Keep the RC19 Windows reference separate from prototype comparisons. A changed layout
requires visual review. Before stable release verify actual Oracle 19c server pagination,
physical scaling, clipboard, signing, installation, settings migration and rollback.
Revert the matching application and generated files together. No schema migration.

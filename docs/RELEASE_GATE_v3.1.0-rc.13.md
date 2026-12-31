# v3.1.0-rc.13 · Unified Workspace v6

Desktop acceptance remains pending on Windows with WebView2 and an authorized Oracle 19c DEV/UAT fixture. Use only synthetic data. No live DML, publication, SQL execution or commit. The prototype's environment simulator and demo failure switch belong in tests. The application keeps policy checks, actual native diagnostics, approval dialogs and existing advanced tools.

## D113–D150 traceability and ten checks

1. D113–D117, D123–D124. Open the connection dialog. A single approved profile is selected without connecting. With multiple profiles, search UAT or an ID and check the count and retained selection. Enable remember, verify and restart. Only a host-issued opaque bookmark scope can be saved by opt-in. No automatic sign-in. Uncheck to clear it.
2. D118–D122. In the mock host hold and cancel the request, then return TIMEOUT. Check the progress indicator, retry and verified identity. In Windows use the approved diagnostic fixture. Scroll advanced details at 150% scaling. Header, actions and focus must remain reachable.
3. D138–D140. With a draft or snapshot open, use the header menu to switch profiles. Cancel first, verify the existing session remains available. Confirm on a second attempt. Session metadata, results and comparisons clear. Local batch inputs remain. Verify the new database identity manually.
4. D125–D126. In Database Explorer browse a table, dependencies and package body, load more source, capture a snapshot and use 加入比較. Open 程序參數 for a callable object. The previous advanced object list remains available in comparison.
5. D127. Select an approved procedure and inspect overload and IN arguments. Confirm replacement of mapping, check target environment reset, match a source column and validate. Never execute the generated script.
6. D128. Open 核准 View 查詢. Check the unconnected and zero-view messages. With an approved fixture select the View, enter synthetic keys 1001 and 1002 on separate lines, acknowledge and query. Leaving clears the result. Verify duplicate keys and unacknowledged queries are blocked.
7. D129–D134. Save a reviewed DEV column snapshot before switching. Import it into the UAT comparison workspace, add a current snapshot, select A/B, compare, swap and filter by status. Verify added, removed and modified columns, history, removal and reset. A is compared to B by exact column name and the remaining metadata values. Saved files are sensitive and should only be handled locally with permission.
8. D135–D137. Compare two source snapshots or local synthetic SQL files. Search STATUS and select 只看差異. Check line numbers, preview filtered JSON and confirm before downloading. Only captured rows are compared. Check partial warnings. Alignment looks ahead 24 lines, so repeated lines or long insertions need manual review. Limits are 20 session snapshots, 2 million characters and 10,000 lines each, 8 MB per imported file and 30 history entries.
9. D141–D144. Start with no batch. Paste TSV with headers, import a file or load the sample. Verify selection, next step, automatic preview, manual split, resizing and reopening the saved layout.
10. D145–D150. In the batch sample change the second date to 2026-02-30. Verify validation blocks generation. Return to step 1, edit to 2026-02-28 with Enter and proceed through validation and the existing mapping and transaction review. Check generated SQL and invalidate it with a new edit. Try Escape, keyboard navigation, large type and a narrow window.

## Required regression

Run the Desktop Development workflow including asset integrity, solution build, policy and UI suites and transitive audit. Run the previous Windows gates for settings, SQL Generator, native file handling, credential prompts, disconnect and expiry. Chromium with a mock bridge does not certify native behavior. Legacy Connector and Offline retain their own workflows.

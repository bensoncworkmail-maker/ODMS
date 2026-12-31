# Desktop workspace RC9

Keep the [RC8 gates](RELEASE_GATE_v3.1.0-rc.8.md) and [Windows acceptance](WINDOWS_ACCEPTANCE.md).
Use only synthetic data. No direct execution or commit. No new bridge permissions.

1. Upgrade a test installation with an existing layout, template and opt-in bookmark. Check rail width, results pane split ratio, bookmark scope and templates. A fresh start must not populate rows or connect automatically.
2. Load the sample from Home, select two rows, open Batch, review the mapping and policy, and validate. Check the review acknowledgements before generating a rollback script. Change a selection from Home and confirm previous output is cleared. Check single and split views and the result tab after a restart.
3. Try Ctrl+K, Enter and Escape, keyboard splitter arrows, narrow screen navigation, and Windows scaling at 100%, 125% and 150%. Check CSV comparison, pre/post SQL, logs and template actions. Use native Settings and Tools for policy files, Journal Viewer and offline utilities.
4. Open Database Development → Database Explorer, connect manually, open two tabs and search. Resize the tree, collapse and expand at 1440, 900 and 560 CSS pixels. Confirm full width when collapsed, retained source location, results and tabs, and restored tree width. Check classic structure comparison and AI review remain accessible. Disconnect to clear metadata.
5. Verify Offline and Legacy history, existing SQL generation and absence of Desktop-only UI. Run Windows CI. Native WebView2 and authorized Oracle checks remain pending until recorded by a tester.

6. Expand an uncached VIEW branch and check the inline loading indicator. Reopening the same pending branch must not repeat the request. Check retry after busy and cleanup on return or disconnect.

7. Open an uncached table, then a package body and another source page. Verify viewer progress during reads. Search across schemas and change the query while pending. Verify search feedback, no stale hits, and cleanup on return, failure and disconnect. Cached tabs need no spinner.

Rollback uses the previous matching Windows binaries and WebUI together. No settings migration or database change.

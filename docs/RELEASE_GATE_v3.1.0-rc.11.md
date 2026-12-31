# ODMS 3.1.0-rc.11 · SQL Generator v5

Run the [RC10 checks](RELEASE_GATE_v3.1.0-rc.10.md) and [native Windows checks](WINDOWS_ACCEPTANCE.md) as well. Use synthetic data. Review generated text only. Never execute it. The seven scenarios are workflows in Desktop, with no embedded test data. Offline and legacy retain their existing scope.

## Seven acceptance scenarios

1. **Empty assisted table (D71–D81)**. From an approved test table choose 產生 SQL. With 25 columns, verify a collapsed target summary, horizontal two-line headers, key/type/default labels, a neutral paste/drop prompt and no vertical grid scrollbar. Only quick template headers should insert placeholders. Switch modes to check the relative space for template, target and data.
2. **Excel paste (D82–D86)**. Paste synthetic tab-separated values with matching headers in a different order. Check the first-row checkbox before importing. Try CSV and XLSX too. Check leading zeros, Chinese, apostrophes, row counts, column search, divider drag, separate tab close and selection. Arrow keys navigate cells. Multiline paste opens import for replacement.
3. **Wide tables (D87–D90, D97, D100)**. Repeat at 5/25/50/100 columns with and without data, at 900, 1093, 1366 and 1440 CSS pixels and Windows 100/125/150% scaling. Drag a header edge, double-click it, auto-fit all, pin up to three columns, hide and reorder. Confirm SQL bindings stay unchanged. Reopen the same table and source header sequence to check widths. Narrow views suspend pins to leave scrolling space.
4. **Mapping (D91–D92, D96)**. Hide a column, search it and choose 定位. Check 只看已映射, then 欄位設定 → 按欄名配對. Verify optional/default omissions, mandatory INSERT/MERGE fields, composite keys, constants, types and manual overrides. Hidden columns still participate in SQL.
5. **Validation and editing (D93–D95)**. Import 26 rows with an invalid date on row 26. Generate and confirm empty output. Click the error to navigate to page two. Correct it and regenerate. Check duplicate keys, absent key and missing required mapping. Shift-click or drag a range on one page, fill it and test Ctrl+Z/Y. Undo covers grid data and mapping changes, up to 15 states per tab.
6. **Linked SQL (D99)**. Generate all selected rows using Ctrl+Enter. Click a source cell to highlight its statement. Click SQL or its row button to return. Recheck after formatting. Edit input and verify full export is blocked until regenerated.
7. **Layouts (D98)**. Switch Classic and Split, resize Classic dividers, toggle F8 focus, maximize and restore each panel. Return to each mode after restart to check retained layout. At narrow widths Split stacks. Confirm existing settings and older layout preferences are preserved.

## Boundaries

25 rows per page, 500 rows and 100 input columns per import. Auto-fit is bounded to 140–560 CSS pixels. Geometry only is saved for layouts and widths. Width keys use a SHA-256 digest of scope, target and ordered source headers where Web Crypto and storage are available. No clipboard data, SQL, raw names or credentials are written by these preferences. Clearing or replacing a grid is reversible in memory until history eviction or tab closure. Manually review template syntax, Oracle type conversions, defaults and predicate scope.

Automated coverage uses Chromium and a mock WebView2 bridge in tests/test_desktop_ui.py. Native WebView2, Windows scaling, clipboard and Oracle metadata require separate acceptance. Keep direct execution disabled and retain the CI security gates.

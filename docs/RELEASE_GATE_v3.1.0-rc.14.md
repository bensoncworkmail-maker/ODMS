# v3.1.0-rc.14 · Detail tabs and clipboard acceptance

Retain all previous RC gates. Use synthetic clipboard data and an approved read-only DEV fixture. No SQL execution or live writes.

1. **D151–D153**. In Database Explorer open a table. Verify Columns, Constraints, Indexes, Triggers, Properties, Dependencies, Dependents, Partitions, Subpartitions, Relationships and DDL where available. Hover for Chinese descriptions. Buttons, source tabs, loading notices and snapshot labels retain their existing language. Check horizontal scrolling at 150% scaling.
2. **D154–D158**. In batch step 1 leave the header option checked. In a non-editor area press Ctrl + V with the following TSV. Confirm two rows, exact text, a selected batch and an updated preview. Repeat through 貼上資料. If native clipboard access is blocked, paste manually into the focused editor and choose 匯入貼上資料. No permission changes are required.

```text
ID	VALUE
000323	12345678901234567890.000000001
000324	Example
```

3. **D159–D161**. Uncheck the first record. Paste again, cancel and verify selection. Append with matching headers, check existing selection and newly selected records. Reordered headings must block append. Paste a ragged CSV or unclosed quote and verify original input remains. Uncheck the header option and replace with a single row of TSV. Generated COL_1 and COL_2 should include the first row as data. Headerless append matches by position. Review mappings before generation.
4. **D162**. Undo and redo the latest paste. Verify prior selection, mapping and data are restored, with stale SQL invalidated. This is one in-memory step. Editing cells, clearing or importing a new file retires it. No data history is stored on disk.
5. **D163–D165**. Check SQL Generator paste with TSV, CSV, embedded line breaks and quoted commas, including its explicit import review. Keep its 500 × 100 limits and the separate batch limits of 20 MB, 10,000 rows, 200 columns and 1,000 selected per generation. Test Ctrl + V inside a field or open dialog without replacing the batch. Clipboard text preserves supplied characters, but cannot recover digits already lost in Excel.

Run the Desktop Development workflow and record Windows/WebView2 versions, native clipboard permission behavior and scaling. Mock clipboard and host tests do not certify native access. No native bridge changes, automatic clipboard polling or new persistent settings.

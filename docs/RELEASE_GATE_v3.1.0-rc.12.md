# ODMS 3.1.0-rc.12 · SQL Generator

Repeat the [RC11 scenarios](RELEASE_GATE_v3.1.0-rc.11.md) and [Windows acceptance](WINDOWS_ACCEPTANCE.md). Use synthetic fixtures only. Do not run generated statements. No data migration, new bridge commands, execution controls or settings changes.

## Date and timestamp review (D101–D108)

1. In an assisted test sheet map a key, DATE, TIMESTAMP(0), TIMESTAMP(6) and TIMESTAMP(9). Verify the scale from the type or DATA_SCALE. Plain Oracle TIMESTAMP defaults to six when no scale is supplied. Manual TIMESTAMP without table metadata accepts up to nine digits. Review the actual target before use.
2. Check SQL for 2026-12-01 00:00:00.000000000 and 2026-12-11 07:32:16.716921000 against TIMESTAMP(6). Expect .000000 and .716921 respectively. Change the latter to .716921001. Verify the row, column, input excerpt and format hint appear, full SQL is cleared and bulk conversion is blocked. Never discard nonzero digits automatically.
3. Check YYYY-MM-DD, YYYY-MM-DD HH:MM:SS and ISO extended forms with T. DATE accepts whole seconds only (excess zeros are safe). Test an invalid leap day, missing required values, nullable blanks with 空白轉 NULL enabled and disabled, duplicate keys, NUMBER syntax and apostrophes in VARCHAR2.
4. Paste 2026-01-01T01:30:00.123000000+08:00. Choose 日期轉換. Check the preview for 2025-12-31 17:30:00.123000. Confirm UTC only if the target uses UTC. Apply, undo, redo and regenerate. Verify unselected rows are unchanged. Z or ±HH:MM requires explicit consent. Time zone names, ambiguous -00:00 and Oracle zoned column types are outside this change. No session time zone is inferred.

## Grid and validation scope (D109–D112)

1. At Windows 100%, 125% and 150% scaling paste 54 rows × 20 columns. Pin the first column, scroll vertically and horizontally, check header alignment at the left and right ends and resize. Empty cells must stay blank with accessible row/column labels.
2. Place an invalid date beyond page one. With all rows selected check 首列預覽 1/54. Choose 產生 SQL and expect 完整驗證 54/54, the first error per failing row and no partial output. Click to jump, correct and regenerate. Verify subset counts by deselecting rows.
3. Verify the About dialog and update history show rc.12 with the expected build revision. Existing Windows settings and layouts should remain intact.

Automated evidence comes from generated Desktop assets in Chromium with a synthetic bridge. It covers generated text and UI behavior, not Oracle execution or native WebView2 rendering. For rollback close the app after preserving reviewed drafts and return to the preceding RC without changing profile files. RC11 does not handle fractional seconds.

Reference: [Oracle Database 19c SQL Language Reference, data types](https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/Data-Types.html).

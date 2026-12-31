# 3.1.0-rc.8 · Desktop Database Explorer

Retain all RC7 gates. Verify with synthetic metadata in an approved read-only DEV profile. Never paste confidential source into tickets.

1. Open Database Explorer from the rail. Verify the connection in the existing dialog and choose Database Explorer there. Confirm the profile label and loaded schemas. Expand an owner and type or use 所有物件 for uncommon types. Enter a name filter and press Enter, then expand the type again. Check paging with 101 objects.
2. Open the same name under different owners, and a package Spec and Body. Pin, switch, close and reopen. Check scroll position. The session retains up to 12 tabs and five closed tabs. Returning to the workspace keeps the existing editor, preferences, classic browser and AI review workflow.
3. Ctrl+Shift+F searches the loaded schema list or one schema. Check names, column names, source lines and exact status (INVALID). Each batch issues at most six sequential catalog requests, each up to 100 results. Use 下一批 until complete. Missing grants, truncated owner lists and filtered profiles limit coverage. Check cancellation by returning during a slow query.
4. Open a source hit beyond line 100. Check line number, page outline, wrapping, Ctrl+F (current page), Ctrl+G (line), and explicit copy of this page only. Compare against Oracle 19c SYS.ALL_SOURCE. Test restricted profiles with a custom procedures or arguments view. They must not expose raw source hits. Check query plans and timeouts on representative schemas before rollout.
5. Disconnect, expire or change profile. Check that tabs, favorites, results and source disappear. Reconnect and verify saved classic bookmarks and user settings remain. Explorer does not persist content or export to AI.
6. Check Windows WebView2 at 100% and 150% scaling. Verify Offline and Legacy history and existing SQL generation. No Explorer entry in either edition. Require Windows CI and native acceptance before release.

Rollback by returning to the prior Desktop binaries and matching WebUI as a unit. No database or settings migration.

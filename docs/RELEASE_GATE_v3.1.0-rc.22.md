# ODMS v3.1.0-rc.22 · Database Explorer

Draft PR #3. RC21 Phase 2F remains on hold. No merge or publication.
Approved v10 HTML SHA-256 `ec94a04a05bc3e0fd98d0ded4f8727afaa29780fd30837ba0520c8e1e5085e9a`.
Keep the production shell, real connection flow, approved object tree, dock, snapshots, AI review, and existing generator checks. The prototype’s static sample catalog and scenario launcher stay outside production.

## Acceptance

Run ODMS-Auto-Acceptance.cmd from this revision on Windows with F. Use R only after a failed run on the same clean revision. The existing [RC20 tests](RELEASE_GATE_v3.1.0-rc.20.md) still apply. The Explorer suite runs the built desktop scripts under Chromium with a simulated WebView bridge. The HTML report shows the actual suite result. The checklist below also requires manual verification of native input, permitted Oracle metadata and layout. No real Oracle calls from CI.

| IDs | Expected behavior |
|---|---|
| DE01–04 | Select TABLE Triggers, another table with no visible triggers, a package and another table. Keep the empty page. Restore the last explicitly chosen compatible section. For restricted profiles fall back to a returned section without synthesizing DDL. |
| DE05–07 | One reusable preview. Double click or Ctrl+Enter retains it. Pin prevents replacement and close. Existing tab rename, reorder and reopen remain. Limit 12. |
| DE08–10 | Rapid clicks discard outdated results. Alt+Left/Right restores navigation. Preferences are session-only unless explicitly persisted under odms.explorer.v10. No object names, content or connection details in this setting. |
| DE11–15 | Ctrl toggles. Shift selects a range of loaded visible nodes. Ctrl+Shift extends. Ctrl+A replaces with visible objects only. Escape clears selection. Focus and selection remain independent. |
| DE16–20 | Right click inside and outside selection, mixed types, arrows, Space and Shift+F10. Verify selection count, no reads when extending and no unrequested tabs. |
| DE21–23 | Copy qualified and short names. For DDL require collected status, one nonempty definition and no truncation. Copy complete source in bounded pages. Refuse missing or changed objects. |
| DE24–26 | Select columns, copy list, alias, TSV, key and types. Review bind templates locally. UPDATE, DELETE and MERGE use existing generator checks and editable column rules. Never execute SQL. |
| DE27–30 | Confirm single or combined SQL and inspect per-object ZIP, manifest and HTML summary. Include denied and oversized objects. Confirm partial download separately. Cancel while waiting and release a delayed response. |
| DE31–32 | Database filter uses Enter. Loaded-name filter supports contains, prefix, suffix, wildcard, type and status. Test selected-only and session favorites. |
| DE33–35 | Right click a member, navigate to spec/body, inspect the selected signature and copy usage. Review overload and mapping before applying. Outline slices may be incomplete. |
| DE36–38 | Compare two compatible objects. Inspect tables with no PK, disabled triggers or invalid dependents. Drill down and export TSV/CSV. Hover shows loaded metadata only. |
| DE39–40 | Verify expiry, cancellation and metadata isolation. Run test_explorer_ui.py, existing desktop and policy suites, 32-view matrix, native acceptance and CI. Check native layout and clipboard manually. |

## Limits and rollback

- Only existing identity-checked catalog and structure requests. No new bridge command, credentials, live execution, grant, schema change or automatic approval. DDL uses the existing FullSource, type and size gates. No removal of tablespaces or rewriting of schema identifiers. Related indexes/triggers are opt-in and limited to visible same-owner matches. Scripts are for review, not dependency-ordered deployments.
- Up to 100 objects per export and 8 Mi UTF-16 code units of DDL. Up to 50 tables per summary. Per-section cap of 5,000 rows and 2 Mi serialized code units. Unknown counts are displayed as unavailable. Invalid dependents are identified only among loaded nodes. Metadata may change between queries.
- Native ZIP saving adds only the exact ODMS_DDL.zip basename after the trusted origin and blob checks. Exercise cancellation and overwrite confirmation in the native Save dialog. Other archive names remain blocked.
- Revert the complete change including generated assets and integrity manifest together. Existing settings and execution policies need no migration. The new preference is ignored by RC20.

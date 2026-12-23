# ODMS 3.1.0-rc.22.2 · Clipboard & Export Reliability

[RC22.1 checks](RELEASE_GATE_v3.1.0-rc.22.1.md) still apply. RC21 stays paused. Draft PR #3 only.

| Scope | Checks |
| --- | --- |
| DE51–54 | Right-click five tables or copy the current definition. Desktop receives only references to complete DDL returned by authorized structure reads. Check plain Unicode readback on Windows, contention retries, refusal on expired/duplicate/unknown references, preview, retry, manual select and explicit partial consent. |
| DE55–57 | Check ODMS_DDL_yyyyMMdd_HHmmss.zip in local time. Retain the legacy archive and strictly formatted numeric collision suffixes, reject malformed dates, arbitrary ZIPs, paths and extra extensions. Keep the trusted blob and origin checks and overwrite prompt. |
| DE58–59 | Collection success does not indicate save completion. Verify the per-blob result for completion, cancellation, blocked filenames and interrupted downloads. A missing callback remains unconfirmed. |
| DE60 | Run the full Windows CMD (F). The WPF probe sends five synthetic references across the WebView2 bridge. It skips occupied clipboards and leaves test SQL on an empty clipboard. Avoid copying other content during acceptance. Policy tests exercise duplicate names. Browser tests use simulated host events. |

Only the foreground trusted window can write. Up to 100 definitions and 8 Mi characters are kept in memory per window, evicted on capacity pressure and invalidated on session clear. No host clipboard read in production. No new database command, credentials, settings migration or host permission grants. Do not log DDL, tickets or local paths.

For final workstation review, keep a previous ZIP, export twice, check cancel and overwrite behavior in the Windows Save dialog, then paste the original five authorized definitions into Notepad. Do not execute SQL. Automated tests use no live Oracle session.

If native writes, session isolation or downloads regress, stop distribution and revert this entire change with the generated WebUI and integrity manifest. Restart the previous build to discard pending references. Preserve settings and exported files.

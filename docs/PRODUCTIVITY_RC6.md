# RC6 — Connection & Developer Workflow

## Root cause / affected components
RC5 `ProfileManagerWindow` only wrote disabled drafts. `DesktopReadService` loaded profiles and policy checks from disk with no native add flow. The Object Explorer kept bookmark rows and comparison snapshots in JavaScript memory only. `ai-context.js` saved one category selection under one key. The source/DDL preview was read-only without a separate editable workspace.

## Workflow
1. Settings > Connection Profile Manager (draft): create, validate and export a disabled draft. Submit to administrator/DBA; they must review all fields and return an enabled approved JSON using fresh ID(s). Settings > 匯入已核准新 Profile: choose that approved file, review the summary and explicitly confirm. Only new read IDs are supported; duplicates, disabled or execution profiles are rejected. Existing profiles are logically retained and the original file backed up. Do not import untrusted files or treat local confirmation as a signed approval. Existing formal-profile edits/disables/deletes still require the administrator's established configuration process.
2. Re-fetch Profiles, connect once. Bookmark current object then opt in to 記住收藏. Saved names can reveal internal schema information; use only where allowed. Clear all via Object Explorer header, even offline. Names are stored in WebView2 localStorage, keyed by SHA-256 of the approved profile configuration; not encrypted and not a security boundary. No raw object IDs, metadata rows, SQL/source or passwords are stored. No cross-profile reuse. Recent objects remain memory-only.
3. SQL 編輯器 opens a blank local text scratchpad on the connected explorer. Source/DDL tabs provide 在編輯器開啟 (current page or bounded DDL). Use find, wrap, compare original, restore, copy/save after review. Source is potentially partial; not a PL/SQL parser, semantic diff, or execution console. Large line differences capped explicitly. No autosave; disconnected/expired/closed editor clears.
4. Object Explorer Compare: baseline and target complete single-page rows; left/right show exact removed/added rows and counts. Multi-page AI Context comparison still exists. No cross-schema/profile comparison beyond already authorized same-connection object collection.
5. AI Context > 我的匯出範本: choose categories, enter a name, save, load or delete. Up to 20; same name overwrite requires confirmation. Stored only category keys and template name (do not include confidential names); old single preference preserved. No prompt or object collection persistence. Review gate and heuristic credential block still apply.

## Safety
No change to Oracle SQL, Infrastructure, execution/commit policies, session lease or Native Bridge command allowlist. Add-only profile importer reuses strict JSON and full policy validation, rejects IDs that conflict or are not approved for Desktop read mode, and uses same-directory staged write plus backup. External edit detection is best-effort, not a cross-process lock; stop other editors and retain proper directory ACLs. User confirmation cannot establish DBA identity. No production/enterprise bypass, credential vault, sample data, migration SQL execution, DDL expansion, installer or signing added.

## Design references
- DBeaver Bookmarks: https://dbeaver.com/docs/dbeaver/Bookmarks/
- DBeaver Simple Structure Compare: https://dbeaver.com/docs/dbeaver/Simple-Structure-Compare/
- DBeaver SQL Editor: https://dbeaver.com/docs/dbeaver/SQL-Editor/ (ODMS deliberately omits execution)
- Microsoft File.Replace: https://learn.microsoft.com/dotnet/api/system.io.file.replace

Light theme and existing components reused; 900/1280/1440px Chromium mock layout exercised. Native WPF and real WebView2 storage must be verified on Windows.

# RC2 Object Explorer / 物件與結構瀏覽

## Scope and root cause
Baseline: user-supplied ODMS.zip (dev.2) plus delivered RC1 overlay. The old `Db.Objects` fixes 11 types, hides subobjects, returns at most 200 rows; `Db.Columns` only covers 3 types. The old UI is embedded below connection and routine mapping, has no paging or comprehensive structure detail. Keep legacy APIs and all original Oracle execution, policy and parser code unchanged. New Desktop-only typed commands `catalog`, `structure` reuse `DesktopReadService` → `ReadOnlyOperations.Run` → `Db.Open`, `Db.Verify`, `Db.VerifyOwner`. `MetadataBrowser.cs` contains only fixed dictionary SELECTs with bound values, bounded pages and timeouts; no identifier interpolation from the caller, no DBMS_METADATA or arbitrary SQL. Object IDs are resolved in the verified session, not trusted from UI. `ALL_OBJECTS` only lists visible non-Oracle-maintained objects in selected approved schema. Schema discovery still uses the existing maximum 500 owners, and owner validation still supports the existing unquoted uppercase Schema naming rule.

## Coverage
| Type | Detail sections |
|---|---|
| TABLE | columns incl. bytes/chars, precision/scale, hidden/virtual/identity, enabled PK order, comments, default length; constraints incl. CHECK preview; indexes incl. column order/direction; triggers; properties/comments; partitions/subpartitions; dependencies/dependents |
| VIEW | columns, constraints, indexes/triggers where applicable, view text preview and properties, dependencies/dependents |
| MATERIALIZED VIEW | columns, constraints/indexes/triggers where visible, refresh/build/staleness properties, dependencies/dependents |
| PACKAGE / PACKAGE BODY / PROCEDURE / FUNCTION / TYPE / TYPE BODY / JAVA SOURCE | paged ALL_SOURCE text if permitted, dependencies/dependents; TYPE attributes; PACKAGE/PROCEDURE/FUNCTION mapping via existing routine explorer |
| INDEX | properties, columns, partitions/subpartitions, dependencies/dependents |
| TRIGGER | properties, source if permitted, dependencies/dependents |
| SEQUENCE / SYNONYM | properties and dependencies/dependents; no NEXTVAL or remote lookup |
| Other object types | catalog identity/status/timestamps and dependency sections when available |
| Subobjects | catalog name, parent, type, status and timestamps; partition and subpartition lists in parent Table/Index tabs |

All sections rely on actual Oracle grants, so empty data does not imply absence. Oracle-managed objects, DBA views, remote database links, other schemas outside the existing policy and PROD are not enabled. Related-object lists (dependency, reverse dependency, FK target constraint, trigger/index relation, synonym target) are restricted to the same Schema or masked. Free-form source, view text, check expressions and comments can naturally contain references and sensitive strings; these are not sanitized for semantic content. Only review approved metadata. Raw source is disabled when custom ProceduresView or ArgumentsView is configured to avoid bypassing routine-filter policy. No data or source saved automatically; copy/export is user initiated, JSON export requires confirmation. No new database grants requested.

Not complete DDL: Oracle LONG default expressions, full view/MV SQL, partition HIGH_VALUE, function-based index expressions, storage/LOB attributes, advanced type-specific metadata, grants and full cross-schema graph are not reconstructed. `TEXT_VC` and `SEARCH_CONDITION_VC` are limited previews; wrapped/hidden source is not decoded. No universal DDL generator. Page size 100; offset ceiling 1,000,000; filtering reduces large lists, concurrent DDL can shift pages. Each operation prompts for password and verifies identity; no cache or long-lived connection. Existing legacy Connector / Offline features are preserved, new metadata explorer requires Desktop. Direct execution, commit and production remain disabled; no enterprise bypass.

## Windows / Oracle acceptance (NOT RUN here)
1. Apply RC2 patch to RC1 root, close old binary, `Build-And-Run.cmd`. Verify title/About/portable name RC2, WebView2 assets loaded without external network.
2. Run `Test-Desktop.cmd`. New DesktopPolicyChecks cases cover typed commands, invalid offsets, object IDs, type/section, arbitrary SQL field. Existing suites cover other policies.
3. Use approved isolated DEV TCPS or TCP_NNE Profile and test connection. Compare first/next pages to `SYS.ALL_OBJECTS` under SAME account, same schema, non-Oracle-maintained and same sort. Include >100 objects, package body, partitions, quoted object names. For a changing schema, refresh. Check invalid/empty filters. Do not grant DBA or SELECT ANY DICTIONARY merely to pass tests.
4. Compare column/PK and comment information against SQL Developer, including hidden/virtual/identity columns; compare constraints/check preview, index order, partitions and subpartitions, trigger properties. Verify view text preview, sequence properties (no NEXTVAL), type attributes, source page boundaries, and same-schema dependency/reverse-dependency lists. For a custom routine metadata profile confirm raw source is unavailable. Verify unavailable grants and deleted objects fail closed, profile/owner change clears old results, identity mismatch and cancellation clear stale results. Verify DEV/UAT policies and PROD denial.
5. Test narrow window 900px, 1280px, 1440px and 100/125/150% DPI. Use keyboard Tab/Enter, local horizontal scroll, focus contrast, copy name, copy page, cancel export, save JSON and routine mapping. Confirm no source/password data written without explicit export. Check native password prompt, safe close and no unintended persistent session.
6. Run NuGet audit and `Publish-Desktop.cmd`; verify portable archive on clean Windows with WebView2 and no SDK. Signing/installer, enterprise auth and true Oracle transaction gates remain outstanding; do not promote to Stable until required evidence exists. See RC1 gate for remaining baseline criteria.

## Design / technical references
- Oracle SQL Developer 19.4 Concepts and Usage: https://docs.oracle.com/en/database/oracle/sql-developer/19.4/rptug/sql-developer-concepts-usage.html — navigator + object detail tabs, grid scanning.
- SQL Developer for VS Code: https://docs.oracle.com/en/database/oracle/sql-developer-vscode/26.1/sqdnx/working-database-objects.html — left navigation/right details, object-type filtering.
- Oracle 19c ALL_OBJECTS: https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/ALL_OBJECTS.html — visible object catalog.
- Oracle 19c ALL_TAB_COLS: https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/ALL_TAB_COLS.html — hidden columns and metadata.
- Oracle 19c ALL_VIEWS: https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/ALL_VIEWS.html — TEXT_VC may truncate.
- Oracle 19c schema management: https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/managing-schema-objects.html — constraints, index and dependency metadata.

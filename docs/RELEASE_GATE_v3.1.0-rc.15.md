# v3.1.0-rc.15 · Batch Studio v7

Desktop adds the workflow below. Offline and Connector retain the existing workflow with the shared version and transaction footer corrections. This is an unsigned candidate. No execution, bridge, allowlist or credential changes. All SQL is generated locally for review. Test with synthetic data only.

## Manual acceptance · D166–D200

Record Build, Windows version, WebView2 version, DPI, expected and actual outcome. Use a permitted DEV metadata fixture or test double for steps requiring catalog objects. Do not run generated SQL during UI acceptance.

| Scenario | Design | Action and expected result |
|---|---|---|
| 01 | D166–167 | Open Package Body source. Drag the outline divider or press arrow keys on it. Reopen and check width and single-line names. |
| 02 | D168–169 | Filter Function, search ACTIVE and click the member. Check line focus. Review the selected loaded range before adding an AI fragment. |
| 03 | D170–171 | Send the selected public member to batch. Verify the approved owner, exact signature and overload before applying. No matching public signature must not invent parameters. |
| 04 | D182, D191 | Paste one header SRC and 53 distinct synthetic IDs via Ctrl+V. Check the header, row count and selection. |
| 05 | D181–184 | Apply the one-column suggestion to P_PERSON_ID. Compare the first two source values, confirm and continue. An unconfirmed suggestion must block generation. |
| 06 | D172–175 | For a scalar Function, retain values with PL/SQL collection or select SELECT, confirm SQL compatibility and review both outputs. SELECT must not include transaction commands or batch evidence. |
| 07 | D176–177 | Specify numeric success 0 then 1, regenerate and compare the rule. Clear it for collection. Add descriptions for 0, 1 and NULL in 結果分析. |
| 08 | D178–181 | Search a package, filter the loaded members and expand Metadata. Apply two IN and two OUT parameters. Verify grouping and log controls. |
| 09 | D172, D187, D199 | Choose an overload explicitly. Verify IN OUT input and REF CURSOR controls in advanced mode. Import a synthetic old mapping with 匯入範本. Recheck environment, fixed values and approval. Original template must be unchanged. |
| 10 | D188–190 | Leave source unassigned. Click the error and fix the field. Step 2 must not complain about step 3. Try an invalid date and locate the original row. |
| 11 | D185–187, D193 | Check metadata environment against intended environment. Verify rollback default, duplicate options, PROD manual-only restrictions and final review. Never infer execution identity from the metadata connection. |
| 12 | D194–196 | Choose Compact, Standard, Expanded in SQL preview. Regenerate after each change. Check version, Build, identical calls, and manual-only footer. |
| 13 | D197 | Open 結果分析 and load the synthetic 53-row example. Expand rows. Also test valid DBMS_OUTPUT from a synthetic fixture and reject mismatched batch IDs. |
| 14 | D198 | Filter by exception, check visible count, copy and download CSV after review. Try an ARG_1 beginning with = and inspect escaping in plain text. |
| 15 | D167, D192, D200 | Repeat at 100%, 125%, 150% and narrow widths. Verify keyboard access, outline and layout memory, single-column errors, expiry, no direct execution and no uploaded data. |

## Limits and release gates

- Outline and package filters cover loaded metadata only. Overloads still require independent verification. Local declarations can lack a public signature.
- SELECT is limited to DEV/UAT intent, scalar IN and RETURN with explicit confirmation. Review actual overload, SQL compatibility, input sizes and side effects externally. A query can stop on an exception. PL/SQL rollback cannot undo internal commits or external effects.
- Result import is session-only analysis. SELECT accepts CSV/TSV with ROW_NO and RESULT, optional ARG_1. PL/SQL logs can truncate values. Text-derived status is advisory. A missing row has no recorded outcome. Use 核對與日誌 for reconciliation. The 53-row simulation is never execution evidence.
- Run tracked-source, generated asset, baseline, Windows build, policy, UI, portable, Connector and NuGet checks. Native WebView2, visual comparison and authorized Oracle 19c acceptance remain separate gates. No production approval is implied.

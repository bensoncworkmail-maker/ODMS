# Phase 4B — v2.1.1 受控 DEV 提交試驗

**開發原始碼，尚未在 .NET 10 SDK / Oracle 19c 驗證，不是 Production Ready。**
截至本次交付，Phase 3.1 的 INTDEV ORA-01017 尚未有成功登入證據，Phase 4A 的真實回滾及權限測試也未有結果。不可因本次升級而跳過前置驗證。不要用真實客戶、HR 員工或 Production 複製資料測試；使用 DBA 管理、可丟棄的合成資料 DEV schema。UAT/PROD 不可執行。正常使用保持兩個 pilot 停用。Offline SQL Generator 不受此 Connector 安全政策約束，仍需獨立審查。

## 1. 升級與預設停用測試

從 v2.1.0 Phase 4A 升級：停止 Connector，備份完整資料夾及本機設定／journal；升級 ZIP 僅含新增及修改檔案，**不含 profiles.json、execution-policy.json、commit-policy.json、journal 或密碼**。不刪除舊版 HTML，v2.1.1 的獨立 HTML 為新檔。Connection Profile Generator 沿用 v2.0.1 格式，不需再生成設定。

在 Connector 目錄執行：

```powershell
dotnet restore
dotnet list package --vulnerable --include-transitive
dotnet build --no-restore
dotnet run --no-build --no-launch-profile -- --validate-profiles
python ..\tests\test_profile_validation.py
python ..\tests\test_pilot_policy.py
python ..\tests\test_commit_policy.py
```

預期 `PROFILE_VALIDATION_OK v2.1.1 (no database connection)`。此 CLI 同時驗證三個政策檔，不連 DB。`test_commit_policy.py` 使用臨時虛構設定，不修改使用中的設定。上述 C# / CLI 測試未在交付環境執行。若 build 或測試失敗，停止升級操作，不要啟用任何執行政策。

使用空 Profile `[]`、兩個執行政策停用（或不存在），清除當次 PowerShell `ODMS_ENABLE_EXECUTION_PILOT`、`ODMS_ENABLE_COMMIT_PILOT`，啟動 `Start-Connector.ps1`。另一視窗運行 `python ..\tests\test_http_smoke.py`；應保持 `/api/pilot/prepare`、`/api/pilot/run` 拒絕，`/api/pilot/commit` 不存在。不分享 launch token。恢復設定後，先以獨立唯讀帳戶完成 INTDEV 連線、身份及 TCPS/NNE 驗證，再完成 Phase 4A 的完整測試（見 PHASE4A.md）。

## 2. 提交策略及安全邊界

- 兩個獨立政策：`execution-policy.json` 維持原來的 DEV standalone wrapper allowlist，`commit-policy.json` 另行批准指定 Profile/Routine。缺檔或 enabled=false 均不提供提交。範例 `commit-policy.example.json` 固定停用，整份設定由 DBA 填寫及核對，不應直接開啟。配置必須有獨立的提交審核票據、Phase 4A 驗證證據、兩項人工驗證聲明，且對應原有經審核程序。`--validate-profiles` 只能驗證結構及 policy 關係，不能證明審核真實或權限安全。
- 只在原 Phase 4A 專用 executor/profile（DEV、明確 owner、無任意資料 View、非 schema owner 帳號、限特定 wrapper EXECUTE）上開放；所有既有安全限制保留。要求 `ODMS_ENABLE_EXECUTION_PILOT=YES` 與 `ODMS_ENABLE_COMMIT_PILOT=YES` 同時存在，且兩個設定檔都已批准。應由 DBA 在完成隔離環境驗證後安排一次性試驗，日常不要設定環境變數。這是本機政策，不是企業 SSO、身份驗證或真正雙人審批。
- 不提供任意 SQL/DML/DDL 或獨立 commit API，也不允許長時間持有未提交的 Oracle 交易等待操作。先回滾，再重新執行同一批資料；兩次各用獨立 session/transaction。`COMMIT_ON_SUCCESS` 僅在全部程序成功及最後安全閘通過後由後端調用 `OracleTransaction.Commit()`；不得視為只提交前一次回滾的交易。
- 回滾成功證據在本次程序記憶體內保留 10 分鐘（單份，後續新回滾準備會清除），必須對應完全相同 Profile、Routine、Case、DB 身份及正規化後的映射值／順序／來源列。提交計劃有效期 2 分鐘；提交開始後消耗證據，重啟服務也會遺失證據。需要重新人工核對才能重新安排，不會自動重試。資料的 fingerprint 不寫入日誌。
- UI 預設回滾，只有後端回傳 canCommit 才啟用提交選項。獨立的連線執行策略不改變離線 SQL 的交易模式；主頁仍選 DEV/測試回滾，連線卡再選策略。後端回傳實際預覽、審核票據及回滾 Batch ID；確認資料後輸入與本次 Plan ID 綁定的 `COMMIT DEV <planId>`。即使改動 HTML，後端仍重新核對批准、一次性 plan、receipt、identity、簽名、交易及日誌。錯誤或過期的執行確認會清除待執行計劃。
- 每批最多 10 筆、12 個參數、1 個 REF CURSOR，沿用 IN/OUT/IN OUT 綁定、逐筆結果及資料預覽限制。任一筆業務失敗、例外或 final gate 前取消，停止並嘗試整批回滾。Oracle `SYS.DBMS_TRANSACTION.LOCAL_TRANSACTION_ID(TRUE/FALSE)` 新增交易邊界檢查：呼叫前建立並記錄 transaction ID、每筆後及提交前確認未變更；回滾也核對 ID 及 savepoint。無權限或無法取得 ID 時不可進行；DBA 僅提供必要權限。這可協助偵測內部提交／回滾，但不能證明沒有 autonomous transaction、外部副作用、DDL 競態或依賴變更。仍需審核程序及所有依賴，凍結其部署；現有 LAST_DDL_TIME 只檢查部分變更。
- **回滾 rehearsal 不保證下一次資料狀態相同。** 業務 pre-condition 必須由 wrapper 在同一交易內重新核對（必要時鎖定正確記錄，確保 idempotency），另行執行 Pre/Post-check 並核對差異。此版本不自動執行業務查詢、不驗證審批票據真實性、不保證 exactly once。成功碼的定義由 DBA review，不可假設 0 一定代表成功。

## 3. 交易日誌與結果

`execution-journal/<batchId>.start.json` 在第一筆呼叫前寫入並 flush；`<batchId>.commit-intent.json` 在 commit 前寫入並 flush；`<batchId>.end.json` 記錄完成狀態。新日誌只含身份識別 ID、程序、Case、審核票據、回滾 Batch ID、模式、時間及筆數／錯誤，不含員工資料、完整參數、OUT、密碼。不得將個資填入 Case 或 ticket。相容 4A 的 start/end 舊格式（沒有 mode 視為回滾）。

| 狀態 | 意義 |
|---|---|
| COMMIT_ACKNOWLEDGED | 收到 Oracle Commit 成功回應並寫入完成記錄；仍需 Post-check，不能視為業務核對通過。DBA 應確認 DB commit durability 設定。 |
| ROLLBACK_ACKNOWLEDGED | 回滾模式所有呼叫成功、交易 ID/savepoint 核對及回滾獲確認。 |
| FAILED_ROLLBACK_ACKNOWLEDGED | 失敗／取消，收到回滾回應；不保證沒有外部副作用。 |
| NOT_STARTED | 未呼叫程序且回滾獲確認。 |
| UNKNOWN | commit 回應、回滾、交易邊界或 journal 結果不確定。即使稍後 cleanup rollback 成功也不代表未曾提交。 |

未完成、格式錯誤、孤立 end/intent 或 UNKNOWN 日誌會阻止後續批次；本次程序日誌寫入失敗亦鎖住後續執行。已確認 commit 的同一 Case + 完整程序名稱（Case 不分大小寫）禁止再次提交，即使使用另一 Profile alias。這是保守的本機防重複措施，不是跨主機、跨資料庫 idempotency 或防篡改 audit。不要刪除或修改日誌以解鎖。遇不確定結果立即停用 pilot，由 DBA 查明 Oracle 實際交易及副作用、保存原始證據並記錄處理票據。未實作 Oracle Transaction Guard / LTXID outcome recovery；未實作任何自動重試、強行解鎖或跨程序恢復。Timeout/cancellation 是最佳努力，不保證實際停止時間；同步 commit/rollback 可能阻塞，final gate 後斷線亦可能已提交。

## 4. 整合驗收（DBA，合成資料隔離 DEV）

先完成 4A 全部測試及原有連線驗證。用獨立測試 wrapper（不是 HR 業務程序），例如在專用可丟棄 schema 由 DBA 建立一個只有合成 key 的測試表及沒有內部提交的 insert wrapper：

```sql
-- 僅隔離測試 schema；需 DBA 明確批准，不可在 HR 業務 schema 執行。
CREATE TABLE ODMS_PROBE_T (PROBE_ID VARCHAR2(50) PRIMARY KEY);
CREATE OR REPLACE PROCEDURE P_ODMS_COMMIT_PROBE(
  P_ID IN VARCHAR2, P_RESULT OUT NUMBER
) AS
BEGIN
  INSERT INTO ODMS_PROBE_T(PROBE_ID) VALUES (P_ID);
  P_RESULT := 0;
EXCEPTION
  WHEN DUP_VAL_ON_INDEX THEN P_RESULT := -1;
END;
/
```

使用 4A 說明的 metadata 查詢建立此 wrapper 的批准設定、確認 DB 執行帳戶最小權限。應先用不同測試 Case/合成 key 驗證回滾、失敗及交易 ID 權限。不以 schema owner 連接執行。通過 4A 測試及 DBA 審核後，才可另填 commit-policy.example.json、保存為 commit-policy.json，並依受控流程暫時開啟兩個 pilot。提交政策只批准該測試 wrapper，不能批准真實業務程序作第一次測試。

驗收清單：

- 無警告編譯、NuGet 安全掃描、Profile/Pilot/Commit policy negative tests、disabled endpoints；一個 pilot 開關不足時禁止 commit。
- 錯誤 DB identity、加密、grants、程序 metadata 改變、非批准程序、缺少回滾證據、過期或改變 mapping/Case/row order、錯誤 confirmation、重複提交 plan、重複 Case、重啟程序，均拒絕或要求重新核對。
- 成功回滾後，以獨立 Oracle session 查詢確認測試 key 不存在；再用同一 Case、映射和程序 prepare commit，核對 receipt 並確認。全部成功後，以獨立 session 確認只有預期測試 key 存在。確認 commit journal 記錄及拒絕同 Case 重複 commit。
- 在隔離環境測試業務失敗、第二筆失敗、Oracle exception、取消、斷線、timeout、內部提交偵測、journal start/intent/end 寫入故障與重啟；驗證未提交部分回滾、UNKNOWN 時阻止後續批次。若需模擬回滾後狀態改變，僅用合成 key 在獨立 session 中修改，以驗證 wrapper 在真正執行時再次檢查資料。不要用真實 HR 資料測試。
- 測試完成後停用兩個政策、移除兩個當次程序開關、結束 Connector。由 DBA 依測試 schema 管理程序清理，不由本工具自動刪除任何 DB 資料或日誌。

## 5. 本次驗證及限制

瀏覽器：原有 25 項離線、4 項 Excel/CSV、14 項唯讀模擬、5 項回滾模擬，及新增 8 項提交 UI 模擬通過。JS 語法檢查通過。這些不證明 Oracle commit、回滾或 C# 授權有效。本機 `test_commit_policy.py` 等 .NET tests 已提供，未執行；真實 Oracle 登入、NNE、grants、交易 ID、COMMIT/ROLLBACK、REF CURSOR、斷線及 journal fault 都未實測。若測試失敗，保持 pilot 停用。未開放 package / function 直執行、PROD/UAT 執行、任意 SQL、結果自動重試、即時逐筆進度、持久化敏感輸出或企業級審批。Phase 5 在前置驗證完成後再考慮，不應把此版當成正式部署。

參考官方文件：
- Oracle COMMIT：https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/COMMIT.html
- Oracle DBMS_TRANSACTION：https://docs.oracle.com/en/database/oracle/oracle-database/19/arpls/DBMS_TRANSACTION.html
- Oracle ODP.NET transaction methods：https://docs.oracle.com/en/database/oracle/oracle-database/19/odpnt/TransactionPublicMethods.html
- Autonomous Transactions：https://docs.oracle.com/en/database/oracle/oracle-database/19/lnpls/autonomous-transactions.html
- Transaction Guard：https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/transaction-guard.html
- OWASP Transaction Authorization：https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html

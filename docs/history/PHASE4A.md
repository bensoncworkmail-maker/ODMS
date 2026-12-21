# Phase 4A — v2.1.0 受控 DEV 回滾測試

## 交付狀態與安全界線

本版是開發原始碼，**尚未在 .NET 10 SDK 或 Oracle 19c 完成編譯與交易整合驗證。** 不要對客戶資料、正式環境或含未遮蔽真實 HR 資料的測試庫啟用。Phase 3.1 的 ORA-01017 尚未確認解決；先完成登入、資料庫 identity、AES / SHA-2 或 TCPS、Metadata 及權限驗證。預設執行功能停用，原本的離線 SQL 產生功能及唯讀 API 不受影響。離線 SQL 仍由使用者另行審核與操作，並非 Connector 的受控執行。

此版本刻意把 Phase 4 拆成 4A（回滾測試）與 4B（受控提交，未開發）。4A 不含 COMMIT API，不會保留交易等待提交，不提供 SQL editor 或任意 SQL、Function、package/overload 直執行、跨資料庫批次或自動重試。只限經 DBA 審核的 standalone procedure；若業務 procedure 在 package 裡，先設計獨立 wrapper，並一併審查 wrapper 及所有依賴。沒有任何機制能從簽名、LAST_DDL_TIME 或 rollback 回傳證明沒有自主交易、外部副作用、隱含提交、間接依賴修改或驗證後的 DDL 競態。DEV 標籤由管理員配置，並不是物理環境的證明；需獨立確認實際目標資料庫。TCP_NNE 不等於 TLS 憑證身分驗證。

## 先升級，保持 execution pilot disabled

停止 Connector，備份 profiles.json、任何本機政策與日誌。Upgrade Only ZIP 不包含 profiles.json 或 execution-policy.json，不會覆蓋現有連線設定。全量 ZIP 只包含停用的範例，請解壓到新資料夾。覆蓋原始碼後，在 Connector 資料夾執行：

```powershell
dotnet restore
dotnet list package --vulnerable --include-transitive
dotnet build --no-restore
dotnet run --no-build --no-launch-profile -- --validate-profiles
python ..\tests\test_profile_validation.py
python ..\tests\test_pilot_policy.py
```

預期 `PROFILE_VALIDATION_OK v2.1.0 (no database connection)`，但目前尚未實際在 .NET 環境取得這個結果。`test_pilot_policy.py` 只在暫存目錄放置虛構設定，不連 Oracle。使用所有 Profile 停用、pilot 停用的設定啟動 Connector，再以另一個終端執行 `python ..\tests\test_http_smoke.py`，不得分享 launch token。恢復原設定後，先完成 INTDEV 唯讀測試。不要因登入失敗放寬加密或使用 schema owner 取代專用帳戶。

## 4A 啟用條件（全部測試通過後，僅 DBA 管理的隔離 DEV）

1. 建立專用 executor，名稱以 `ODMS_EXEC_` 開頭，**不是 schema owner**，沒有直接 DML/DDL、管理角色、廣泛 EXECUTE 或資料查詢權限；只授予 CREATE SESSION、已審核 wrapper 的 EXECUTE 以及 NNE 驗證所需的最小權限。DBA 應核對角色和 PUBLIC grants。`ODMS_EXEC_` 只是應用程式的限制，不能證明真實 DB grants。此帳戶必須與一般 ODMS_READ 分離，專用 Profile 限定 DEV、ExplicitAllowlist、空 views、SYS.ALL_PROCEDURES、SYS.ALL_ARGUMENTS。owners 只包含已批准 wrapper schema，不含 executor 自己。profiles.json 內使用獨立 passwordEnv，不儲存密碼。完整 Profile 字段參考既有產生器；另有虛構範例 `Connector/execution-profile.example.json`（disabled）。
2. DBA 審核程序及依賴，禁止內部 COMMIT/ROLLBACK、DDL、autonomous transaction、外部呼叫及其他無法回滾副作用，測試期間凍結程序及依賴變更。下列識別、參數及審核票據必須從已驗證的隔離 DEV 取得，不可照抄範例的 placeholder。`LAST_DDL_TIME` 只偵測部分變更，不能證明依賴完整性。
3. `execution-policy.example.json` 是停用的結構範例。由 DBA 完成真實識別及 review 後，另存 `execution-policy.json`，才設定 enabled=true。程序必須是非 overload standalone PROCEDURE，最多 12 個參數、至少一個 IN 或 IN OUT 及明確 NUMBER OUT 成功碼；參數順序、名稱、模式、型別與 Oracle Metadata 一致。`reviewedNoInternalCommitOrSideEffects` 只有 DBA 確認後才可設 true。`exposeOutput` 預設建議 false；必要的成功碼仍會回傳。`SYS_REFCURSOR` 最多一個且 OUT，僅批准後可顯示。
4. `--validate-profiles` 檢查設定成功，仍不代表 DB 權限或執行已驗證。另行驗證所有前述門檻後，才於當次 PowerShell 啟動 DEV pilot：

```powershell
# 僅在隔離 DEV，並已完成審核與測試之後執行
$env:ODMS_ENABLE_EXECUTION_PILOT = 'YES'
try { .\Start-Connector.ps1 } finally { Remove-Item Env:ODMS_ENABLE_EXECUTION_PILOT -ErrorAction SilentlyContinue }
```

正常日常啟動不要設定此變數。若 execution-policy.json 缺檔、enabled=false 或當次環境變數非 YES，pilot endpoint 拒絕執行。`profiles.json` 中 enabled=true 仍必須符合原本的 transport/identity policy。UI 僅在已驗證、經批准的 profile 顯示執行卡片。

## 可供 DBA 審核的 Metadata 查詢

在已獨立驗證的隔離 DEV 中使用 Oracle Client 執行；將 owner 和名稱換成你所審核的測試 wrapper：

```sql
SELECT p.OWNER,p.OBJECT_NAME,p.OBJECT_ID,p.SUBPROGRAM_ID,
       TO_CHAR(o.LAST_DDL_TIME,'YYYY-MM-DD HH24:MI:SS') AS LAST_DDL_TIME
FROM ALL_PROCEDURES p
JOIN ALL_OBJECTS o ON o.OWNER=p.OWNER AND o.OBJECT_ID=p.OBJECT_ID
WHERE p.OWNER='ODMS_TEST' AND p.OBJECT_NAME='P_ODMS_PROBE'
AND p.PROCEDURE_NAME IS NULL AND p.OBJECT_TYPE='PROCEDURE'
AND p.OVERLOAD IS NULL AND o.STATUS='VALID';

SELECT POSITION,ARGUMENT_NAME,IN_OUT,DATA_TYPE,TYPE_OWNER,TYPE_NAME,TYPE_SUBNAME
FROM ALL_ARGUMENTS
WHERE OWNER='ODMS_TEST' AND OBJECT_NAME='P_ODMS_PROBE'
AND PACKAGE_NAME IS NULL AND DATA_LEVEL=0
ORDER BY POSITION;
```

如 REF CURSOR metadata 與目前保守簽名檢查不符，應保持停用並檢查 driver / Oracle 實際表示方式，不可直接跳過簽名驗證。

## 操作流程

1. 匯入合成測試 CSV/Excel，選取 1–10 筆，使用完整 `SCHEMA.PROCEDURE`、正確的參數映射；目標環境 DEV，交易策略 rollback，不允許 DEFAULT / Function。
2. Database Connector 選專用 DEV executor Profile，按 Test Connection。驗證 identity/transport 成功後才會顯示 `06 DEV 回滾測試`。
3. 選已批准程序，輸入 Case / Ticket，按「準備已選映射資料」。後端重新連唯讀資料庫，核對 identity、審核版本、簽名，拒絕重複映射值、不合型別、未知參數及超額資料。它只儲存一份準備中的 plan（兩分鐘有效），不是執行；新準備覆蓋前一個 plan，程序停止後 plan 消失。UI 顯示後端確認的實際映射資料與成功碼。
4. 核對資料及審核票據，勾選確認並輸入 `RUN DEV ROLLBACK`。按「執行一次並回滾」。只傳 plan ID、Profile ID 與確認文字；後端消耗 plan，再開獨立連線檢查 DB identity、程序 metadata 和 policy。以 OracleParameter 綁定輸入，不使用前端產生的 SQL。
5. 單一交易、依序逐筆呼叫，業務失敗或 Oracle 例外即停止；用隨機 savepoint 檢查並嘗試回滾。回傳每筆結果與回滾狀態，不等於完整業務安全證明。最多 5 秒 command timeout、60 秒取消預算，並非絕對執行期限；DB/driver 的取消、鎖等待及 rollback 清理必須實測。執行期間不要關閉 Connector 或瀏覽器。若網路中斷，請先核對 journal，禁止直接重試。輸出留在記憶體，不自動儲存員工資料。
6. 另行使用 DBA 批准的 Pre/Post-check 驗證試驗資料未持久變更；結果不確定時停止使用。正式提交屬於 4B，尚未提供。

## 交易結果及本機 journal

`Connector/execution-journal/<batchId>.start.json` 在第一筆 Procedure 之前以 CreateNew 並 flush 寫入；`<batchId>.end.json` 記錄結束狀態。只有 batch ID、profile、routine、case/review ticket、時間、筆數、狀態及錯誤碼，不記錄輸入值、OUT 資料、密碼或完整錯誤。Case/Review ticket 亦不可填敏感個人資料。這是本機診斷日誌，不是不可竄改的企業稽核。

- ROLLBACK_ACKNOWLEDGED：所有呼叫成功且本機收到 savepoint rollback 與 transaction rollback 成功；不保證無外部副作用。
- FAILED_ROLLBACK_ACKNOWLEDGED：有業務或執行錯誤，已收到 rollback 回應；後續未執行列另列出。
- NOT_STARTED：未呼叫任何一筆 Procedure 且已收到 rollback 回應。
- UNKNOWN：回滾或日誌寫入結果無法確認；停止後續 pilot。

若 start 缺少合法 end，或 end 狀態 UNKNOWN，準備與執行均拒絕（PILOT_RECONCILIATION_REQUIRED）。不要刪除或修改日誌以解鎖。先由 DBA 獨立核對資料庫及外部副作用、保存原始證據並記錄處理票據；目前沒有內建解除鎖定/重試 UI，需由維護人員在停用 pilot 後依公司規範處理及另行審核。即使正常 rollback，UI 網路中斷也不可直接判定可重試。限制每次執行一個 batch（全 API 串行），沒有背景 worker 或自動重試。

## 測試範圍

已執行：25 項離線檢查、4 項 Excel/CSV/範本回歸、14 項 mock Connector UI、5 項 Phase 4A mock UI（預設不自動執行、映射及 preview、雙重確認/一次性 UI、變更失效、UNKNOWN 警示），合計 48 項 PASS。模擬測試不是後端測試。未執行 .NET build、真實 HTTP、Oracle 交易、REF CURSOR driver 讀取、資料庫 grants 或 NNE 整合驗證。Windows Playwright 需依實際瀏覽器路徑調整測試碼。附 `test_pilot_policy.py` 與擴充的 HTTP smoke，可在本機執行但尚未執行。

4A 完成門檻：通過無警告 build 與套件掃描、設定負面案例、disabled endpoint 測試；使用合成 DEV 資料驗證正確及錯誤 DB 身分、加密、帳戶權限、程序版本漂移、無效 mapping、重複輸入、過期 plan、錯誤確認文字、重複送出、業務失敗、timeout、斷線、內部提交偵測、UNKNOWN 後拒絕操作、journal 寫入失敗及重新啟動；另行檢查正常/失敗回滾後資料與初始值一致。內部提交測試只可在專用可丟棄 schema 及特製 probe 上實作。待全部測試及 DBA 審查完成才進入 4B。

## 參考

- Oracle ODP.NET OracleCommand / OracleTransaction / OracleRefCursor 文件：https://docs.oracle.com/en/database/oracle/oracle-database/23/odpnt/
- Oracle PL/SQL Transaction Processing and Control：https://docs.oracle.com/en/database/oracle/oracle-database/19/lnpls/transaction-processing-and-control.html
- Oracle ALL_ARGUMENTS：https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/ALL_ARGUMENTS.html
- OWASP Database Security Cheat Sheet：https://cheatsheetseries.owasp.org/cheatsheets/Database_Security_Cheat_Sheet.html

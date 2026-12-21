# Phase 5A · v2.2.0 — Governance baseline（僅隔離 DEV）

**非 Production Ready。** 本版新增每批次獨立簽章、審批者公鑰指紋、離線交易日誌核對；未開放 PROD/UAT 直接執行，也沒有完成企業 SSO、中央審批、不可竄改日誌、Transaction Guard 或自動復原。INTDEV 的 ORA-01017、Phase 4A/4B 真實交易及斷線測試尚未收到通過證據。請保持兩個 pilot 停用。

## 1. 升級

- 先停止 Connector 並備份原始碼、profiles.json、execution-policy.json、commit-policy.json、governance-policy.json（如存在）與 execution-journal。升級 ZIP 不包含這些運行中設定與日誌。**不要刪除或搬走日誌來解除阻擋。**
- 解壓升級 ZIP 到現有 Studio 根目錄，覆蓋程式碼。無需刪除檔案。新 HTML 檔名為 v2.2.0，舊檔案可以保留作歷史備份。
- 既有 Profile 格式不變。沒有 governance-policy.json 時，直接 COMMIT 不可用，即使先前 commit-policy 已啟用。回滾仍依 Phase 4A 的政策與環境變數控制。保留 DEV-only、NNE/TCPS、DB 身分、獨立帳戶、Metadata、一次性 Plan、同批回滾、成功碼、XID、savepoint、禁止重試及 journal checks。

```powershell
cd C:\Tools\Oracle_Data_Maintenance_Studio\Connector
dotnet restore
dotnet list package --vulnerable --include-transitive
dotnet build --no-restore
dotnet run --no-build --no-launch-profile -- --validate-profiles
python ..\tests\test_profile_validation.py
python ..\tests\test_pilot_policy.py
python ..\tests\test_commit_policy.py
dotnet run --project ..\tests\GovernanceChecks\GovernanceChecks.csproj
```

預期 Profile 驗證輸出：`PROFILE_VALIDATION_OK v2.2.0 (no database connection)`。真實 HTTP smoke 仍需所有 Profile、execution-policy、commit-policy、governance-policy 停用，啟動後於另一視窗執行 `python ..\tests\test_http_smoke.py`。測試前先清除兩個 pilot 的啟用環境變數，不要將私人 URL 或密碼貼到聊天。正常日常使用 `.\Start-Connector.ps1`。

## 2. 每批獨立審批（只供將來通過所有門檻後的隔離 DEV 測試）

1. 先完成 PHASE4A.md、PHASE4B.md 中的真實測試及 DBA 程序審核；合成資料、獨立低權限執行帳戶、外部副作用與業務狀態檢查。Phase 4B 文件是歷史參考；本文件的新增簽章限制優先。
2. 由獨立審批人於其受管控電腦上生成 3072 或 4096 bit RSA 金鑰；保護私鑰及其 passphrase，絕對不放入 Connector、共享目錄或上傳外部服務。OpenSSL 例子（由審批人操作）：

```text
openssl genpkey -algorithm RSA -aes-256-cbc -pkeyopt rsa_keygen_bits:3072 -out reviewer-private.pem
openssl pkey -in reviewer-private.pem -pubout -out reviewer-public.pem
```

3. 由獨立管理員透過可信管道核對公鑰指紋及審批人身分。複製 `Connector/governance-policy.example.json` 為 `governance-policy.json`。只配置公開金鑰 PEM（JSON 字串中的換行以 `\n` 表示）、唯一 reviewer ID 和被批准的 DEV execution profile IDs。不得將私鑰放進此 JSON。配置預設 disabled；只有現場測試條件及正式批准均符合才開啟。實際 JSON 配置示例：

```json
{"enabled":false,"reviewers":[{"id":"DEV_REVIEWER","publicKeyPem":"REPLACE_WITH_REVIEWER_PUBLIC_KEY_PEM","profileIds":["HR_DEV_EXEC"]}]}
```

4. 審批政策是額外門檻，不取代 execution-policy / commit-policy、進程級開關或 Oracle 權限。啟動時驗證公鑰、profile scope、金鑰大小、重複金鑰；錯誤拒絕啟動。管理員應限制政策檔、程式碼、交易日誌的 OS ACL，普通操作員不得修改，私鑰保存在獨立帳戶/電腦。此本機版無法自行強制企業角色分離。
5. 操作者完成同批回滾後，準備 commit plan，下載 `ODMS_APPROVAL_<PlanId>.json`。該檔含實際映射值、資料庫身分、Case、Routine/DDL version、回滾證據、到期時間及成功碼。檔案可能含員工資料，只使用公司批准的安全傳送渠道，短期保留，不要上傳外部服務。**不要重新格式化 JSON 或修改任何字元**。
6. 審批人獨立核對 Case、來源資料、映射、實際業務狀態、程序與相依項目，確認是隔離 DEV、沒有內部提交/外部副作用。使用 Python 3 與受信任的 OpenSSL 安裝，執行（審批人本機，私鑰路徑依實際環境）：

```text
python tools/sign_approval.py ODMS_APPROVAL_<PlanId>.json reviewer-private.pem
```

工具顯示待簽署原文、要求輸入 `SIGN DEV <PlanId>`，以 RSA PKCS#1 v1.5 + SHA-256 簽署原始 UTF-8 bytes；只輸出 Base64 簽章，不保存私鑰或簽章。審批人勿替自己簽名。簽章回傳給操作員，操作員選擇對應 reviewer ID、貼上 Base64、確認並輸入 `COMMIT DEV <PlanId>`。UI 只檢查簽章格式；真正的驗證由 backend 以原始待執行計劃重建 payload 並驗證。任一參數、Plan ID 或 reviewer scope 不符均拒絕。Commit plan 期限不超過回滾證據的 10 分鐘，回滾 plan 仍為 2 分鐘；過期需要重新準備/必要時重新回滾，不得重放舊簽章。
7. 提交前仍重新核對 Metadata / XID / Policy / Expiry。Oracle 的內部 COMMIT、Autonomous Transaction 或外部副作用不能由這些檢查保證消除。收到提交回應後做 Post-check。若 UNKNOWN 或日誌不全，停止執行、由 DBA 進行人工核對，不自動重試。

## 3. Execution Journal Viewer（獨立 HTML）

直接開啟 `Oracle_Execution_Journal_Viewer_v2.2.0.html`，選取 execution-journal 目錄中的 start/end/commit-intent JSON（一次最多 600 檔，每檔 32 KB）。支援搜尋、狀態篩選、批次計數、下載核對摘要及檔案 SHA-256（瀏覽器支援時）。新日誌含版本 2、審批人 Key ID、公鑰指紋；舊日誌仍可讀，會標示未記錄審批人。新版 CheckJournal 對 v2 commit 日誌檢查審批欄位一致性。檢視器完全離線、唯讀、不保存匯入內容到瀏覽器持久儲存，不提供刪除、解除阻擋、重試或自動執行。

**匯入不完整檔案集、全批檔案被刪除或有權修改本機資料者仍可能隱藏或偽造紀錄。** SHA-256 只適合與可信的外部備份比較；不是防竄改簽章，也不驗證 Oracle。日誌記載收到的回應，不是 DBA 證明。不要將摘要當成交易復原指令。正式核對需要可信的資料庫/稽核證據及獨立保管的中央紀錄。

## 4. 下一階段 Phase 5B 上線門檻

- 公司 IdP / OIDC 設定、員工 subject 與角色映射、MFA、獨立審批／執行授權、禁止自審，可信服務端管理策略。當前 loopback Token 不是公司身分。
- 獨立服務部署及 ACL、集中 append-only/immutable audit sink、保留政策、監控及 incident reconciliation；批准簽章及證據可信保管（含資料私隱規則）。
- Oracle 19c / RDS 實地測試、DBA 已批准的 Transaction Guard service configuration、LTXID/commit outcome 驗證及安全故障演練。未知交易不可自動重跑；本版無 Transaction Guard。
- 客戶/正式 HR 資料需要額外環境允許清單、業務前後檢查、備份復原、雙人審批和安全審查；不得修改 DEV 標籤繞過限制。

參考：
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Oracle 19c Transaction Guard: https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/transaction-guard.html
- Microsoft ASP.NET Core OIDC: https://learn.microsoft.com/en-us/aspnet/core/security/authentication/configure-oidc-web-authentication

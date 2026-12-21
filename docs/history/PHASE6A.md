# Phase 6A · v2.3.0（待驗收的原始碼升級）

## 安裝及回退

1. 關閉 Connector。先核對所有 UNKNOWN / 未完成交易；不可刪除或重建 execution-journal。
2. 備份現有原始碼、二進位及設定至受信任位置；保留 profiles.json、execution-policy.json、commit-policy.json、governance-policy.json、enterprise-policy.json、execution-journal、使用者範本。ZIP 不包含這些檔案或任何歷史備份。
3. 將差異 ZIP 解壓至現有 Oracle_Data_Maintenance_Studio 資料夾的上一層（ZIP 保留原有外層資料夾）。無需刪除任何檔案。v2.2.1 HTML 保留作歷史版本；日常離線使用 v2.3.0。
4. 使用 .NET 10 SDK 在 Connector 目錄執行：

```powershell
 dotnet restore
 if ($LASTEXITCODE -ne 0) { throw 'restore failed' }
 dotnet build --no-restore -warnaserror
 if ($LASTEXITCODE -ne 0) { throw 'build failed' }
 dotnet list package --vulnerable --include-transitive
 .\Test-Connector.ps1
 .\Test-Connector.ps1 -ValidateLocalPolicy
```

先關閉舊服務，Test-Connector.ps1 使用 18765 及隔離的暫存設定，不連 Oracle、無需 Python、不顯示 Token。它只清理自己啟動的子程序及暫存目錄。檢查本機政策模式只驗證設定，不啟動 listener。

5. Windows 編譯及 smoke 通過後，在隔離且已獲批准的 DEV 環境執行 ` .\Start-Connector.ps1 `，輸入密碼後在瀏覽器開啟私人啟動連結（不要複製至日誌/截圖/聊天）。連線面板選 Profile，按「連線診斷」；診斷 PASS 不是認證或完整權限證明，再按「測試連線」啟用原唯讀工作區。不要自動重試 ORA-01017。確認所有設定均正確後才重新手動測試。
6. 回退優先恢復已驗證的離線/唯讀版本，不可恢復可繞過安全 Gate 的執行版本。保留所有設定和 journal；不以降級清除 UNKNOWN。未通過驗收不要部署 Connected。

## 診斷中心

| 階段 | 檢查 |
|---|---|
| CONFIGURATION | 已驗證且已授權的 Profile、密碼來源存在（不顯示值） |
| DNS | 已批准主機解析；4 秒取消期限 |
| PORT | TCP reachability，無 Oracle 封包；4 秒取消期限，不代表 DB 可用 |
| DRIVER | ODP.NET 連線及 NNE 必要安全屬性配置 |
| AUTHENTICATION | Oracle Open（亦包含 handshake，故失敗不一定是密碼） |
| READ_ONLY | SET TRANSACTION READ ONLY |
| IDENTITY | DB unique name、container、service、session user |
| ENCRYPTION | TCPS 協定及已配置 DN 比對；TCP_NNE 要求並核對 AES/SHA-2 banner |
| AUTHORIZATION | 固定欄位與允許 View 的 zero-row probe；不證明所有操作授權 |
| QUERY | SELECT 1 FROM SYS.DUAL；不查業務資料 |

25 秒整體取消期限（取決於 Driver 對取消的支援，非保證硬截止）；不自動重試 Oracle 認證。使用獨立 DNS/Port 探測，Oracle driver 自行完成正式連線；探測與認證間 DNS 結果可能改變。FAIL 之後的項目標 NOT RUN；回應中僅有已授權 Profile 的帳戶、設定目標、transport、driver version、階段代碼及耗時，不含原始例外、連線字串、憑證或實際資料。`/api/diagnostics` 與現有 API 使用同一 token、Origin、Host、JSON、enterprise Profile 授權、單請求 slot；不用客戶端提交 host、port 或 SQL。診斷成功不設定 verified 或開啟批次工作區。

## 安全 Gate（本版不可繞過）

保留原始政策讀取、配置驗證、執行與提交實作，但 Connector 只以空的 runtime PilotConfig 建立執行引擎。即使舊政策及環境旗標啟用，prepare/run 仍返回 PILOT_DISABLED，Profile 不列出執行程序。無設定開關可解除本 Gate；需獨立驗收後另行發布。不得將現有企業政策當作生產核准。離線 SQL 生成仍保留，使用者需依 DBA 流程另行核准執行。

新增 policy fail-closed 讀取（只有 FileNotFoundException 視為缺失），拒絕重複 JSON 欄位、未知啟動參數；無效 UI 資源停止啟動。仍以 trusted local account、固定 loopback、私人啟動連結為前提；same-user 惡意程序與本機政策檔刪除/替換不屬完全防禦範圍。CSP 仍有 unsafe-inline，hash/modularization 留待 6B；啟動 Token 仍存在 legacy 私人終端連結，禁止保存或轉發。未修改 Oracle SQL generator、現有 API 契約、journal 格式、JWT 驗證流程、Profile schema、Oracle 權限與實際 Procedure。

## 後續驗收

- 真實 INTDEV 的 ORA-01017 尚未解決；需 DBA 核對帳戶、連線 Service/SID、權限、NNE/TCPS。`tests/oracle/phase6a_readonly_probe.sql` 僅為 SQL*Plus 相容唯讀探測輔助，須新 session，不能替代 ODP.NET 測試。
- 真實 NNE/TCPS、實際 metadata/read view、結果限制、權限及錯誤認證、企業 IdP、中央 audit 及交易回滾/提交/斷線未知均未驗收。真實交易測試須使用獨立 DBA 批准的隔離測試引擎及資料，不能以修改本版配置開啟。
- 先完成 T01/T02/T03 與獨立寫入 Gate，再依計劃進入 6B/7A；目前不提供 Desktop EXE。
- Windows CI 新增 `.github/workflows/phase6a.yml`（如使用 GitHub repo）；未執行該 CI。依賴版本保持原有鎖定值，沒有新 NuGet 依賴。API 文件參考：https://learn.microsoft.com/en-us/dotnet/api/system.net.dns.gethostaddressesasync?view=net-10.0 、https://learn.microsoft.com/en-us/dotnet/api/system.net.sockets.tcpclient.connectasync?view=net-10.0 、https://learn.microsoft.com/en-us/dotnet/core/whats-new/dotnet-10/libraries 。

測試結果見 `docs/PHASE6A_TEST_REPORT.md`。基線雜湊見 `docs/BASELINE_v2.2.1_SHA256SUMS.txt`，不含環境設定、密碼、二進位與日誌。此版為未完成驗收的原始碼，非 Stable。

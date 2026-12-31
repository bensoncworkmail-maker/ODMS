# ODMS 3.1.0-rc.28.4 · Final Merge Readiness

沿用 [RC28.3 正式基準與核准紀錄](RELEASE_GATE_v3.1.0-rc.28.3.md)。維持功能凍結。未變更 Profile、偏好、Oracle 唯讀身分或 Bridge 授權。禁止直接執行、提交、基準自動核准及自動合併。

## Windows 完整驗收

1. 在獨立的互動式 Windows 工作階段雙擊 ODMS_RC28.4_Auto_Acceptance.cmd。沿用 RC28.3 先決條件，包含 Git 儲存庫讀取權限、Python 3.12、.NET 10 SDK 與 Windows Desktop Runtime、WebView2、Windows PowerShell 5.1、PowerShell 7、OpenSSL。首次需下載依賴。固定版驗證提交、原始碼樹、版本、清單和同提交的 push 參照，目錄為 %LOCALAPPDATA%\ODMS-Acceptance\RC28.4-提交前十二碼。儲存庫內的 ODMS-Auto-Acceptance.cmd 僅驗收目前副本。
2. 選 F 完整執行。若剪貼簿已佔用或忙碌，C 保護並繼續，R 重新檢查，Q 停止。此時不擷取、不清空、不備份剪貼簿。原本第一層的 R 僅重試失敗組別，不能補驗 NOT RUN 或取得放行資格。切勿清除有用的內容來通過測試。
3. 固定版預設 S，沿用系統 WebView2。專用 VM 如已備妥與該次 Windows push 相同的 Microsoft Fixed Version，選 V。執行期間保持桌面互動，停用 VM 剪貼簿分享並避免複製其他資料。測試會將五筆隨機標記的合成 DDL 寫入空白剪貼簿並讀回。原生保護在檢查格式、準備票據及寫入重試時生效。Windows 不提供此流程跨程式原子保證，請使用獨立工作階段。保護觸發時保留 OCCUPIED 或 CHANGED 與 NOT RUN。驗收程式不收集私人剪貼簿內容。
4. 核對 artifacts/acceptance/本輪時間戳 中的 ODMS_Acceptance.html、summary.json、acceptance.json、原生 PNG 與 NativeDiagnostics.zip。在「完整報告」核對本輪與 push 實測欄位。保留「工具與說明 → Phase 2J 走查」同一版同一提交的 200 項人工紀錄。自動 D01–D200 不會代填人工結果。勿上傳企業內容、憑證或私人資料。

## 何時使用驗收 VM

兩套已核准環境均為 96 DPI、100% 縮放、DPR 1、標準密度。以實際載入的 WebView2 與實際視窗量測作判定，重開時再次核對 Runtime。

| Runtime | 一般內容區與側欄 | 窄視窗及重開 |
|---|---|---|
| 158.0.4370.61 | 1028 × 636、66 px | 944 × 636、66 px |
| 159.0.4402.78 | 1184 × 636、212 px | 944 × 636、66 px |

若本機與 CI 各自符合正式基準但版本不同，仍為 ENV DIFF。請在同一版本的獨立桌面重跑 F。沿用系統版時無須安裝任何 Fixed Version。若使用 V，管理員應在隔離 VM 預先驗證並部署整套 [Microsoft Fixed Version](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) 到 Program Files 下的 ODMS-Acceptance\WebView2\版本號，直接包含 msedgewebview2.exe，僅管理員可修改。不要複製 Evergreen 目錄。Windows 10 的 AppContainer 讀取權限依 Microsoft 指引處理。環境須可驗證 Microsoft 簽章。

驗收不下載 Runtime、不更改登錄檔、系統安裝、權限或使用者設定。V 僅限已核准且符合該次 push 的環境，檢查指定目錄、執行檔版本、發行者以及實際啟動版本。只將 WEBVIEW2_BROWSER_EXECUTABLE_FOLDER 傳給 NativeAcceptance 子程序。缺檔、既有覆寫、簽章或版本不符時停止原生驗收，不自動換用其他 Runtime。無對應版本時保留 REVIEW，切勿降級日常電腦或以改圖代替複驗。

## CI、合併與回退

沿用既有 Windows push 與 PR 工作流程。固定版 CMD 僅使用同一提交的成功 push 參照。PR 測試使用暫時合併提交，另行核對，不得作為本機 F 的配對來源。

沿用 40 項必要測試、200 項自動需求、32 組佈局、6 個 WebUI 和 8 個原生畫面、正式檔指紋及 3% 門檻。原生重開差異也須在門檻內。同提交、乾淨本機 F、完整證據、實際剪貼簿讀回及 MATCH 才能 READY FOR REVIEW。環境差異不能掩蓋其他失敗。拒絕缺漏、相互矛盾或重複的診斷。完整規則見 [RC28.2](RELEASE_GATE_v3.1.0-rc.28.2.md)。

合併前重新核對 PR head、main、兩條工作流程、衝突、人工紀錄與批准範圍。另行授權後才可用核准唯讀身分實測 Oracle 19c DEV/UAT 的多工作區隔離、逾時及撤回。實體多螢幕 100%、125%、150% DPI、簽章、乾淨 VM 安裝與復原仍需獨立證據。維持 Draft，未授權合併或部署。

回退時先保存未匯出的人工走查與草稿，撤回分享、逐區斷線並關閉程式，改用獨立 RC28.3 副本。保留既有設定，不跨版本套用驗收紀錄，不需資料庫移轉。

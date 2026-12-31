# ODMS v3.1.0-rc.28.7 · Final Stabilization

基準為 RC28.6（1eafe6dbacae）。只做穩定性修正。沿用 [RC28.6 的 F／B 證據規則](RELEASE_GATE_v3.1.0-rc.28.6.md)、[功能、核准環境及剪貼簿三項判定](RELEASE_GATE_v3.1.0-rc.28.5.md) 和 [正式環境與回退條件](RELEASE_GATE_v3.1.0-rc.28.4.md)。Desktop 和 Connector 維持既有唯讀及執行限制。沒有資料庫或使用者設定移轉。

## 一鍵驗收

1. 使用本版的固定提交 CMD，在獨立 Windows 工作階段執行。保留原有剪貼簿，停用跨工作階段共享。需有 Git、Python 3.12、.NET 10 SDK、PowerShell 5.1 和 7、系統 WebView2。固定版建立獨立副本，核對 Git 提交、來源樹及 Push 參照。儲存庫根目錄的 ODMS-Auto-Acceptance.cmd 用於現有副本。
2. 首次選 F，再選 S 使用系統 WebView2。V 限已備妥固定版本的隔離 VM。不降級。E 要求先確認剪貼簿空白才做完整驗收。R 只供診斷；完成後須重新完整驗收。
3. F 因 OCCUPIED 或 CHANGED 保護略過讀回，其他條件均合格，才可在同一帳戶、同一固定版及副本選 B。使用獨立空白剪貼簿環境，過程中不要複製或截圖。原始 NOT RUN 必須保留。不可沿用 RC28.6 的驗收或補驗。
4. 先查 artifacts/acceptance 下本輪 HTML。補驗另查 artifacts/clipboard 下對應的 ODMS_Clipboard.html 與 ClipboardEvidence.zip。保留本機 DPAPI 檔，勿外傳。

## FS01–FS12 覆核清單

| 項目 | 操作與預期結果 |
|---|---|
| FS01 | NUMBER(5,2) 的 999.990 可精確表示。1.235 需捨入、1000 超出精度，均停止輸出。負 Scale、Scale 大於 Precision 及長整數使用十進位字串判斷。 |
| FS02 | CHAR、NCHAR 鍵只在比較時忽略尾端半形空格，VARCHAR2 保留。複合鍵按欄位個別正規化，鍵值重複時停止輸出。 |
| FS03 | INSERT、MERGE 需對應非空且無預設值的欄位。UPDATE 僅要求鍵與要更新的值。DELETE、SELECT 使用鍵。貼上預覽拒絕重複來源，在欄位設定明確核對後才可重用。 |
| FS04 | 空白工作區不提示。輸入程序、參數或策略後，即使未匯入資料，關閉主視窗也需確認。背景工作區同樣適用。 |
| FS05 | 人工 200 項 JSON 使用相同匯入驗證器核對版本、Build、內容及檔案大小。備註含 Tab 時需確認才將匯出副本轉空格。取消保留原稿並定位項目。 |
| FS06 | 只保留已選擇持久化的物件類型與詳細分頁偏好。切換連線仍清除物件、歷史、快照及驗證狀態。 |
| FS07 | CHECK 定義來自預覽欄位。完整一頁仍標示部分內容，主機拒絕跨區分享。需核實時比較已完整收集的 DDL。 |
| FS08 | 重新載入無法讀取的政策時撤銷驗證。每次寫入及忙碌重試都必須重新確認有效 Profile、焦點、Ticket 和既有剪貼簿保護。 |
| FS09 | Windows NativeAcceptance、DesktopPolicyChecks 和 Phase 2J 均納入負面案例。模擬資料不能代替 Oracle 及實體螢幕驗收。 |
| FS10 | Actions 鎖定至 RC28.6 Push 已執行的提交。CI 與完整驗收使用同一份 requirements.txt。Push、PR 及手動工作流程均建立未簽章 RC，解壓驗證清單及檔案。沒有部署或發佈步驟。 |
| FS11 | 核對同一提交的 40 組必要檢查、D01–D200、32 組佈局、6 個 WebUI、8 個原生場景、重開和 3% 上限。核對各自核准的 Runtime，兩側均須實際讀回剪貼簿。 |
| FS12 | 核對 PR #3 最新 head、main、衝突、Push 與 PR 的 CI、封裝步驟、人工紀錄及核准範圍。保持 Draft，另行批准後才可合併。 |

## 合併、Stable 與回退

READY FOR REVIEW 供人工審閱。請在「工具與說明 → Phase 2J 走查」匯出 ODMS-RC28.7-2J.json。自動 D01–D200 和手動 2J.1–200 各自記錄，不得互相代填。發佈另需獲授權的 Oracle 19c 唯讀 DEV/UAT 隔離、逾時及撤回驗證，實體多螢幕 100%、125%、150% DPI、正式簽章、乾淨 VM 安裝及復原證據。未滿足時 Stable 保持 BLOCKED。

回退前匯出草稿及人工紀錄、撤回分享、逐區斷線、關閉程式，再開啟獨立 RC28.6 副本。保留原有使用者設定和已核准 Profile。不得跨 Build 沿用驗收證據。

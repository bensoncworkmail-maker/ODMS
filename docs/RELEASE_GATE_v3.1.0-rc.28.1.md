# ODMS 3.1.0-rc.28.1 · 驗收與合併準備

本版繼承 [RC28](RELEASE_GATE_v3.1.0-rc.28.md) 的功能與唯讀政策，以 db4d35b981c5372602a27ee492034772d1046a69 為基準。沒有新增資料庫結構、設定檔格式、橋接命令或 HTML 原型。Draft PR #3 保留待審。禁止任意執行及提交。

## 在 Windows 執行一鍵驗收

1. 使用互動式 Windows 桌面。準備 Git、Python 3.12、.NET 10 SDK 及 Desktop Runtime、PowerShell 5.1 與 7、OpenSSL 和 WebView2。首次取得程式、套件與 Chromium 時需要網絡及 GitHub 讀取權限。
2. 雙擊固定提交的 RC28.1 啟動器。測試目錄位於 %LOCALAPPDATA%\ODMS-Acceptance\RC28.1-加上提交前十二碼。核對顯示的版本與 Build。使用原始碼副本時可在已檢閱且乾淨的分支執行 ODMS-Auto-Acceptance.cmd。
3. 預設 F 會完整測試。請勿操作測試視窗或改動驗收副本。R 限定在同一提交上重試可重跑的失敗項，不能用於重新確認略過項目。若要重測剪貼簿，請使用獨立空白工作階段及 F，保留日常剪貼簿。
4. 在 artifacts/acceptance/當輪時間 內檢閱 ODMS_Acceptance.html、acceptance.json、summary.json 與 NativeDiagnostics.zip。測試只用合成資料，個人視窗設定只在記憶體比較。走查備註不要填入個人資料、憑證、連線字串或業務內容。

## 如何核對 CI

固定版本啟動器內附該提交的精簡 push 參照，無須在個人電腦下載整份 CI ZIP。它不包含人工備註或密碼。來源須由負責人核對，摘要及其校驗碼不能證明簽署者身分。

原始碼版依序選用 ODMS_CI_REFERENCE 的 Base64 摘要、artifacts/ci-reference.json 完整 CI 報告、artifacts/ODMS-acceptance-完整提交SHA.zip、已登入的 gh。使用 gh 時只向 github.com 的本專案讀取 desktop-dev.yml 工作流程與產物。若要停用線上查找，先設定 ODMS_CI_FETCH=0。原始輸入無效時不會轉用其他來源掩蓋錯誤。不可用來自其他分支提交或暫時合併提交的報告替代 PR head 的 push 紀錄。

| 狀態 | 判讀與處理 |
| --- | --- |
| MISSING | 沒有參照、無讀取權、產物過期或尚未成功。確認最新同提交 push。 |
| INVALID、MISMATCH | 核對內容、版本、完整 SHA、來源及工作目錄。暫停審查。 |
| DIFF | 逐項核對本機與 CI 的結果。剪貼簿已有內容會保留並略過。 |
| ENV DIFF | 核對 WebView2、DPI、縮放、尺寸、側欄、密度與 DPR。 |
| MATCH | 比對項目一致。仍需審閱正式視覺基準與獨立驗收。 |
| CI ONLY | 本輪為 CI 產物，尚未和本機配對。 |

## 走查與測試對應

從「工具與說明 → Phase 2J 走查」選擇編號範圍。[走查清單](../src/ODMS.WebUI/phase2j.json) 的第 n 筆對應 2J.n。離開工作區前匯出，僅相同版本與 Build 可恢復。離線報告可載入紀錄供對照，關閉即清除。人工匯入不更動原始測試結果。未觀察的項目保持 REVIEW，不能執行的項目記 BLOCKED 及原因。

| 編號 | 實作及自動證據 | 需另行確認 |
| --- | --- | --- |
| 101–110 | 版本啟動器、來源樹、完整及重試流程、設定隔離 | Windows 使用者桌面首次執行 |
| 111–120 | ci_reference.py 與 test_evidence.py 核對 push 及參照來源 | 企業代理、GitHub CLI 權限 |
| 121–130 | ZIP 限制、摘要、資料列、完整性與前後提交檢查 | 實際來源可信度 |
| 131–140 | phase2j.py、NativeAcceptance 與連線管理驗證提示 | 兩個獨立核准的 DEV、UAT 身分 |
| 141–150 | ReadOnlySession、ConnectionPane、DesktopPolicyChecks 的合成時鐘與政策驗證 | 真實租約及關閉提示 |
| 151–160 | MetadataShelf、分享識別碼、撤回及延遲回應測試 | 同名物件與授權方向 |
| 161–170 | 六個 WebUI 畫面、八個原生畫面，並列正式基準與 RC28 量測 | 人工覆核與正式基準批准 |
| 171–180 | 三個 WebView、剪貼簿、舊版設定與重新開啟 | 實體多螢幕移動、100% 至 150% DPI |
| 181–190 | 走查篩選、原因、同版還原及報告對照 | 人工紀錄匯出及來源複核 |
| 191–200 | 三版產物、回歸、診斷、待辦及放行狀態 | 負責人核對最新 PR 與復原準備 |

## 覆核差異

以 RC28 push CI 第 52883703655 次執行的合成截圖作次要對照。可從該輪原始 ZIP 執行 python tests/acceptance/review_evidence.py ZIP路徑，核對輸出的參照資料。現有 layout.json 和 native-reference.json 為正式基準，沒有變更。WebUI 採用同一個 64 × 40 亮度網格及差異演算法。超過 3% 要人工覆核。原生畫面須精確匹配各環境欄位，否則只列出不同欄位。先核對結果分析與參數映射，記下異動原因及觀察。未批准的候選畫面不能取代基準。

## 實機驗收與回退

取得獨立核准後才以原生視窗登入受限的 DEV、UAT 測試環境。各區只持有短期唯讀驗證，各次要求獨立檢查。開啟第三個未連線區，核對背景區草稿及身分。雙方確認比較後撤回再分享同名物件，舊結果應消失。閒置或撤銷一區後，另兩區身分不變。切勿使用正式帳號、直接執行 SQL、提交交易或在報告中記錄敏感值。

合併審查須核對最新 push 與 PR 測試、實機觀察和未完成項。READY FOR REVIEW 只開放人工審閱。正式放行還要完成 Oracle、Windows DPI、簽章、乾淨 VM、安裝及還原驗證。沒有自動合併或發行動作。

回退時先分區匯出需要的草稿及人工走查，撤回分享、中斷所有區並關閉應用程式。切回獨立 RC28 副本，保留現有偏好及核准設定。RC28.1 的 200 項紀錄保留作獨立證據，勿匯入舊版。若涉及授權撤銷，沿用管理員原有流程，勿直接覆蓋或降級設定檔。

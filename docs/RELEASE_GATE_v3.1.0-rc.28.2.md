# ODMS 3.1.0-rc.28.2 · 驗收判定與合併覆核

本版以 [RC28.1](RELEASE_GATE_v3.1.0-rc.28.1.md) 的 `1c0f16041553` 為起點。只調整版本、驗收判定、報告及測試。保留現有工作區、使用者設定、核准 Profile、短期唯讀授權、隔離與撤回流程。禁止直接執行 SQL 或 Commit。沒有資料移轉、基準核准、部署或自動合併。

## Windows 複驗

1. 在互動式 Windows 桌面執行 RC28.2 固定提交 CMD。另可在已核對的乾淨 PR 副本執行 ODMS-Auto-Acceptance.cmd。沿用 Git、Python 3.12、.NET 10 SDK 與 Desktop Runtime、Windows PowerShell 5.1、PowerShell 7、OpenSSL 及 WebView2。首次下載需要網絡及專案讀取權限。
2. 選 F 完整驗收。固定版使用 %LOCALAPPDATA%\ODMS-Acceptance\RC28.2-加上提交前十二碼。不要操作測試視窗或更動驗收副本。R 只重試同一乾淨提交的特定失敗項目，不能取代 F 或補驗略過項目。
3. 在該副本 artifacts/acceptance/本輪目錄核對 ODMS_Acceptance.html、summary.json、acceptance.json 及 NativeDiagnostics.zip。以同一提交的 push CI 作參照，PR 暫時合併提交只供獨立檢查。來源按內附摘要、JSON、ZIP、已登入 gh 的順序檢查。無效參照立即停止，詳見 [RC28.1 來源規則](RELEASE_GATE_v3.1.0-rc.28.1.md#如何核對-ci)。
4. 使用「工具與說明 → Phase 2J 走查」保存本版人工觀察。D01–D200 是自動需求，與 [Phase 2J 的 200 項人工紀錄](../src/ODMS.WebUI/phase2j.json) 分開計算。只載入同版、同一乾淨 Build 的紀錄。勿填寫個人資料、密碼或真實業務內容。

## 如何判讀結果

| 顯示 | 判定與處理 |
|---|---|
| BLOCKED | 必要組別缺失或失敗、重複或錯序的驗收資料、佈局問題、基準檔異動、無效 CI 參照或原始碼不一致。先排除原因再完整驗收。 |
| DIFF | 測試狀態、D 項目、同環境畫面或重開一致性有差異。即使另一張畫面有環境差異，也保留這些發現。 |
| ENV DIFF | 原生環境有差別，沒有其他未解釋的比對差異。若另有剪貼簿保護，會同時列出。以相符環境比對，勿降級使用者的 Runtime。 |
| PROTECTED SKIP | 唯一差異為本機完整原生診斷確認 OCCUPIED 或 CHANGED，CI 讀回成功。保留原有剪貼簿內容，本機仍記 NOT RUN。需補驗時請使用獨立的空白 Windows 工作階段及 F。 |
| CI ONLY、MISSING | CI 尚待配對，或缺乏同提交的有效參照。不得當作一致。 |
| INVALID、MISMATCH | 來源、版本、提交、完整性或資料結構有誤，禁止放行。 |
| MATCH | 同提交的結果一致。兩端同時略過剪貼簿或同時沒有正式畫面基準，仍然不能通過審閱條件。 |

必要測試全部通過與 CI 綠燈分別只說明該層結果。READY FOR REVIEW 還需本機完整執行、乾淨來源、同提交 MATCH、剪貼簿讀回、D01–D200 通過、32 組佈局無異常及全數正式畫面符合門檻。此狀態僅供人工審閱。任何候選畫面、手動走查或局部重試均不能授予合併權限。

## 正式視覺基準覆核紀錄

依 [RC19 原始 Windows 產物](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/51007066589) 核對提交 `2978d8665b4d71b5398574c8fed8d907d5450f4e`。原始 ZIP SHA-256 為 `aaa81d53ac8e3e8700c54637b24d203b5ab0f4dc0ac4adcaf60512a5ebb8c5ec`。原報告的六個 WebUI 網格與 [layout.json](../tests/acceptance/layout.json) 逐一相符。四張原生 PNG 重算後與 [native-reference.json](../tests/acceptance/native-reference.json) 的四組網格相符。兩個檔案的雜湊另由驗收檢查。單獨重建 SHA256SUMS.txt 不會更換基準。

以下記錄 [RC28.1 Windows push](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/52889931492) 與 RC19 實測圖的差異。RC28.2 數字以當輪報告為準。WebUI 以 1440 × 900、標準密度、DPR 1、側欄 212 px 的 64 × 40 亮度網格計算，亮度差大於 22 的格數超過 3% 時需覆核。原型的像素差與網格差分開記錄。

| WebUI | 相對正式基準 | 覆核發現 |
|---|---:|---|
| 結果分析 | 37.50% | 原本上方文字輸入及全寬表格，現有原始日誌頁籤、狀態統計、篩選與右側選取列詳情。核對錯誤列與詳情同步。 |
| 參數映射 | 10.98% | 垂直欄位改為有搜尋的 IN 與 RETURN 表格。核對 53 列摘要、參數順序確認及底部操作列。 |
| 執行策略 | 4.45% | 策略摘要與預覽按鈕重排。保留執行環境、交易模式、失敗處理及警告。 |
| SQL Generator | 3.55% | 分頁列、更多選單及資料區高度改變。核對 25 欄、1 鍵、空白貼上及輸出區。 |
| 工作首頁 | 3.05% | 工作區工具及導覽重整，批次卡片與四步流程保持可見。 |
| 比較與快照 | 1.48% | 在門檻內。兩個來源、交換及開始比較仍可見。 |

以上六張相對 RC28 的輔助量測均為 0%，只能判斷在既有量測精度下未新增差異。前五張仍須基準負責人覆核。

原生首頁、參數映射、窄視窗和重開的正式基準高度是 634 px。RC28.1 Windows CI 高度為 636 px，保留 ENV DIFF。核對映射工具列、底部動作以及重開後布局。範本庫、未連線的 Explorer 入口、SQL Generator 和貼上映射尚無正式原生基準，保留 MISSING。核對左右欄、未核准時連線停用、空白資料格及未確認前禁止套用。新截圖只能作候選，不拉伸、不裁切、不同環境不互代。

## 合併前及正式發佈

- 核對 PR #3 最新提交、main、push 與 PR 測試，檢查有無衝突或新失敗。審閱原始畫面、差異與人工紀錄。基準更新需另案核准場景、環境及來源。
- 有獨立授權後，才以核准 DEV/UAT 唯讀身分驗證多工作區、逾時、撤回及身分隔離。另以實體螢幕確認 100%、125%、150% DPI。不得以瀏覽器縮放代替。
- 正式發佈仍需簽章、乾淨 VM 安裝、啟動及回復驗證。未完成前 Stable 保持 BLOCKED。
- 回退時匯出尚未保存的走查和草稿，撤回分享並逐區斷線，關閉應用程式。回到獨立 RC28.1 副本，保留原有偏好及核准設定，勿跨版本匯入驗收結果。無須修改資料庫。

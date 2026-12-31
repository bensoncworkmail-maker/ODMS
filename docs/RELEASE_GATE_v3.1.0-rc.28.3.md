# ODMS 3.1.0-rc.28.3 · Final Acceptance & Merge Preparation

本次沿用 [RC28.2](RELEASE_GATE_v3.1.0-rc.28.2.md) 的功能與設定。僅更新版本、歷史、驗收判定、測試、報告及文件。[PR #3](https://github.com/bensoncworkmail-maker/ODMS/pull/3) 保持 Draft。沒有執行 SQL、Commit、基準自動核准、資料移轉或部署。

## Windows 一鍵驗收

1. 在獨立的互動式 Windows 工作階段雙擊固定提交的 ODMS_RC28.3_Auto_Acceptance.cmd。需要 Git、儲存庫讀取權限、Python 3.12、.NET 10 SDK 及 Desktop Runtime、Windows PowerShell 5.1、PowerShell 7、OpenSSL 與 WebView2。首次執行需要下載依賴。準備沒有剪貼簿內容的工作階段，不清除使用者剪貼簿。
2. 預設 F 執行完整驗收。請保持桌面可用，讓測試自行切換視窗。目錄為 %LOCALAPPDATA%\ODMS-Acceptance\RC28.3-提交前十二碼。若提交、版本或原始碼不符，停止並保留現場。R 僅重試同一乾淨提交的特定失敗項目，不能補驗略過、取代 F 或授予合併資格。
3. 核對每輪 artifacts/acceptance/時間戳 下的 ODMS_Acceptance.html、summary.json、acceptance.json、原生 PNG 和 NativeDiagnostics.zip。固定版內附已核對的同提交 push CI 摘要。儲存庫版 ODMS-Auto-Acceptance.cmd 僅測試目前副本，沿用[參照來源順序](RELEASE_GATE_v3.1.0-rc.28.1.md#如何核對-ci)。禁止以 PR 暫時合併提交代替 push 提交。CI 綠燈與本機放行分開判定。
4. 保留「工具與說明 → Phase 2J 走查」的 200 項人工紀錄。請只匯入本版本、本提交的紀錄。D01–D200 是自動需求，不能代填人工結果。請勿上載真實業務內容、帳號、憑證或私人剪貼簿。

## 正式視覺基準覆核紀錄

對照 [RC19 Windows](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/51007066589)、[RC28.1 Windows](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/52889931492)、[RC28.2 push](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/52894557348) 和 [RC28.2 PR 測試](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/52894563396)。已重算原始 RC19 六個 WebUI 網格及四張原生 PNG，結果與原正式檔一致。原檔雜湊詳見 [RC28.2 覆核紀錄](RELEASE_GATE_v3.1.0-rc.28.2.md)。下表是 RC28.2 對原正式基準的量測，RC28.3 以當輪證據為準。

| WebUI 場景 | 對 RC19 | 觀察及核准處置 |
|---|---:|---|
| 結果分析 | 37.50% | 原始日誌與模擬工具分開，53 筆中第 7 列 DEMO0006 與右側例外明細一致。已採用新版分欄。 |
| 參數映射 | 10.98% | P_PERSON_ID 映射至 PERSON_ID，RETURN 與日誌在同一表格，確認順序及底部動作仍可見。已更新。 |
| 執行策略 | 4.45% | 右側摘要及預覽重排，DEV、ROLLBACK TO、失敗策略及警告仍可見。已更新。 |
| SQL Generator | 3.55% | 分頁及工具列調整，25 欄、1 鍵、空白貼上區及輸出區保留。已更新。 |
| 工作首頁 | 3.05% | 導覽縮減，四步流程及常用操作保留。已更新。 |
| 比較與快照 | 1.48% | 兩個來源、交換和開始比較仍可見。在門檻內，保留原基準。 |

WebUI 使用 1440 × 900、DPR 1、標準密度及 212 px 側欄。64 × 40 亮度網格的差值大於 22 才計入，超過 3% 須覆核。76 格為 2.97%，77 格為 3.01%。原型的像素差與正式網格差異分開。相對 RC28.1 push 和 RC28.2 PR，RC28.2 push 的 6 個 WebUI 與 8 個同環境原生場景網格差異均為 0%。此精度不保證逐像素一致，例如貼上映射有一列底色差異。

| WebView2 場景 | 原判定 | 覆核觀察 |
|---|---|---|
| 首頁 | ENV DIFF | 流程與兩個起始操作可見。 |
| 參數映射 | ENV DIFF | 程序選擇、名稱、進階設定及底部導覽可見。 |
| 窄視窗 | ENV DIFF | 導覽收合，四步流程與底部按鈕可用。 |
| 重開 | ENV DIFF | 與同輪窄視窗相同環境，網格差異 0%。 |
| 範本庫 | MISSING | 清單與預覽兩欄可辨，插入與開啟編輯器動作可見。 |
| 未連線 Explorer 入口 | MISSING | 無可用 Profile 時連線與診斷停用，仍可管理 Profile。 |
| SQL Generator | MISSING | DEMO.T_SAMPLE 兩欄、零筆、貼上區與輸出區正確。 |
| 貼上映射 | MISSING | 9 欄映射至 2 欄，7 欄不輸出，未勾確認前套用停用。 |

原 RC19 高度 634 px。RC28.2 push 的 WebView2 為 158.0.4370.61，96 DPI、縮放 1、DPR 1、側欄 66 px，一般及窄視窗分別 1028 × 636、944 × 636。本機覆核的 WebView2 為 159.0.4402.78，一般視窗 1184 × 636、側欄 212 px，窄視窗 944 × 636、側欄 66 px。兩者分開記錄。不可拉伸或裁切畫面、降級使用者的 Runtime 或放寬匹配條件。

**核准範圍**　2026-12-31 完成技術覆核。專案負責人已明示核准上述五個 WebUI 場景及兩套各八個原生場景，來源均為 RC28.2 提交 dbc3f55cb2bf80dd5bacfe4b829003199122a05d。五個 WebUI 使用 Windows push CI 的原始亮度網格，保留比較與快照的 RC19 網格。WebView2 使用上述 CI 158 和本機 159 的原生合成 PNG 分別重算，不把本機資料套用到 CI。保留 RC19 原有四組，共二十組原生基準。沒有上傳本機截圖或驗收包。核准不包括其他環境、新版本臨時截圖、Oracle 連線、正式發佈或合併授權。

| 檔案 | SHA-256 |
|---|---|
| RC28.2 Windows push 原始 ZIP | 3ad8fc683fd251e19d7d30a607e29bd3271ca53fb3566b28b371b6127dbe66d6 |
| [layout.json](../tests/acceptance/layout.json) | 4f8bf27d641c9f1afcdc0f2491311a174a24a89d065c1562b3e106ffcefc63f7 |
| [native-reference.json](../tests/acceptance/native-reference.json) | 49f696bf23b89822d21a531444050b1b415cec8a75edd5ca26ce7501932206d7 |

以原檔執行下列唯讀核對。第一個參數需要 RC28.2 push ZIP，第二個參數可選，限已核准的本機 RC28.2 驗收包。核對 PNG 的 SHA-256 以及逐張重算的網格，不寫入基準。保留原始 ZIP 於受控位置，以免 CI 產物到期後無法重現。RC28 候選一律僅作追溯參考。

```text
python tests/acceptance/review_evidence.py --verify-rc282 ODMS-acceptance-dbc3f55cb2bf80dd5bacfe4b829003199122a05d.zip "result(1).zip"
```

## 放行判定及回退

- 逐一重算 6 個 WebUI 網格相對正式基準的差異。核對 8 張原生 PNG 與擷取時的 SHA-256、尺寸、場景、DPI、Runtime、縮放、側欄、密度及 DPR，重算重開差異。對照同輪原生診斷、工作區隔離與剪貼簿結果。缺漏或不一致時 BLOCKED。基準檔指紋須與同一提交的 CI 一致。候選量測不能使測試通過。
- 40 項必要檢查、D01–D200、32 組佈局、6 + 8 個正式畫面、本機完整乾淨 F、剪貼簿讀回及同一提交 MATCH 都通過才可 READY FOR REVIEW。ENV DIFF、MISSING、DIFF、PROTECTED SKIP 仍待處理。剪貼簿 OCCUPIED 或 CHANGED 保留內容及 NOT RUN，不能當作成功。完整判定沿用 [RC28.2 規則](RELEASE_GATE_v3.1.0-rc.28.2.md#如何判讀結果)。
- 合併前再核對 PR head、main、兩條 Workflow、衝突、人工走查及基準核准紀錄。另行授權後才可在 Oracle 19c DEV/UAT 以核准唯讀身分驗證多區隔離、逾時及撤回，並於實體多螢幕核對 100%、125%、150% DPI。Stable 另須簽章、乾淨 VM 安裝、啟動及復原證據。此流程不會將 PR 轉為 Ready、合併或發佈。
- 回退前匯出未保存的走查和草稿，撤回分享、逐區斷線並關閉應用程式。改由獨立的 RC28.2 副本啟動，保留原有偏好及核准設定，避免跨版匯入驗收結果。無須變更資料庫。

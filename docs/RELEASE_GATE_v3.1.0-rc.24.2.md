# RC24.2 · Native Acceptance Reliability & Diagnostics

延續 [RC24.1](RELEASE_GATE_v3.1.0-rc.24.1.md) 的安全、基準及人工覆核要求。Windows Desktop 保持唯讀。無 Oracle、橋接、個人設定或正式功能變更。只供 Draft PR #3 驗收。

1. 使用獨立 Windows 互動桌面啟動 ODMS-Auto-Acceptance.cmd。F 完整驗收。請勿切換前景視窗。剪貼簿已有資料或狀態改變時保留內容並記錄略過。若為空白，測試會留下五個合成 DDL。
2. 查看 artifacts/acceptance 下本輪時間戳目錄的報告、native-diagnostics.json 與 NativeDiagnostics.zip。VIEW 只表示開始量測，CAPTURE 表示有輸出。通過還需完成標記、正常結束、有效的八個影像及環境檢查。實際剪貼簿讀回獨立判定。
3. 失敗時查看最後到達的階段、分類、例外類別、HRESULT、可用行號與視窗資料。ZIP 僅包含指定欄位和可用的隔離測試 PNG。failure.png 是失敗時畫面，last-*.png 是最後擷取畫面。無可用影像時只保存 JSON。未取得的資訊不得推定為成功。分享前請先檢查內容。
4. R 只重試相同乾淨提交上最近一次本機完整驗收的可重試失敗項目。缺少前置條件、變更版本或工作樹時使用 F。重試結果不取代完整驗收。未授權的 Oracle、實機多螢幕 DPI、簽章及 Stable 均不得自行放行。
5. 需要回復時另開 RC24.1 49e325d2a147 的隔離預覽，保留原有證據，不重設現有使用者目錄或核准基準。

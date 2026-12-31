# ODMS 3.1.0-rc.28.5 · Final Merge Readiness · 方案 C

延續 [RC28.4 驗收環境、先決條件及 VM 安裝限制](RELEASE_GATE_v3.1.0-rc.28.4.md) 和 [RC28.3 核准基準](RELEASE_GATE_v3.1.0-rc.28.3.md)。本版取代跨核准環境必須使用相同 Runtime 重測的規則。功能凍結，不更改既有設定、Profile、橋接授權、撤回、工作區隔離或 DEV/UAT 唯讀政策。禁止直接執行與提交。

## Windows 操作

1. 在獨立的互動式 Windows 工作階段停用剪貼簿分享，雙擊 ODMS_RC28.5_Auto_Acceptance.cmd。固定版驗證 Git 提交、樹、版本、完整性及成功的同提交 Push 參照。在 %LOCALAPPDATA%\ODMS-Acceptance 下建立獨立副本。儲存庫內的 ODMS-Auto-Acceptance.cmd 只測目前副本。
2. 選 F 完整驗收、S 沿用系統 WebView2。若剪貼簿非空或忙碌，可選 C 繼續並保護、R 重新檢查或 Q 停止。不要清空有用內容。固定版本 V 只適用預先配置的專用 VM。無須降級本機 WebView2。
3. 若讀回為 NOT RUN，另開獨立空白工作階段，在第一層選 B。預檢只計算格式數，非空或忙碌時只允許 R 重新檢查或 Q 停止。通過後重跑完整 F。本輪執行期間請勿複製資料。原生保護仍會核對變更序號，僅在空白時測試五筆合成 DDL。Windows 跨程式剪貼簿存取無法保證原子性。保護略過時須重新完整驗收。第一層 R 僅重試失敗組別，無法補驗或放行。
4. 在 artifacts/acceptance/本輪時間戳 內核對 ODMS_Acceptance.html、summary.json、acceptance.json、原生 PNG 和 NativeDiagnostics.zip。不要合併不同輪次的證據或上傳私人剪貼簿內容。200 項人工走查另行保留，不由自動檢查代填。

## 三項獨立判定

| 欄位 | 通過條件 | 保留限制 |
|---|---|---|
| functionalParity | 同一提交、同版、乾淨的本機完整驗收與成功 Push 比對。非剪貼簿檢查一致，D01–D200 完整，32 組佈局及六個 WebUI 量測一致 | 僅 CI 為 CI ONLY。缺少、不完整、失敗或不同提交不得放行 |
| environmentStatus | APPROVED 或 APPROVED VARIANT。兩端各自使用一套完整的核准環境，八個原生場景都符合正式基準 | 保留實際差異，不跨環境比像素。未知、混用、未核准、漂移超標不通過 |
| clipboardAcceptance / ciClipboardAcceptance | 本機與 Push 都要有實際讀回 PASS，且本輪診斷可核對 | OCCUPIED 或 CHANGED 保留 NOT RUN。即使雙方都略過也不能通過 |

兩套環境為 WebView2 158.0.4370.61（一般內容 1028 × 636、側欄 66）和 159.0.4402.78（1184 × 636、側欄 212）。窄視窗及重開均為 944 × 636、側欄 66。逐一核對像素尺寸、96 DPI、縮放 1、CSS 視窗、側欄、密度 0 及 DPR 1。保留正式檔指紋、舊基準、原生 PNG 重算、WebUI 網格、診斷一致性與重開檢查。各項上限仍為 3%。保留原始環境欄位差異、保護原因和檢查差異，不把跨版記為相同環境。

同版同提交的乾淨本機完整驗收，須通過 40 組必要檢查、三項判定、證據稽核及所有原有條件，才可標示 READY FOR REVIEW。僅供人工審閱，不代表批准合併或 Stable。保留 Draft，核對 head、main、Push 與 PR 暫時合併提交的 CI、衝突、人工紀錄和授權範圍。Oracle 19c 唯讀 DEV/UAT、實體多螢幕 DPI、簽章、乾淨 VM 安裝及復原須獨立驗收。

回退時保存草稿及人工紀錄，撤回分享並逐區斷線，關閉程式後使用獨立 RC28.4 副本。無資料庫移轉，不跨版本匯入驗收結果。

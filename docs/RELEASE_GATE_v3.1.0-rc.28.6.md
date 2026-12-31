# ODMS RC28.6 · Clipboard Acceptance Finalization

沿用 [RC28.5 三項判定](RELEASE_GATE_v3.1.0-rc.28.5.md) 和 [既有先決條件、兩套核准 Runtime 及 VM 限制](RELEASE_GATE_v3.1.0-rc.28.4.md)。只調整驗收工具，不更改使用者設定、Oracle 唯讀身分、橋接授權、隔離及撤回。Direct Execution 和 Commit 維持禁用。

## 操作

請在獨立互動式 Windows 工作階段停用剪貼簿共享，保留有用的內容。雙擊 ODMS_RC28.6_Auto_Acceptance.cmd。固定版核對 PR 提交、樹、版本、來源清單和內附的成功 Windows Push 紀錄。使用原有系統 WebView2，毋須降級。儲存庫內的 ODMS-Auto-Acceptance.cmd 驗收目前副本，無固定 Push 參照時不可補驗。

| 選項 | 用途 |
|---|---|
| F | 首次完整回歸。選 S 沿用系統版，V 只供已備妥固定版本的隔離 VM。若非空或忙碌，可選 C 保護並繼續、R 再檢查、Q 停止 |
| B | 同一固定版 CMD、同一副本與 Windows 帳戶，僅在最近完整驗收因 OCCUPIED 或 CHANGED 略過讀回時使用。沿用原 S 或 V，不需再選。非空時只允許 R 再檢查或 Q 停止 |
| E | 先確認空白再跑完整回歸，保留上版 B 的功能 |
| R | 僅重試同提交可重試的失敗項目，不計入放行證據。其後須重新完整驗收 |

若 F 已在本機實測通過，無需 B。預檢時與執行期間均不要複製或截圖。診斷只顯示階段、狀態與序號是否改變，無法辨識是哪個程式寫入。程式不清空、不備份既有剪貼簿。不會將既有內容或合成 SQL 寫入診斷。Windows 跨程式操作並非原子交易，原生保護仍在寫入前與每次重試時執行。

## B 的核對程序

1. RC28.6 的乾淨本機 F 或 E 須有 40 組必要檢查、D01–D200、32 組佈局、六個 WebUI 網格及八個原生場景全數合格。Push 必須同版同提交且剪貼簿實測 PASS。只接受功能 MATCH、核准環境、唯一檢查差異為受保護的本機讀回。保留 APPROVED VARIANT 欄位差異和 3% 門檻。
2. Windows DPAPI 以目前使用者範圍保護本機摘要，存於 artifacts/clipboard-base.dpapi。摘要涵蓋副本、提交、樹、版本、完整驗收時間目錄、參照、建置目錄、驗收 JSON、診斷和八個原生 PNG 的指紋。這是本機一致性檢查，無法替代受信任的外部簽章。不要上傳此檔。舊版、其他副本、較新的未完成驗收、缺件或不一致均停止，請重新跑 F。
3. B 不安裝依賴、不重建、不重跑其餘 WebUI 測試。只執行已核對的 NativeAcceptance，重新檢查主機政策、焦點切換、五筆合成 DDL、八個原生場景、重開、工作區及設定隔離。每輪使用獨立識別碼，核對原生程序回報的起訖標記、讀回事件及診斷。要求與 F 相同的核准環境，逐場景核對正式檔、PNG、漂移及重開結果。核對原始證據前後一致。缺失、矛盾、設定或來源變更均不給予補驗資格。
4. 完整驗收保留於 artifacts/acceptance/時間戳。B 在 artifacts/clipboard/時間戳 另存 retest.json、ODMS_Clipboard.html、診斷及 ClipboardEvidence.zip。ZIP 內分開保存原驗收的必要證據和補驗結果，不改寫原始 NOT RUN。請只交付該 ZIP 供覆核。再次受保護時仍為 REVIEW，可在獨立空白工作階段再選 B。原生失敗請檢視當輪診斷，無合格紀錄時選 F。

## 合併及回退

READY FOR REVIEW 僅供人工審閱。維持 Draft。人工 200 項走查、核准的唯讀 Oracle 19c DEV/UAT、實體多螢幕 DPI、簽章、乾淨安裝及復原另行核對。不得以自動紀錄代填人工批准。回退前保存草稿和人工紀錄、撤回分享、逐區斷線，再使用獨立 RC28.5 副本，不沿用補驗證據。無資料庫移轉。

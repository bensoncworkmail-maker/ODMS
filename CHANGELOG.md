# Change history

## 3.1.0-rc.28.7 — Final Stabilization (2026-12-31)

- FS01–03　SQL Generator 依 Oracle NUMBER 精度及小數位檢查輸入，拒絕隱含捨入，依 CHAR、NCHAR 和複合鍵檢查重複。依操作區分必要映射，重用來源須確認。
- FS04–06　保護未載入資料的批次參數及策略草稿，保留使用者選擇儲存的 Explorer 分頁偏好。人工紀錄匯出前用相同版本、Build 和匯入規則回讀，經同意才在副本轉換 Tab。
- FS07–08　CHECK 條件預覽不作跨區完整快照。授權撤回、設定無法讀取或 DDL 複製重試時重新核對有效身分及權限。
- FS09–12　補充負面測試，固定驗收依賴，Windows CI 驗證未簽章封裝。沿用 3% 正式門檻、剪貼簿保護及唯讀政策。合併和 Stable 仍需分開覆核。

## 3.1.0-rc.28.6 — Clipboard Acceptance Finalization (2026-12-31)

- 方案 C。固定版 CMD 的 B 僅重新執行原生剪貼簿及其必要檢查，沿用最近一次符合條件的同版完整驗收，保留完整原檔。E 保留空白預檢後完整執行，取消預設倒數。
- 即時顯示預檢、建置後、原生測試前、焦點交接、保護及五筆合成 DDL 讀回狀態。診斷不儲存剪貼簿內容或變更序號。
- 核對 Windows 使用者保護的本機紀錄、原始碼、建置、同提交 Push、原生診斷、八個場景與視覺證據。覆核門檻維持 3%。保留所有唯讀、權限、偏好及工作區隔離檢查。業務功能凍結。

## 3.1.0-rc.28.5 — Final Merge Readiness · Plan C (2026-12-31)

- 分列同提交功能一致性、精確環境核准與 Windows 剪貼簿讀回。兩端分別通過八場景核准基準時保留 APPROVED VARIANT 及實際差異。未知或混合環境仍須覆核。
- 保護略過維持 NOT RUN。B 先確認剪貼簿空白，再完整重跑。禁止拼接證據。保留重開一致性檢查、正式基準與 3% 門檻。
- 功能凍結。沿用 DEV/UAT 唯讀政策、工作區隔離、使用者設定和系統 WebView2，Direct Execution 與 Commit 維持禁用。

## 3.1.0-rc.28.4 — Final Merge Readiness (2026-12-31)

- 依實際 WebView2 Runtime 設定原生測試視窗，逐場景列出本輪與同提交 Windows push 的實際差異，維持完整環境配對及 3% 門檻。
- 完整驗收前可重新檢查剪貼簿。合成 DDL 寫入前核對變更序號，保留原有內容。略過、未讀回及不一致的驗收紀錄均無法放行。
- 沿用 RC28.3 正式基準、既有設定、DEV/UAT 唯讀政策、工作區隔離、撤回及 Direct Execution / Commit 禁用限制。維持功能凍結。

## 3.1.0-rc.28.3 — Final Acceptance & Merge Preparation (2026-12-31)

- 依核准的 RC28.2 實測更新 5 個 WebUI 基準及兩套各 8 個原生場景。保留比較與快照、原有 4 個原生基準及 3% 門檻。
- 驗收時重新計算亮度網格差異，核對原生影像、視窗環境、重開量測及剪貼簿診斷，拒絕不完整或不一致的證據。
- 固定版驗收與同一提交的 Windows push CI 配對，報告分開顯示視覺覆核、PR 準備狀態及 Stable 待辦。
- 維持功能凍結。沿用偏好、核准 Profile、DEV/UAT 唯讀、工作區隔離、撤回及 Direct Execution / Commit 禁用限制。

## 3.1.0-rc.28.2 — Acceptance and Visual Baseline Review (2026-12-31)

- 將剪貼簿保護略過、原生環境差異、測試結果差異分開判定。保留 NOT RUN，缺少必要證據或有失敗時阻止放行。
- 針對 6 個 WebUI 及 8 個 WebView2 場景覆核正式基準來源、環境與差異。保留原基準及 3% 門檻，未新增或自動核准畫面。
- 統一驗收報告、摘要與 CMD 顯示的合併待辦。完整驗收、獨立實機驗證與正式發佈分開處理。
- 沿用 RC28.1 功能、走查範圍、偏好、DEV/UAT 唯讀政策及 Direct Execution / Commit 禁用限制。

## 3.1.0-rc.28.1 — Acceptance and Merge Review (2026-12-31)

- 2J.101–130 · 一鍵驗收核對相同提交的 push CI、來源、範圍及完整性。支援內附摘要、JSON、ZIP 與 GitHub CLI。
- 2J.131–160 · 驗證後再次檢查設定與租約，跨區比較綁定每次分享，隔離第三個工作區及撤回後回應。
- 2J.161–180 · 加入 RC28 合成畫面對照、環境差異、原生三工作區與剪貼簿診斷。保留核准基準及 3% 門檻。
- 2J.181–200 · 走查擴至 200 項，提供範圍、待辦、原因及同版紀錄匯入。分開列示自動測試、人工觀察與正式放行限制。
- 保留裝置偏好與核准設定。無 DB 結構變動，Direct Execution / Commit 仍停用。

## 3.1.0-rc.28 — Connection Management & Independent Workspaces (2026-12-31)

- 2J.1–30 · 連線清單、搜尋、環境篩選、快速草稿與進階設定、增量核准匯入。
- 2J.31–60 · 同一個原生視窗最多三個工作區，分開驗證、計時及保存分頁。可確認分享與撤回完整中繼資料，進行跨工作區比較。
- 2J.61–80 · 十一個主要入口、工具與說明、偏好設定及介面配置備份。原驗收、開發及核准查詢功能仍可存取。
- 2J.81–100 · 工作區隔離、比較授權、測試與驗收。限核准 DEV/UAT，Direct Execution / Commit 仍停用。

## 3.1.0-rc.27.1 — Workspace Review & Reliability (2026-12-24)

- 2I.101–140 · 走查首頁、雙欄對照、物件差異、跨頁編輯、範圍與驗證。
- 2I.141–180 · 匯入映射、批次策略、錯誤分析與修正、範本及連線狀態。
- 2I.181–200 · RC27 歷史紀錄、視覺檢查、環境與重試演練、快速切換及放行檢查。
- 200 項可搜尋、記錄及匯入匯出。演練只使用隔離資料，不連線或修改驗收基準。

## 3.1.0-rc.27 — Developer Productivity & Workspace Completion (2026-12-24)

- Phase 2I.1–35 · 方案 C 首頁、釘選、工作區搜尋、物件參照及原有工具切換。
- 2I.36–75 · 多草稿、補全、比較及跨頁取代預覽。資料格支援範圍編輯、貼上差異、批量填入、驗證及分批預覽。
- 2I.76–100 · 批次及結果核對、驗收紀錄配對、歷史圖像按需載入及 100 項隔離走查。
- 保留 RC26.1 原有工作區、偏好及安全限制。演練不連線，不改變交易或正式驗收。

## 3.1.0-rc.26.1 — Acceptance Review & Diagnostics (2026-12-24)

- Add Phase 2H.101–200 from prototype v17, including the RC26 evidence dashboard, visual comparison and session review history.
- Extend the guided desktop checklist to 200 scenarios with scoped filtering, v17 exchange and backward-compatible v16 review. Retain the RC26 tools and 2G records.
- Historical screenshots, simulations and imported reviews never grant approval. Direct Execution and Commit remain disabled.

## 3.1.0-rc.26 — Workspace Consistency & Productivity (2026-12-24)

- 2H.1–20 · 統一導覽及工具列，SQL 編輯器加入參照搜尋與暫時專注模式，還原時保留原有偏好。
- 2H.21–40 · 分開原始日誌與模擬工具，整合結果篩選和明細，保留回滾證據與唯讀物件限制。
- 2H.41–70 · 將貼上映射、批次、核對、範本、快照、AI 與核准連線納入跨工作區走查。
- 2H.71–90 · 新增 100 項可定位情境、PNG / WebP 人工附件、獨立走查紀錄及視覺對照。保留 2G 全部 200 項。
- 2H.91–100 · 新增 Windows 隔離預覽、版本攔截與失敗重試演練。演練和人工紀錄不會變更正式驗收。

## 3.1.0-rc.25.1 — Workflow Refinement & Visual Acceptance (2026-12-24)

- 2G.101–120 · SQL 物件單擊選取、雙擊插入，保留選區、限定名稱及欄位分隔，支援收合和調整參照區。
- 2G.121–140 · 結果狀態、放大、明細與來源定位。修正草稿仍限目前批次的失敗回滾列。
- 2G.141–160 · 人工走查支援篩選、進度、續查與逐項 PNG，人工註記與正式證據分離。
- 2G.161–190 · 改善映射來源寬度、預覽篩選、鍵盤焦點與窄版操作。
- 2G.191–200 · 依驗收紀錄顯示瀏覽器偏差及原生環境，新增工作區自測。保留唯讀、簽核及發佈限制。

## 3.1.0-rc.25 — Developer Workflow & Acceptance Completion (2026-12-23)

- Phase 2G · 開發工作區新增 SQL 高亮、行號、搜尋取代、分頁復原、物件與範本插入、原稿並排比較。
- 快照支援命名、時間、同步捲動與差異定位。從結果追蹤批次、錯誤來源及待修正資料。
- 唯讀連線增加時限提示、診斷分類及失效管理，保留本機草稿。禁止直接執行及提交。
- 驗收中心分開呈現匯入的自動證據、100 項人工走查及視覺審查副本。正式基準與 Stable 不會由介面放行。

## 3.1.0-rc.24.2 — Native Acceptance Reliability & Diagnostics (2026-12-23)

- Windows 原生驗收分開記錄測試階段、視窗與畫面擷取完成狀態，保留 Runtime、DPI、縮放及實際尺寸。
- 改善視窗啟用及畫面就緒等待。剪貼簿非空時保留內容，明確標示略過原因。
- 完整及重試報告附原生診斷與隔離測試 ZIP，排除原始日誌、剪貼簿內容、個人設定及連線資料。
- 保留原有唯讀、來源、權限、視覺基準及發佈門檻。重試後仍需完整驗收。

## 3.1.0-rc.24.1 — Phase 2F.101–2F.160 · 工作區與視覺驗收 (2026-12-23)

- 整合範本操作，對齊映射檔案與名稱，分類保留單行。SQL Generator 收納次要操作並改善短視窗輸出。
- 貼上資料分欄顯示來源、配對狀態及樣本，保留固定核對列與重複來源限制。
- 批次預覽分開顯示選取、映射與 SQL 狀態。調整程序搜尋及物件操作列，保留既有權限與安全確認。
- 驗收報告 v13 增加工作區量測及原生基準待辦，沿用原核准基準。

## 3.1.0-rc.24 — Phase 2F.26–2F.100 · 工作區與驗收 (2026-12-23)

- 貼上映射分開顯示目標與來源，固定核對列。整合範本操作，區分批次映射與 SQL 範本。
- 程序搜尋可調整分隔線、最大化及鍵盤選取。批次依步驟配置寬度、篩選參數及搜尋 SQL。
- Database Explorer 分離物件標題及操作。延續唯讀中繼資料、DDL 多選、映射與交易核對流程。

## 3.1.0-rc.23 — Phase 2F.1–2F.25 · 驗收與映射工作區 (2026-12-23)

- 延續 RC22.3。對齊範本庫與更多，移除分隔線，縮減映射引導高度，統一工作區捲動條。
- 驗收環境可修復 pip，損壞的驗收 venv 先隔離再重建一次。保留原有使用者設定。
- 加入五個工作區的原生截圖、版面量測、DE 追蹤、設定隔離檢查及診斷摘要。未核准環境仍須覆核。

## 3.1.0-rc.22.3 — One-click Copy DDL · DE61–DE70 (2026-12-23)

- 取得單筆或多筆定義後，若 ODMS 持續在前景，待中繼資料作業完成即複製。短暫忙碌時有限等待。
- 切換視窗後保留預覽，返回 ODMS 按「確認複製」才寫入剪貼簿。關閉或取消會停止待處理的重試。
- 分開顯示焦點、連線、定義失效與剪貼簿狀態，加入連續複製與切換視窗驗收。RC21 維持暫停。

## 3.1.0-rc.22.2 — Clipboard & Export Reliability · DE51–DE60 (2026-12-23)

- Desktop 使用 Windows 原生剪貼簿複製單筆及多筆 DDL。僅引用本次已授權的完整定義，遇到忙碌時有限重試，保留預覽與手動全選功能。
- DDL ZIP 使用本機日期時間，處理同名下載，保留覆寫確認，分別顯示 DDL 取得與檔案儲存結果。
- 新增剪貼簿、檔名及下載狀態回歸測試。RC21 持續暫停。

## 3.1.0-rc.22.1 — Database Explorer · DE41–DE50 (2026-12-23)

- ZIP 預設沿用物件名稱，可勾選序號。清理檔名後如有重複，僅為衝突項目加上後綴。
- 區分目前物件與多選複製，顯示筆數及字元數。剪貼簿寫入失敗可重試、全選或另存 SQL。
- 未完整取得的 DDL 維持封鎖，僅在明確選擇後複製其餘成功項目。新增 ZIP、剪貼簿與 Windows 驗收。RC21 繼續暫停。

## 3.1.0-rc.22 — Database Explorer · DE01–DE40 (2026-12-23)

- 依物件類型記憶詳細分頁，新增預覽重用、鍵盤多選、已選清單與已載入物件篩選。
- 增加欄位及程序選單、同類物件比較、資料表摘要及授權 DDL 的 SQL／ZIP 匯出，逐項標明略過的定義。
- 保留唯讀與身分驗證，SQL 僅供審閱。RC21 Phase 2F 維持暫停。

## 3.1.0-rc.20 — Phase 2E · Desktop workspaces (2026-12-22)

- 整合範本搜尋、收藏、最近使用及預覽。統一物件、產生器及草稿分頁操作，收合目標時釋放資料區空間。
- 貼上不同結構的資料前核對映射及未使用來源，保留撤銷與驗證。程序搜尋支援分頁、分類、鍵盤、簽名及映射核對。
- 增加五個工作區的自動驗收。保留原有使用者設定、身分檢查及禁止直接執行政策。

## 3.1.0-rc.19 — Unified design and visual acceptance (2026-12-22)

- 套用共用色彩、字級、按鈕、提示及自適應導覽。首頁可直接貼上，映射工具列整合範本操作。
- 增加六項介面及安全證據、分尺寸原生畫面比較與 PR 審查條件，保留唯讀限制及獨立發佈審查。

## 3.1.0-rc.18 — Advanced Automated Acceptance (2026-12-22)

- 擴充物件瀏覽、SQL Generator、批次核對與設定還原的操作測試，追蹤 D01–D200 驗證依據。
- 新增原生 WebView2 截圖、縮放及重開比較，使用隔離設定並保留所有唯讀限制。
- 自動檢查驗收環境，分開列出 PR 審閱與 Stable 發佈條件，保留人工驗收項目。

## 3.1.0-rc.17 — Acceptance Recovery and Evidence (2026-12-22)

- 修正 Windows PowerShell 5.1 將空白執行清單誤判為一項的問題。加入雙版本 Connector 驗證與拒絕案例。
- 分項列出政策測試，自動保存遮蔽後的失敗摘要，支援重試及同版本 CI 結果比較。
- 補充 57 項需求的檢查，報告列出合併前待確認事項。維持唯讀、人工審批與既有使用者設定。

## 3.1.0-rc.16 — Automated Acceptance and Visual Regression (2026-12-22)

- 新增 D01–D200 驗收對照、離線 HTML 報告、原型與實際畫面比較及一鍵驗收。
- Windows 測試在獨立暫存目錄開啟 WPF 與 WebView2。保留原有使用者設定、唯讀政策及人工發佈限制。

## 3.1.0-rc.15 — Batch Studio v7 (2026-12-22)

- 程序大綱支援搜尋、類型篩選、闊度記憶及送至批次處理，套用前可核對簽名及 Overload。
- 批次處理分開輸入、輸出與業務成功碼，提供逐列預覽、階段檢查、錯誤定位及三種 SQL 格式。
- 新增受限制的 SELECT 腳本預覽及本機結果分析，可篩選、複製或匯出 CSV。保留原有範本及最終覆核，沒有新增資料庫執行權限。
- SQL 標頭使用目前版本與建置識別，僅手動交易模式顯示提交提示。

## 3.1.0-rc.14 — Explorer tabs and clipboard import (2026-12-22)

- Database Explorer 的 11 個物件詳細頁籤使用英文，提供中文提示，保留原有操作及訊息語言。
- 批次匯入可直接按 Ctrl + V 或讀取剪貼簿，支援標題選項、文字精度保留、取代、附加、取消及最近一次貼上的復原與重做。
- 批次與 SQL Generator 共用剪貼簿文字解析，保留手動輸入及 SQL 審閱。沒有新增原生權限。

## 3.1.0-rc.13 — Unified Workspace v6 (2026-12-22)

- 精簡唯讀連線視窗及全域連線選單，切換前提示工作區內容，分離程序參數與核准 View 查詢。
- 從 Database Explorer 建立工作階段快照，選擇兩個來源，比較欄位或原始碼，篩選差異並審閱匯出。
- 批次處理可自動調整預覽布局，保留手動選擇，改善空白狀態、步驟操作及大字顯示。

## 3.1.0-rc.12 — SQL Generator 日期與表格驗證 (2026-12-21)

- 依 Oracle TIMESTAMP 欄位精度檢查小數秒，保留有效位數，僅自動移除超出精度的尾零。
- 新增日期轉換預覽與批量套用。含時區的資料須確認轉為 UTC，可復原。保留空白轉 NULL 設定。
- 調整固定表頭和釘選欄位，移除空白格的範例字。顯示日期錯誤值、格式及首列與完整驗證的檢查範圍。

## 3.1.0-rc.11 — SQL Generator v5 (2026-12-21)

- 改用固定雙行表頭、可調欄寬、搜尋、釘選、隱藏及拖曳排序，空表提供貼上指引。
- 加入按欄名配對、分頁編輯、範圍填入、復原與重做、錯誤定位及資料列與 SQL 雙向定位。
- 分模式保留布局，分表記憶欄寬。資料與 SQL 只在工作階段處理，維持禁止直接執行。

## 3.1.0-rc.10 — Unified Workspace (2026-12-21)

- 整合資料庫開發、SQL Generator、SQL 編輯器、核對日誌及範本入口，保留既有批次審閱及布局設定。
- 新增物件右鍵操作、來源接續載入、編譯訊息、引用與關聯分析、快照比較及 AI 程序片段審閱。
- 支援貼上資料、自訂範本、鍵值映射及五種 SQL 草稿。僅本機產生，不提供直接執行或提交。
- Offline 和 Legacy 沿用原有介面及權限。

## 3.1.0-rc.9 — Desktop 工作區與側欄修正 (2026-12-21)

- 新增工作首頁、四步批次流程、功能搜尋、核對與日誌及設定導覽，沿用現有側欄與結果面板設定。
- 開啟物件、讀取原始碼及全域搜尋時顯示載入提示，修改搜尋條件會取消舊搜尋。
- 展開物件類型及翻頁時顯示載入進度提示，忙碌時可手動重試。
- 修正 Database Explorer 收合物件樹後內容消失，保留開啟分頁及搜尋結果。
- Offline 及 Legacy 更新版本與歷史，保留原有操作。

## 3.1.0-rc.8 — Desktop Database Explorer (2026-12-21)

- Desktop 新增唯讀物件樹、多分頁、跨 Schema 搜尋及原始碼檢視器。
- 沿用已驗證的連線和 Profile 限制，保留原有物件瀏覽器及設定。Offline 與 Legacy 更新版本及歷史。

## 3.1.0-rc.7 — 版本識別與更新歷史 (2026-12-21)

- 新增三版共用的版本資訊、搜尋與展開更新歷史、複製版本資訊。
- Desktop 與 Connector 顯示組件 Git 修訂碼。獨立離線版顯示內容識別碼。
- 保留唯讀及離線限制。候選版尚待原生 Windows 及 Oracle 驗收。

- Phase 1.1: require Microsoft.Bcl.Cryptography 10.0.16 in Infrastructure to resolve transitive NU1903 (GHSA-jhxf-6qff-p2jg). Keep warnings-as-errors and full NuGet audit.
- Phase 1 (OD-01, OD-06): untrack local profile and IDE state. Back up existing copies before pulling (see README). Exclude local settings from Connector output and reject them in portable verification.
- OD-02, OD-03: document clean setup and migration, pin checkout line endings and verify tracked source integrity in CI.
- OD-04, OD-05: report all stale assets even under Python optimization and derive Connector messages from assembly metadata. Originally tested on 3.1.0-rc.6.

## 3.1.0-rc.6 — Connection & Developer Workflow (2026-12-07)
- Native add-only import of administrator-approved enabled read profiles, with merged policy validation and backup; no draft auto-activation or policy editing.
- Optional profile-fingerprinted persistent object-name bookmarks with explicit clear; recent objects remain session-only.
- Local SQL scratchpad and source/DDL text editing, search, wrap, bounded line diff, side-by-side metadata differences, reviewed export. No execution or autosave.
- Up to 20 named AI classification templates; existing settings and export security retained.
- Windows compilation, actual approval/Oracle, native WebView2 persistence, publish/sign/installer acceptance remain pending.

## 3.1.0-rc.5 — Advanced Developer Tools (2026-12-07)
- Native disabled-draft profile manager; approved connection and policy files unchanged.
- Bounded, allowlisted DBMS_METADATA DDL, same-schema FK relationships, session-only favorites/recent objects and exact metadata comparison.
- AI Context per-object reference SQL, optional raw DDL, section preference and bounded two-object comparison.
- Light theme and responsive productivity controls; existing offline and legacy workflows retained.
- Windows/native, Oracle, signing and installer gates remain pending; sample data masking and cross-profile comparison not implemented.

## 3.1.0-rc.4 — AI Context & Developer Productivity (2026-12-07)
- Local Desktop AI Context workspace, multi-object selection, deduplicated collection, package/body pairing and bounded same-schema referenced dependency discovery.
- Reuse existing authorized metadata commands; collect multiple pages with explicit limits/coverage, presets, editable task prompt templates and inert preview. No business rows or external AI requests.
- Require review acknowledgement; heuristic credential warning blocks exports. Markdown/JSON/comment-only SQL and local ZIP STORE with manifest; native save allowlist adds fixed AI filenames.
- Expanded Chromium mock tests; Windows native downloads, .NET build and Oracle acceptance remain pending. No changes to Oracle SQL or policies.

## 3.1.0-rc.3 — Desktop workspace and native read-only session (2026-12-07)
- Dedicated Object Explorer workspace, adjustable split, local table scrolling and non-wrapping identifiers; restrained light palette including native status and SQL editor.
- Explicit native connect/disconnect, in-memory SecureString lease tied to one approved profile; 15-minute idle and 2-hour absolute expiry. Every operation still reloads policy, opens a separate read-only Oracle connection and verifies identity/encryption. No persistent credential store or WebView password.
- Clear on profile changes, explicit disconnect, failure and host shutdown; no automatic retry. Preserve verified state for a transient BUSY response.
- Expanded Chromium mock and synthetic C# session tests; native Windows/Oracle gates remain pending.

## 3.1.0-rc.2 — Desktop Object Explorer (2026-12-07)
- Browse the permitted Oracle object catalog with bounded pagination, including package bodies and subobjects; inspect type-specific metadata, source, dependencies and partition lists.
- Add direct navigation, Schema and type shortcuts, filters, refresh/cancel, selection details, copy/explicit JSON export and routine mapping jump.
- Keep verified read-only native bridge, approved Profile/Schema restrictions, no arbitrary SQL, no direct execution or commit; filtered routine profiles cannot use raw source.
- Expand policy and Chromium mock tests. Actual Windows/Oracle/portable/signing acceptance remains pending.

## 3.1.0-rc.1 — Final-phase release candidate (2026-12-07)
- Native configuration/policy check, bounded draft JSON validation (no activation), bundled offline tools and About menu. Clear cancelled password prompt.
- Keep read-only bridge, Oracle operations and direct-write prohibitions. No saved credentials or policy editing.
- Build self-contained Windows x64 candidate into staging, verify published UI, produce Portable ZIP, file manifest and separate archive SHA-256; reject unsafe package contents.
- Add synthetic verification cases and Windows CI manual publish step; regenerate three UI editions.
- Ten Linux offline/UI/signature suites passed; Windows .NET/PowerShell/native/Oracle/signature and installer release gates remain blocked.

## 3.0.0-dev.2 — Professional Desktop Workspace (2026-12-07)
- Explicit CMD launch wrappers; separate build, run, test and publish. Preserve original PowerShell and known-good dotnet run path.
- Independent Data / Mapping / Policy views, keyboard result tabs, adjustable and collapsible dock and sidebar, responsive layout and non-sensitive preferences.
- Read-only Connection Manager search, policy-approved profile summary and busy/empty/error status; existing native password and cancellation remain. No profile/policy mutation or credential persistence.
- Restore/save native window geometry independently of database configuration. Preserve all write restrictions and existing Oracle/SQL logic.
- Rebuild all three editions; extend mock UI and policy test assertions. Windows and Oracle acceptance pending for dev.2.

## v2.3.0 — Phase 6A (2026-12-07, source candidate; acceptance pending)

- Verified supplied v2.2.1 source baseline and offline/connected HTML equality; source-only SHA-256 manifest.
- Add explicitly invoked read-only Connection Diagnostic Center and staged, redacted results.
- Disable runtime direct execution and commit independently of prior settings; retain policy validation and historical journal.
- Reject duplicate JSON properties and unknown startup arguments; optional policies fail closed on read/parse errors, invalid UI asset prevents listener startup.
- Add Windows isolated HTTP smoke and policy-only regression, CI recipe and DBA read-only probe; preserve existing tests and update current offline test target.
- Preserve all live profiles, policies, history and existing SQL generation. No dependencies updated; no Windows binary or enterprise approval implied.

## 3.0.0-dev.1 — Major Desktop development baseline (2026-12-07)
- New WPF + WebView2 shell, single-instance lifecycle, native password prompt, fixed local virtual origin, restricted read-only bridge and save dialog.
- Split shared Application/Infrastructure; preserve legacy HTTP regression host and Oracle query/transaction/security logic.
- Single source generates offline, legacy and desktop UI; added Desktop sidebar; Desktop uses local script CSP, offline hash CSP.
- New solution, deterministic build, Windows test/publish tools, Desktop policy and mock UI checks. Full source delivery without private config/build outputs.
- Direct execution, commit and Desktop enterprise-enabled connections remain disabled. Native Windows build, runtime, Oracle and distribution acceptance outstanding.

## 3.0.0-dev.1 — Desktop policy test hotfix 1
- Use a unique synthetic PasswordEnv per test profile; verify duplicate rejection separately and assert exact policy error codes. Production policy unchanged.
- Clarify build-only versus launch behavior in PowerShell and README. No runtime version or dependency change.

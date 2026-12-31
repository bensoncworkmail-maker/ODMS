const phase2j=[
  ["連線管理", "連線工作區", "點擊側欄連線管理，確認清單及工作區列同時顯示。"],
  ["連線管理", "無設定", "全新測試目錄應可建立草稿或選擇核准檔案。"],
  ["連線管理", "名稱搜尋", "以顯示名稱片段搜尋，忽略大小寫。"],
  ["連線管理", "ID 搜尋", "輸入 Profile ID 確認精確對應。"],
  ["連線管理", "Schema 搜尋", "輸入允許的 Schema，交叉檢查結果。"],
  ["連線管理", "環境篩選", "切換 DEV、UAT 及所有環境，核對筆數。"],
  ["連線管理", "搜尋無結果", "輸入不存在的名稱，清空後應恢復清單。"],
  ["連線管理", "狀態識別", "已驗證、未連線與其他工作區顯示不同操作。"],
  ["連線管理", "安全重新整理", "重新載入相同設定，原本已驗證連線仍有效。"],
  ["連線管理", "快速入口", "從未連線按鈕開啟選擇器，再進入連線管理。"],
  ["快速新增", "新增連線", "點擊新增連線直接進入新的停用草稿。"],
  ["快速新增", "精簡表單", "展開前只顯示名稱、環境、主機、連接埠、連線類型、服務、帳號及 Schema。"],
  ["快速新增", "DEV 預設", "核對新草稿的預設環境與傳輸，未自動啟用。"],
  ["快速新增", "類型選單", "在 SERVICE_NAME 與 SID 間切換並確認回填。"],
  ["快速新增", "主機與連接埠", "不合法的主機或非數字連接埠無法通過驗證。"],
  ["快速新增", "多 Schema", "填兩個以逗號分隔的名稱，儲存重開確認。"],
  ["快速新增", "進階項目", "展開核對傳輸、資料庫識別、讀取權限及 View。"],
  ["快速新增", "UAT 限制", "選擇 UAT 後採 TCPS 與明確允許清單，驗證拒絕不合法組合。"],
  ["快速新增", "保留既有值", "開啟已有草稿，不編輯直接檢查欄位及原有 JSON。"],
  ["快速新增", "表單離開", "修改未存內容後取消離開，應保留表單。"],
  ["設定與核准", "草稿儲存", "儲存後檢查檔案保持停用，核准清單無新增項。"],
  ["設定與核准", "草稿複製", "從核准設定複製，原已核准檔案保持不變。"],
  ["設定與核准", "申請核准", "驗證後匯出單一停用草稿，核對副檔名。"],
  ["設定與核准", "驗證界線", "欄位驗證成功不會自動通過身分或 Oracle 認證。"],
  ["設定與核准", "首次匯入", "匯入符合本機政策的核准檔，清單出現新增項目。"],
  ["設定與核准", "增量合併", "保留原資料，加入第二份不同 ID 的核准檔。"],
  ["設定與核准", "重複拒絕", "使用相同 ID 匯入，原始檔與已驗證連線不變。"],
  ["設定與核准", "無效檔案", "取消或選擇錯誤格式後確認沒有部分寫入。"],
  ["設定與核准", "備份復原", "在隔離目錄核對匯入前備份與原始內容一致。"],
  ["設定與核准", "跨區刷新", "成功匯入後切換其他工作區可見新設定，不會自動驗證。"],
  ["多工作區", "建立第二區", "保留原畫面開新工作區，切換列列出兩個工作區。"],
  ["多工作區", "第三工作區", "再新增一區，檢查標籤及選取狀態。"],
  ["多工作區", "上限管制", "達三區時無法再開第四個工作區。"],
  ["多工作區", "同設定切換", "已連線的設定由其他區按切換，回到現有工作區。"],
  ["多工作區", "預選設定", "從列表在新工作區開啟指定 ID，不會自動送驗。"],
  ["多工作區", "獨立驗證", "兩個已核准環境需各自在原生密碼框驗證。"],
  ["多工作區", "單區中斷", "中斷 A，B 的有效驗證及畫面不受影響。"],
  ["多工作區", "關閉保護", "關閉工作區時取消確認，分頁內容保留。"],
  ["多工作區", "釋放槽位", "確認關閉後再新增，不能恢復舊工作區的授權。"],
  ["多工作區", "計時隔離", "使用其中一區不會延長其他區的閒置期限。"],
  ["分頁與狀態", "編輯器文件", "在兩區建立不同 SQL 草稿，交替切換查驗內容。"],
  ["分頁與狀態", "產生器資料", "在兩區貼入不同資料，輸出及映射彼此獨立。"],
  ["分頁與狀態", "批次步驟", "改變 A 的步驟及選列，B 維持原狀。"],
  ["分頁與狀態", "物件分頁", "兩個工作區各開物件，返回時保留各自分頁。"],
  ["分頁與狀態", "查詢結果", "核准 View 的結果只能在原工作區使用。"],
  ["分頁與狀態", "範本工作階段", "檢查未匯出的臨時編輯不會被另一區當成資料庫內容。"],
  ["分頁與狀態", "切換不改目標", "從 A 切到 B 回到 A，資料庫請求仍對應 A。"],
  ["分頁與狀態", "取代警告", "原區有連線時取代會警告，選取消無變更。"],
  ["分頁與狀態", "儲存選擇", "啟用記住選擇後重開僅預選，不自動連線。"],
  ["分頁與狀態", "應用程式關閉", "背景區域有草稿時，關閉應用程式仍需確認。"],
  ["跨區比較", "來源分享", "選取授權的完整資料，確認來源及物件後分享。"],
  ["跨區比較", "欄位差異", "兩區同表欄位以欄名比對，核對增刪改。"],
  ["跨區比較", "索引差異", "同表完整索引清單確認欄位及順序。"],
  ["跨區比較", "限制條件", "比較同表限制條件清單，核對狀態。"],
  ["跨區比較", "DDL 比較", "只分享成功取得且未截斷的同類 DDL。"],
  ["跨區比較", "Package 原始碼", "比較相同完整 Package 區段，檢查差異行。"],
  ["跨區比較", "程序參數", "從程序參數加入比較，核對名稱、方向和資料型別。"],
  ["跨區比較", "不相容拒絕", "不同物件名稱、類型或區段無法跨區比較。"],
  ["跨區比較", "範圍不足", "匯入檔案、截斷頁面及過大的回應均無原生分享權限。"],
  ["跨區比較", "撤回清除", "撤回或中斷來源後，另一區的暫時比較應消失。"],
  ["精簡導覽", "主要入口", "核對側欄只有十一個主要功能及工具選單。"],
  ["精簡導覽", "工作首頁", "回首頁可繼續批次或瀏覽常用操作。"],
  ["精簡導覽", "資料庫功能", "連線管理、Explorer、比較與快照皆可達。"],
  ["精簡導覽", "SQL 工具", "編輯器、產生器與 AI Context 皆可開啟。"],
  ["精簡導覽", "資料維護", "批次、結果、核對與日誌維持可用。"],
  ["精簡導覽", "核准 View", "從核對與日誌或工具進入相同核准 View。"],
  ["精簡導覽", "資源管理", "從範本庫預覽並送往編輯器。"],
  ["精簡導覽", "診斷整合", "驗收中心、視覺基準與測試實驗室可相互切換。"],
  ["精簡導覽", "開發指南", "從工具開啟說明，使用物件樹捷徑。"],
  ["精簡導覽", "版本歷史", "從工具開啟版本，核對 RC28 與既有紀錄。"],
  ["偏好與工具", "啟動頁", "選擇啟動頁套用後重開，確認生效且未自動連線。"],
  ["偏好與工具", "顯示密度", "標準、緊湊、大字套用到目前工作區。"],
  ["偏好與工具", "批次布局", "切換自動、單欄、並排後核對批次畫面。"],
  ["偏好與工具", "導覽排序", "將項目上移與下移，確認順序在重開後保留。"],
  ["偏好與工具", "取消設定", "調整後直接關閉，不套用未確認的變更。"],
  ["偏好與工具", "還原預設", "還原只重設這組介面偏好，不碰資料庫設定。"],
  ["偏好與工具", "備份偏好", "匯出後僅有版本、順序、啟動、布局和密度。"],
  ["偏好與工具", "匯入偏好", "匯入後先預覽，按套用才變更設定。"],
  ["偏好與工具", "無效偏好", "錯誤版本、重複入口或非法值均不可套用。"],
  ["偏好與工具", "原生工具", "從 Windows 選單確認設定、說明及獨立工具。"],
  ["安全與隔離", "批准環境", "不允許 PROD 或未批准的設定。"],
  ["安全與隔離", "唯讀控制", "未提供任意執行、交易提交或寫入命令。"],
  ["安全與隔離", "密碼隔離", "密碼不傳給網頁、不出現在記錄或匯出檔。"],
  ["安全與隔離", "權限變動", "核准設定已變更時必須重新驗證。"],
  ["安全與隔離", "失效處理", "逾時或中斷清除身分、資料快照及 DDL 權限。"],
  ["安全與隔離", "失焦複製", "切換工作區時取消失焦中的 DDL 複製。"],
  ["安全與隔離", "分享確認", "取消分享確認或目標比對確認皆不傳資料。"],
  ["安全與隔離", "資料限制", "跨區比較不寫入本機比較紀錄，不開放直接匯出。"],
  ["安全與隔離", "演練隔離", "回到舊版示範情境，無法呼叫原生工作區管理。"],
  ["安全與隔離", "來源驗證", "非本機信任來源及非法命令無法取得工作區權限。"],
  ["回歸與驗收", "完整性", "比對追蹤檔案、建置產物及校驗檔。"],
  ["回歸與驗收", "原生編譯", "Windows 建置 Desktop 與 NativeAcceptance。"],
  ["回歸與驗收", "瀏覽器回歸", "使用合成資料跑所有現有工作區及 2G、2H、2I、2J。"],
  ["回歸與驗收", "既有版本", "檢查 Offline、Legacy Connector 與桌面版功能邊界。"],
  ["回歸與驗收", "窄畫面", "小視窗核對側欄、連線列及偏好設定可操作。"],
  ["回歸與驗收", "桌面縮放", "檢查 Windows 原生 WebView2、縮放與實體 DPI。"],
  ["回歸與驗收", "原生基準", "檢閱螢幕截圖及差異，未核准基準保留待審。"],
  ["回歸與驗收", "驗收啟動器", "驗證分支、版本及來源，拒絕過時或混合檔案。"],
  ["回歸與驗收", "CI 一致性", "核對 push 與 pull_request 報告對應版本與 commit。"],
  ["回歸與驗收", "合併檢查", "核對待人工檢查與正式發行限制，PR 維持 Draft。"],
  ["驗收啟動", "獨立測試目錄", "雙擊 RC28.7 CMD，核對目錄含 RC28.7 及本次提交前 12 碼。"],
  ["驗收啟動", "首次下載", "在空白驗收目錄執行，確認只取回指定提交，沒有切換原有開發分支。"],
  ["驗收啟動", "再次執行", "重開相同 CMD，確認重用乾淨副本並建立新一輪報告。"],
  ["驗收啟動", "既有資料保護", "在測試副本放入未追蹤檔案，確認停止且檔案內容保持原樣。"],
  ["驗收啟動", "不同提交", "用隔離測試副本模擬舊 HEAD，確認啟動器拒絕混版。"],
  ["驗收啟動", "版本核對", "核對 Version.props、啟動畫面及版本歷史皆顯示 3.1.0-rc.28.7。"],
  ["驗收啟動", "來源樹核對", "使用錯誤的測試樹識別碼，確認執行相依項安裝前已停止。"],
  ["驗收啟動", "必要工具", "以缺少 SDK 或 PowerShell 的測試環境啟動，核對提示與退出碼。"],
  ["驗收啟動", "完整執行", "選 F 檢查所有群組，每輪建立獨立時間目錄。"],
  ["驗收啟動", "重試邊界", "選 R 時只接受相同提交的失敗紀錄，重試不可取代完整驗收。"],
  ["CI 來源", "內附 CI 摘要", "離線核對一鍵 CMD 內附的 push 摘要，確認無需額外登入 gh 即可進行比對。"],
  ["CI 來源", "來源優先序", "同時放置參照檔與指定參照，確認使用明確指定的來源。"],
  ["CI 來源", "相同提交 JSON", "使用相同提交的 CI acceptance.json，比對來源標示為 JSON。"],
  ["CI 來源", "本機 CI 壓縮檔", "在 artifacts 放置以完整 SHA 命名的 CI ZIP，確認直接讀取唯一驗收紀錄。"],
  ["CI 來源", "自動查找", "沒有本機參照時使用已登入的 GitHub CLI，核對指定 workflow 的 push 結果。"],
  ["CI 來源", "暫停線上查找", "設 ODMS_CI_FETCH=0 且移除參照，確認不會發出 CI 查找請求。"],
  ["CI 來源", "離線或未登入", "沒有可用 gh 或讀取失敗，確認仍能完成本機測試並顯示缺少參照。"],
  ["CI 來源", "非成功工作流程", "模擬進行中或失敗的最新 push，確認不取用較舊成功紀錄。"],
  ["CI 來源", "合併測試提交", "匯入 PR 暫時合併的不同 SHA，確認不會視為同版 push。"],
  ["CI 來源", "過期產物", "模擬過期 CI ZIP，確認提示缺少可用參照，不會猜測結果。"],
  ["證據完整性", "下載摘要核對", "以合成 ZIP 模擬不同 SHA-256，確認讀取驗收紀錄前拒絕。"],
  ["證據完整性", "重複驗收檔", "同一 ZIP 放兩份 acceptance.json，確認拒絕且沒有解壓到工作目錄。"],
  ["證據完整性", "路徑檢查", "使用含上層路徑的測試檔名，確認不讀取該紀錄。"],
  ["證據完整性", "容量上限", "以超過限制的測試紀錄檢查拒絕行為。"],
  ["證據完整性", "重複欄位", "以重複 JSON 鍵的 CI 參照確認解析失敗。"],
  ["證據完整性", "缺少必要測試", "移除任一必要檢查，確認合併審查受阻。"],
  ["證據完整性", "需求對應", "移除或調換 D01 至 D200 任一編號，核對完整參照檔被拒絕。"],
  ["證據完整性", "布局清單", "核對八組尺寸各四個畫面，重複或遺漏時不可當作完整。"],
  ["證據完整性", "工作目錄變更", "在隔離測試期間更改追蹤檔案，確認結束時會提示變更。"],
  ["證據完整性", "紀錄來源", "本機、CI 與重試紀錄分開，禁止以本機結果充當 CI。"],
  ["連線實機", "雙環境準備", "只使用另行核准的 DEV、UAT 唯讀測試設定。沒有核准請記 BLOCKED 及原因。"],
  ["連線實機", "DEV 獨立驗證", "工作區一使用原生視窗完成驗證，確認未自動連線至 UAT。"],
  ["連線實機", "UAT 獨立驗證", "在新工作區開啟 UAT，核對需再次使用原生視窗。"],
  ["連線實機", "驗證摘要", "兩區驗證後核對已驗證數與 DEV、UAT 提示，確認不顯示密碼。"],
  ["連線實機", "第三區未連線", "開啟第三區但不輸入憑證，確認前兩區仍保留原狀。"],
  ["連線實機", "相同設定競爭", "在另一區認證期間嘗試開啟同一設定，確認不建立第二個已驗證身分。"],
  ["連線實機", "切換編輯內容", "在兩區輸入不同測試草稿並切換，確認不會混用。"],
  ["連線實機", "中斷單區", "中斷 DEV，確認 UAT 仍可在核准範圍內唯讀瀏覽。"],
  ["連線實機", "重新驗證", "重新連線需手動驗證，舊分享與舊結果不會自動復原。"],
  ["連線實機", "取消輸入", "取消新區密碼視窗，確認其他區身分及文件保持不變。"],
  ["租約與授權", "閒置邊界", "以測試時鐘前進至 15 分鐘，閒置區不可再取得驗證內容。"],
  ["租約與授權", "絕對期限", "定期操作並前進至 2 小時，確認活動不會延長絕對期限。"],
  ["租約與授權", "延遲回應", "模擬跨越閒置期限的回應，確認不得恢復已到期租約。"],
  ["租約與授權", "登入政策異動", "在隔離測試中比對驗證前後設定，不一致時拒絕啟用。"],
  ["租約與授權", "讀取政策異動", "測試讀取途中撤銷或變更設定，確認回應不能沿用舊權限。"],
  ["租約與授權", "同 ID 換環境", "以合成設定更改環境，確認舊租約清除。"],
  ["租約與授權", "背景區權限", "切換前景後由背景區嘗試互動操作，確認無法使用其他區的權限。"],
  ["租約與授權", "三區狀態", "同時模擬到期、撤銷與有效三種狀態，核對互不影響。"],
  ["租約與授權", "視窗關閉", "背景區留有草稿時關閉主視窗，取消後核對所有區仍在。"],
  ["租約與授權", "關閉清理", "確認關閉所有區後不保留驗證、分享或可重用的剪貼簿票證。"],
  ["跨區比較覆核", "完整物件", "雙方核准後比較同名同類物件的完整欄位清單，核對 B 到 A 的方向。"],
  ["跨區比較覆核", "類型不同", "以同名 Table 與 View 測試，確認無法跨區比對。"],
  ["跨區比較覆核", "分段內容", "對部分來源、下一頁或達上限的結果確認沒有可分享的票證。"],
  ["跨區比較覆核", "DDL 完整度", "核對未完成收集的 DDL 不可加入跨區比較。"],
  ["跨區比較覆核", "空白物件", "沒有資料列時，確認不能建立分享。"],
  ["跨區比較覆核", "大型中繼資料", "用合成資料超出 512 Ki 字元，確認未發出分享票證。"],
  ["跨區比較覆核", "跨區票證", "在另一區嘗試取用本區的中繼資料票證，確認拒絕。"],
  ["跨區比較覆核", "同名重新分享", "撤回後分享同名物件，核對舊的比較視圖立即消失。"],
  ["跨區比較覆核", "延遲比較", "送出上一輪相同名稱的比較結果，確認新分享不接受舊回應。"],
  ["跨區比較覆核", "撤回與離線", "中斷任一端或撤回分享，確認不再顯示另一端資料，也不能匯出。"],
  ["視覺證據", "雙重對照", "畫面比較頁分別列出正式基準及 RC28 CI 對照，後者只供審查。"],
  ["視覺證據", "結果分析覆核", "載入 53 筆合成資料，核對失敗列、明細、搜尋與匯出按鈕。"],
  ["視覺證據", "參數映射覆核", "檢查映射預覽、欄位內容、回傳型別及底部動作列。"],
  ["視覺證據", "執行策略覆核", "檢查策略選項、交易提示及預覽區在窄視窗沒有被遮住。"],
  ["視覺證據", "產生器覆核", "檢查目標、資料、輸出與調整桿，可操作且沒有重疊。"],
  ["視覺證據", "首頁覆核", "核對工作流程入口、卡片及工具與說明在小視窗仍可使用。"],
  ["視覺證據", "快照覆核", "確認相同環境比較與跨區確認流程的畫面可區分。"],
  ["視覺證據", "門檻維持", "差異正好 3% 與超過 3% 時分別核對狀態。"],
  ["視覺證據", "缺少基準", "原生截圖存在但沒有核准基準時仍顯示 MISSING。"],
  ["視覺證據", "環境差異", "比對不同 Runtime、DPI 或側欄時列出差異欄位，不直接計算跨環境差異。"],
  ["Windows 實機", "原生頁面隔離", "三個 WebView 各自保留測試狀態，不會自動載入其他區的資料。"],
  ["Windows 實機", "原生權限", "逐區核對開發工具、主機物件與密碼自動儲存均已停用。"],
  ["Windows 實機", "縮窄與重開", "縮窄後關閉，再開啟，核對重開差異與保存寬度。"],
  ["Windows 實機", "標準 DPI", "100% 實體螢幕檢查原生操作列及新工作區按鈕。"],
  ["Windows 實機", "中等 DPI", "移到 125% 實體螢幕，檢查彈窗與下拉欄位未被切斷。"],
  ["Windows 實機", "高 DPI", "移到 150% 實體螢幕，檢查捲動及鍵盤焦點。"],
  ["Windows 實機", "非空剪貼簿", "先放入無敏感內容的測試文字，確認顯示 OCCUPIED 且原文不變。"],
  ["Windows 實機", "剪貼簿變動", "模擬測試期間剪貼簿改變，確認保留新內容。"],
  ["Windows 實機", "空白剪貼簿", "核對當輪選項及狀態。僅保護略過時，在同一固定版本選 B 獨立補驗，確認五份合成 DDL 讀回及原驗收關聯。"],
  ["Windows 實機", "舊版個人設定", "核對驗收前後原本的視窗配置及介面偏好，確認沒被測試覆寫。"],
  ["人工紀錄", "範圍切換", "在全部、1–100 與 101–200 之間切換，核對各範圍筆數。"],
  ["人工紀錄", "精確定位", "搜尋 2J.101 及 200，各自只出現一筆。"],
  ["人工紀錄", "組合篩選", "同時設定範圍、類別、結果及關鍵字，確認交集正確。"],
  ["人工紀錄", "未通過篩選", "核對只列出尚未通過的項目，包括已略過及需補原因項。"],
  ["人工紀錄", "待驗跳轉", "按下一個待驗，核對會跳到篩選內的待驗項或空白原因。"],
  ["人工紀錄", "進度與原因", "將結果選 FAIL、BLOCKED 或 SKIPPED，未填原因前不計入進度。"],
  ["人工紀錄", "匯出保護", "原因欠缺時阻止匯出，補齊後確認檔案包含全部單一版本項目。"],
  ["人工紀錄", "同版恢復", "匯入本版同 Build JSON，確認操作前顯示覆蓋提示，取消時保留內容。"],
  ["人工紀錄", "錯誤紀錄", "嘗試不相符版本、重複 ID 或超長備註，確認無局部更新。"],
  ["人工紀錄", "報告對照", "在報告匯入人工紀錄，核對只更新走查列表且不會放行正式驗收。"],
  ["合併前檢查", "三版資產", "同步建置 Desktop、Offline、Legacy，核對更新紀錄與資產完整性。"],
  ["合併前檢查", "完整回歸組", "確認必要組別、D01–D200、2G 至 2J 以及所有布局均有結果。"],
  ["合併前檢查", "原生診斷包", "核對測試步驟包含工作區隔離，診斷 ZIP 沒有憑證及個人路徑。"],
  ["合併前檢查", "差異分類", "核對功能一致性、環境核准及剪貼簿三項。APPROVED VARIANT 與保護略過並存時，仍須顯示 NOT RUN 且不得放行。"],
  ["合併前檢查", "待辦清單", "核對正式視覺差異由大到小列出，並區分可重跑及需人工確認的工作。"],
  ["合併前檢查", "分支提交檢查", "逐一比對 PR head、本機 build 與 push CI 的完整 SHA。"],
  ["合併前檢查", "PR 測試檢查", "另查 PR 測試合併提交、基底分支及 Windows CI 結果。"],
  ["合併前檢查", "稽核與權限", "檢查套件稽核與唯讀政策結果，確認沒有開放直接執行或提交。"],
  ["合併前檢查", "回退準備", "先匯出需要保留的人工紀錄和草稿，核對 RC28 獨立安裝與回退步驟。"],
  ["合併前檢查", "放行決議", "確認人工證據缺口、Stable 條件、Draft 狀態與未合併紀錄，交負責人決定。"]
]
;
// Used by Desktop and by the offline report. Imported observations have no authority over gates.
function readReview2J(data,version,build,length){
 const fail=()=>{throw Error('請使用同版本、同 Build 的完整 Phase 2J 紀錄。')};
 const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
 if(!keys(data,'build,format,items,manual,version')||data.format!=='ODMS-review-2J-v1'||data.manual!==true||
    data.version!==version||!/^[0-9a-f]{12}$/.test(build)||data.build!==build||
    !Array.isArray(data.items)||data.items.length!==length)fail();
 return data.items.map((v,i)=>{
    if(!keys(v,'id,note,result')||v.id!=='2J.'+(i+1)||!['REVIEW','PASS','FAIL','BLOCKED','SKIPPED'].includes(v.result)||
       typeof v.note!=='string'||v.note.length>500||/[\x00-\x1f\x7f]/.test(v.note)||
       (!['PASS','REVIEW'].includes(v.result)&&!v.note.trim()))fail();
    return {result:v.result,note:v.note}
 })
}

'use strict';
// Trusted desktop only. Synthetic walk-throughs never receive this module.
window.installCenter28=function(api){
 const center=el('section',undefined,'connectionCenter'), list=el('div',undefined,'cmList');
 const btn=(label,fn,style='')=>{const b=el('button',label,style);b.type='button';b.onclick=fn;return b};
 const box=(cls,...children)=>{const d=el('div',undefined,cls);d.append(...children);return d};
 const route=k=>document.dispatchEvent(new CustomEvent('odms-route',{detail:k}));
 const row=(...children)=>box('cmRow',...children), fill=()=>box('spacer');
 const msg=el('p','','cmFeedback'),count=el('small'),sessions=row(),search=el('input'),filter=el('select');
 let slot=1,slots=[{slot:1}],working=false,stale=false,selected=true;
 const labels={BUSY:'請先完成或取消目前請求。',PROFILE_ALREADY_OPEN:'此連線已在另一個工作區開啟。',WORKSPACE_LIMIT:'已有三個工作區。請先關閉其中一個。',
    METADATA_CHANGED:'分享已更新，請重新選擇來源。',METADATA_EXPIRED:'快照已過期，請從 Explorer 重新加入。',METADATA_MISMATCH:'請選擇相同物件名稱、類型與區段的完整快照。',SESSION_EXPIRED_OR_DISCONNECTED:'請先重新連線。'};
 const live=()=>slots.find(x=>x.slot===slot);
 function explain(code){return labels[code]||'未完成操作，請確認工作區及授權狀態。'}
 async function run(action,key=null,target=0){
    if(working||api.busy()||nativePending.size){alert(explain('BUSY'));return false}
    working=true;
    try{
        const r=await sendNativeMessage('workspace',{action,slot:target,key});
        if(!r.ok)throw Error((await r.json()).error);
        return true
    }catch(e){alert(explain(e.message));return false}
    finally{working=false;draw();if(stale)queueMicrotask(refresh)}
 }
 function refresh(){
    if(!selected||working||api.busy()||nativePending.size){stale=true;return}
    stale=false;
    api.reload()
 }
 function startNew(key){
    if(slots.length>=3)return alert(labels.WORKSPACE_LIMIT);
    return run('new',key)
 }
 function use(p){
    const peer=slots.find(x=>x.profile===p.id);
    if(peer&&peer.slot!==slot)return run('select',null,peer.slot);
    if(api.current()&&api.current()!==p.id)return startNew(p.id);
    api.choose(p.id)
 }
 const verified=el('small','','cmVerified');
 verified.setAttribute('role','status');
 const create=btn('＋ 新增連線',()=>run('newDraft'),'go');
 const renew=btn('重新整理',refresh);
 const more=btn('新工作區',()=>startNew(null));
 search.type='search';search.placeholder='搜尋名稱、ID 或 Schema';search.setAttribute('aria-label','搜尋連線');
 filter.setAttribute('aria-label','連線環境');
 for(const [name,k] of [['所有環境',''],['DEV','DEV'],['UAT','UAT']])filter.add(new Option(name,k));
 search.oninput=filter.onchange=draw;
 msg.setAttribute('role','status');
 center.append(row(el('h2','連線管理'),fill(),btn('管理草稿',()=>run('draft')),btn('匯入已核准 Profile',()=>run('import')),create),
    el('p','每個工作區獨立驗證。開啟其他環境時，原有分頁、草稿和查詢結果會留在原工作區。','cmHint'),
    sessions,verified,box('cmBox',row(search,filter,fill(),count,renew),msg,list),
    box('cmHelp',el('strong','如何新增連線？'),el('p','建立停用草稿 → 驗證設定 → 匯出交管理員核准 → 匯入核准檔案。密碼只在 Windows 原生視窗輸入。'),
        btn('查看連線說明',()=>route('dev')),btn('偏好設定',()=>route('settings'))));
 function draw(){
    if(!center.isConnected)return;
    const current=api.current();
    sessions.replaceChildren();
    for(const w of slots){
        const b=btn(w.slot+'　'+(w.profile?w.environment+' · '+w.profile:'未連線'),()=>run('select',null,w.slot),w.slot===slot?'cmActive':'');
        b.setAttribute('aria-pressed',String(w.slot===slot));b.disabled=working||w.slot===slot;sessions.append(b)
    }
    sessions.append(fill(),el('small',slots.length+' / 3 個工作區'),more);
    const confirmed=slots.filter(w=>w.lease&&w.profile);
    verified.textContent=live()?.lease?'已驗證 '+confirmed.length+' / '+slots.length+'　·　'+
        (['DEV','UAT'].every(env=>confirmed.some(w=>w.environment===env))?'DEV 與 UAT 已分別驗證，跨區比較仍需雙方確認。':'每區獨立驗證，閒置 15 分鐘或滿 2 小時後需重新連線。'):'';
    more.disabled=slots.length>=3||api.busy();
    renew.disabled=create.disabled=api.busy();
    const all=api.profiles(),term=search.value.toUpperCase().trim();
    const rows=all.filter(p=>(!filter.value||p.environment===filter.value)&&[p.label,p.id,...(p.owners||[])].join(' ').toUpperCase().includes(term));
    count.textContent=rows.length+' / '+all.length+' 個核准 Profile';
    msg.textContent=api.busy()?'正在讀取…':api.problem()||'';
    list.replaceChildren();
    if(!rows.length&&!api.busy())list.append(el('p',all.length?'沒有符合的連線。':'尚無可用連線。可新增草稿或匯入已核准的設定。','cmHint'));
    for(const p of rows){
        const peer=slots.find(x=>x.slot!==slot&&x.profile===p.id),here=current===p.id;
        const state=here?'本區已連線':peer?'已在工作區 '+peer.slot:'未連線';
        const info=box('cmInfo',el('strong',p.label),el('small',p.id+'　·　'+p.transport+'　·　'+(p.owners?.join(', ')||'依政策取得 Schema')));
        const open=btn(here?'目前連線':peer?'切換工作區':current?'在新工作區開啟':'連線',()=>use(p),'go');
        const tools=row(open);
        if(here)tools.prepend(btn('中斷',api.disconnect));
        if(!here&&!peer&&!current)tools.append(btn('在新工作區開啟',()=>startNew(p.id)));
        if(!here&&!peer&&current)tools.append(btn('取代本區連線',()=>api.choose(p.id)));
        if(here||!current&&!peer)tools.prepend(btn('診斷',()=>api.choose(p.id,true)));
        for(const b of tools.children)b.disabled=api.busy()||(b.textContent==='在新工作區開啟'&&slots.length>=3);
        list.append(box('cmItem',el('b',p.environment,p.environment==='UAT'?'cmUat':'cmDev'),info,el('span',state,peer||here?'cmOnline':'cmHint'),tools))
    }
 }
 function notify(e){
    const m=e.data;
    if(m?.workspaceState&&Array.isArray(m.workspaceState)){
        slots=m.workspaceState;slot=m.slot;selected=m.selected;
        reviewWorkspace.revoke?.(slots,slot);
        draw();
        if(selected&&stale&&!working)queueMicrotask(refresh)
    }
    if(m?.profilesChanged){stale=true;queueMicrotask(refresh)}
    if(m?.comparison28){
        const v=m.comparison28,peer=slots.find(x=>x.slot===v.slot);
        if(!selected||peer?.slot===slot||!v.share||v.share!==peer?.share||!v.lease||!v.peer||live()?.lease!==v.lease||peer?.lease!==v.peer||peer.shared!==v.title||peer.profile!==v.source||api.current()!==live().profile)return;
        reviewWorkspace.receive?.(v)
    }
    if(['settings','dev','about','lab','evidence','visual','connection'].includes(m?.openPage)){
        if(document.querySelector('dialog:modal'))return;
        if(m.chooseProfile)api.preselect(m.chooseProfile);
        route(m.openPage)
    }
 }
 nativeHost?.addEventListener('message',notify);
 return {
    mount(stage){stage.append(center);draw();refresh()},
    update(){draw();if(stale&&selected&&!working&&!api.busy())queueMicrotask(refresh)},
    run, peers:()=>slots.filter(s=>s.slot!==slot&&s.shared&&s.lease&&s.share),current:live,
    openOther(){startNew(null)}
 }
};

// Session only. Native host policy, automated evidence and release decisions remain read-only.
window.openChecks28=(()=>{
 const panel=el('dialog',undefined,'tools28 checks28');
 panel.id='checks28';panel.setAttribute('aria-label','Phase 2J 人工走查');document.body.append(panel);
 let notes=phase2j.map(()=>({result:'REVIEW',note:''})),cursor=-1,revision=0;
 const version=()=>$('aboutDialog').dataset.version,build=()=>($('aboutDialog').dataset.sqlBuild||'').replace(/^Build /,'');
 const btn=(t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;return b};
 const row=(...c)=>{const r=el('div',undefined,'cmRow');r.append(...c);return r};
 function selector(label,values){
    const n=el('select');n.setAttribute('aria-label',label);
    values.forEach(t=>n.add(new Option(t,t)));n.onchange=render;return n
 }
 const groups=selector('類別',['全部類別',...new Set(phase2j.map(x=>x[0]))]);
 const range=selector('走查範圍',['全部編號','2J.1–100','2J.101–200']);
 const results=['REVIEW','PASS','FAIL','BLOCKED','SKIPPED'],filter=selector('結果',['全部結果',...results,'待補原因','未通過']);
 const search=el('input'),count=el('small'),list=el('div',undefined,'reviewRows28'),progress=el('progress'),notice=el('small');
 const stats=el('small'),picker=el('input');
 progress.max=notes.length;progress.setAttribute('aria-label','走查進度');
 notice.setAttribute('role','status');notice.className='cmFeedback';
 search.type='search';search.placeholder='搜尋 2J 編號、情境或備註';search.setAttribute('aria-label',search.placeholder);search.oninput=render;
 picker.type='file';picker.accept='.json';picker.hidden=true;
 const missing=n=>!['PASS','REVIEW'].includes(n.result)&&!n.note.trim();
 function update(){
    progress.value=notes.filter(n=>n.result!=='REVIEW'&&!missing(n)).length;
    count.textContent=progress.value+' / '+notes.length+' 已紀錄　·　'+notes.filter(missing).length+' 項待補原因';
    stats.textContent=results.map(s=>s+' '+notes.filter(n=>n.result===s).length).join('　')
 }
 function match(i){
    const [g,title,step]=phase2j[i],id='2J.'+(i+1),n=notes[i],term=search.value.trim().toLowerCase();
    if(range.selectedIndex&&range.selectedIndex!==(i<100?1:2)||groups.selectedIndex&&g!==groups.value)return false;
    if(filter.selectedIndex&&!(filter.value==='待補原因'?missing(n):filter.value==='未通過'?n.result!=='PASS':n.result===filter.value))return false;
    return /^(?:2j\.)?\d+$/.test(term)?Number(term.replace('2j.',''))===i+1:
        [id,g,title,step,n.note].join(' ').toLowerCase().includes(term)
 }
 function render(){
    const fragment=document.createDocumentFragment();
    phase2j.forEach(([g,title,step],i)=>{
        if(!match(i))return;
        const id='2J.'+(i+1),n=notes[i];
        const status=selector(id+' 結果',results),reason=el('input'),info=el('div',undefined,'cmInfo');
        info.append(el('b',id+'　'+title),el('small',g+' · '+step));status.value=n.result;
        reason.setAttribute('aria-label',id+' 紀錄');reason.placeholder='觀察或原因';reason.maxLength=500;reason.value=n.note;
        const change=()=>{
            cursor=i;n.note=reason.value;n.result=status.value;window.dirtyChecks28=true;revision++;
            reason.setAttribute('aria-invalid',String(missing(n)));notice.textContent='';update()
        };
        status.onchange=change;reason.oninput=change;reason.setAttribute('aria-invalid',String(missing(n)));
        const entry=row(info,status,reason);entry.dataset.index=i;
        entry.onfocusin=()=>{cursor=i};
        entry.onfocusout=e=>{if(e.relatedTarget&&!entry.contains(e.relatedTarget)&&!match(i))entry.remove()};
        fragment.append(entry)
    });
    if(!fragment.childNodes.length)fragment.append(el('p','沒有符合的項目。'));
    list.replaceChildren(fragment);list.scrollTop=0;notice.textContent='';update()
 }
 function next(){
    for(let n=1;n<=notes.length;n++){
        const i=(cursor+n)%notes.length;
        if(!match(i)||!(missing(notes[i])||notes[i].result==='REVIEW'))continue;
        const entry=list.querySelector('[data-index="'+i+'"]');
        if(entry){entry.scrollIntoView({block:'center'});entry.querySelector(missing(notes[i])?'input':'select').focus();return}
    }
    notice.textContent='目前篩選範圍沒有待驗或待補原因的項目。'
 }
 function reset(){range.selectedIndex=groups.selectedIndex=filter.selectedIndex=0;search.value='';render()}
 function save(){
    if(notes.some(missing)){reset();filter.value='待補原因';render();next();notice.textContent='FAIL、BLOCKED 或 SKIPPED 需填寫原因。';return}
    function locate(i,message){
        reset();
        list.querySelector('[data-index="'+i+'"] input').focus();
        notice.textContent='2J.'+(i+1)+' · '+message
    }
    const invalid=notes.findIndex(n=>/[\x00-\x08\x0a-\x1f\x7f]/.test(n.note)||n.note.length>500);
    if(invalid>=0)return locate(invalid,'備註含控制字元或超過 500 字，請修正。');
    if(!$('versionWarning').hidden||!/^[0-9a-f]{12}$/.test(build())){
        notice.textContent='無法核對版本及 Build，請保留本工作區。';return
    }
    const tab=notes.findIndex(n=>n.note.includes('\t'));
    if(tab>=0&&!confirm('2J.'+(tab+1)+' 等備註含 Tab。匯出時將所有 Tab 改為空格？本機原稿保持不變。'))
        return locate(tab,'請修正 Tab 後再匯出。');
    const text=JSON.stringify({format:'ODMS-review-2J-v1',version:version(),build:build(),manual:true,
      items:notes.map((v,i)=>({id:'2J.'+(i+1),result:v.result,note:v.note.replaceAll('\t',' ')}))},null,2);
    try{
        if(new Blob([text]).size>1048576)throw Error();
        readReview2J(JSON.parse(text),version(),build(),notes.length)
    }catch{notice.textContent='紀錄未通過匯入檢查，未匯出。請檢查版本、Build 及備註。';return}
    if(!confirm('請確認紀錄不含帳號、密碼、主機名稱或查詢資料。匯出全部 200 項？'))return;
    downloadText('ODMS-RC28.7-2J.json',text,'application/json')
 }
 picker.onchange=async()=>{
    const f=picker.files[0],before=revision;picker.value='';
    if(!f)return;
    try{
        if(!/\.json$/i.test(f.name)||f.size>1048576||!$('versionWarning').hidden)throw Error();
        const restored=readReview2J(JSON.parse(await f.text()),version(),build(),notes.length);
        if(!panel.open||before!==revision)throw Error();
        const done=restored.filter(n=>n.result!=='REVIEW').length;
        if(!confirm('相同版本與 Build，已紀錄 '+done+' 項。來源未驗證。取代本工作區全部走查紀錄？'))return;
        notes=restored;cursor=-1;revision++;window.dirtyChecks28=true;reset();notice.textContent='已載入人工紀錄，正式驗收狀態不變。'
    }catch{notice.textContent='無法匯入。請檢查版本、Build、檔案大小與 200 項內容。原紀錄已保留。'}
 };
 panel.onclose=()=>{revision++};
 const advance=btn('下一個待驗',next);advance.className='go';
 panel.append(row(el('h2','Phase 2J · 人工走查'),el('span',undefined,'spacer'),btn('匯入紀錄',()=>picker.click()),btn('匯出紀錄',save),btn('關閉',()=>panel.close())),
     el('p','離開工作區前請匯出。人工紀錄僅供覆核，不會變更 CI 或正式驗收結果。'),
     row(stats,el('span',undefined,'spacer'),advance),progress,count,
     row(range,groups,filter,search,btn('重設篩選',reset)),picker,notice,list);
 return ()=>{render();panel.showModal()}
})();

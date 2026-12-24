const phase2h=[
  [
    "工作首頁",
    "由目前批次開始，或從右側進入四步流程",
    "首頁與導覽"
  ],
  [
    "範例批次",
    "檢視已選取的資料，再前往參數映射",
    "首頁與導覽"
  ],
  [
    "快速搜尋",
    "輸入 SQL，使用方向鍵及 Enter 開啟工作區",
    "首頁與導覽"
  ],
  [
    "窄版導覽",
    "在 944 px 寬度展開與收合圖示列",
    "首頁與導覽"
  ],
  [
    "緊湊密度",
    "比較清單列高與按鈕間距",
    "首頁與導覽"
  ],
  [
    "專注模式",
    "收起側欄，保留主要工作區",
    "首頁與導覽"
  ],
  [
    "大字模式",
    "檢查文字換行與工具列是否可用",
    "首頁與導覽"
  ],
  [
    "開發指南",
    "由指南前往物件瀏覽及 SQL 工具",
    "首頁與導覽"
  ],
  [
    "設定與工具",
    "開啟連線設定或範本管理",
    "首頁與導覽"
  ],
  [
    "版本與歷史",
    "查看 RC26 提案內容與原版歷史",
    "首頁與導覽"
  ],
  [
    "智能插入",
    "雙擊 PERSON_ID，核對 SELECT 後的間距",
    "SQL 編輯器"
  ],
  [
    "句首與引號",
    "在句首插入欄位，保留原字串與註解",
    "SQL 編輯器"
  ],
  [
    "取代選區",
    "雙擊 NAME，只取代已選取的 OLD_NAME",
    "SQL 編輯器"
  ],
  [
    "限定名稱",
    "在 t. 後插入 PERSON_ID，不加入空格",
    "SQL 編輯器"
  ],
  [
    "多欄位分隔",
    "在 NAME 後插入第二欄，自動補上逗號",
    "SQL 編輯器"
  ],
  [
    "查找與取代",
    "搜尋 NAME，逐筆取代或全部取代",
    "SQL 編輯器"
  ],
  [
    "格式化與註解",
    "保留 Oracle q 引號與註解內的文字",
    "SQL 編輯器"
  ],
  [
    "參照面板",
    "拖曳分隔線或使用方向鍵，試用收合與還原",
    "SQL 編輯器"
  ],
  [
    "範本插入",
    "由右側範本清單插入 SQL 片段",
    "SQL 編輯器"
  ],
  [
    "比較與暫存",
    "核對原稿差異，關閉後按 Ctrl+S 暫存",
    "SQL 編輯器"
  ],
  [
    "混合結果",
    "比較正常、失敗、未處理與未知狀態",
    "結果分析"
  ],
  [
    "原始日誌",
    "展開、修改或收起輸入區，保留結果空間",
    "結果分析"
  ],
  [
    "ORA 錯誤定位",
    "選取錯誤列，檢閱唯一鍵與來源資料",
    "結果分析"
  ],
  [
    "PLS 引數錯誤",
    "檢查簽章及參數型別，片段禁止修正",
    "結果分析"
  ],
  [
    "SP2 腳本錯誤",
    "核對檔案路徑，片段無法證明交易狀態",
    "結果分析"
  ],
  [
    "失敗篩選",
    "切換僅失敗與錯誤分類並核對筆數",
    "結果分析"
  ],
  [
    "遇錯即停",
    "檢視成功碼 1 與其後未處理資料",
    "結果分析"
  ],
  [
    "未知交易",
    "核對 UNKNOWN 結果，禁止建立草稿",
    "結果分析"
  ],
  [
    "修正草稿",
    "僅模擬已核對回滾的失敗列，需再次確認",
    "結果分析"
  ],
  [
    "放大與匯出",
    "還原視窗，搜尋後匯出目前可見資料",
    "結果分析"
  ],
  [
    "物件總覽",
    "展開唯讀示範 Schema，單擊開啟預覽",
    "物件瀏覽"
  ],
  [
    "名稱篩選",
    "搜尋 STAFF，清除後還原已載入物件",
    "物件瀏覽"
  ],
  [
    "欄位瀏覽",
    "選取 F_STAFF 並檢閱欄位型別",
    "物件瀏覽"
  ],
  [
    "程式原始碼",
    "檢視 S_COMMON 的 Source 與大綱",
    "物件瀏覽"
  ],
  [
    "多分頁",
    "切換物件頁籤並固定要保留的頁面",
    "物件瀏覽"
  ],
  [
    "收藏清單",
    "使用星號篩選或移除收藏",
    "物件瀏覽"
  ],
  [
    "全域搜尋",
    "切換搜尋範圍，查找物件與欄位",
    "物件瀏覽"
  ],
  [
    "物件摘要",
    "勾選清單項目後開啟摘要",
    "物件瀏覽"
  ],
  [
    "DDL 與快照",
    "檢視可用的 DDL、建立快照及加入比較",
    "物件瀏覽"
  ],
  [
    "受限物件",
    "檢視無法取得 DDL 的示範物件",
    "物件瀏覽"
  ],
  [
    "資料庫輔助",
    "核對兩個必填目標欄位",
    "SQL Generator"
  ],
  [
    "貼上九欄",
    "九個來源欄中配對兩欄，檢查七個未映射欄",
    "SQL Generator"
  ],
  [
    "按名稱配對",
    "反向來源順序應保留正確對應",
    "SQL Generator"
  ],
  [
    "按位置配對",
    "切換按位置並檢視樣本變化",
    "SQL Generator"
  ],
  [
    "重複來源",
    "重複來源時停用套用",
    "SQL Generator"
  ],
  [
    "必填缺漏",
    "補回 NAME 的來源欄位",
    "SQL Generator"
  ],
  [
    "只看已映射",
    "預覽僅保留使用中的來源",
    "SQL Generator"
  ],
  [
    "最大化映射",
    "檢查完整欄位名稱和固定確認區",
    "SQL Generator"
  ],
  [
    "套用前確認",
    "勾選確認再更改映射，確認應重設",
    "SQL Generator"
  ],
  [
    "SQL 輸出",
    "檢查 INSERT、格式化與轉為草稿",
    "SQL Generator"
  ],
  [
    "匯入與選取",
    "貼上或載入範例，勾選需要處理的資料",
    "批次與核對"
  ],
  [
    "程序與函數",
    "搜尋程序或貼上定義，核對命名參數",
    "批次與核對"
  ],
  [
    "窄版映射",
    "檢查固定導覽按鈕及進階設定",
    "批次與核對"
  ],
  [
    "欄位自動配對",
    "以範例資料核對參數預覽",
    "批次與核對"
  ],
  [
    "執行策略",
    "檢查測試回滾、失敗處理與環境",
    "批次與核對"
  ],
  [
    "資料驗證",
    "核對資料與 SQL 預覽，僅供離線審閱",
    "批次與核對"
  ],
  [
    "並排預覽",
    "切換並排或單欄，檢查左右區域",
    "批次與核對"
  ],
  [
    "核對與日誌",
    "檢視 Pre / Post-check 及日誌工具",
    "批次與核對"
  ],
  [
    "前後 CSV",
    "匯入兩份資料，選擇識別欄再比較",
    "批次與核對"
  ],
  [
    "交易證據",
    "貼上日誌，確認錯誤批次不可視為已提交",
    "批次與核對"
  ],
  [
    "範本庫",
    "選取範本並檢視 SQL 內容",
    "資源與連線"
  ],
  [
    "收藏與搜尋",
    "使用收藏篩選，切換最近使用項目",
    "資源與連線"
  ],
  [
    "範本轉編輯器",
    "將範本開到查詢草稿",
    "資源與連線"
  ],
  [
    "快照比較",
    "查看兩側差異及同步捲動",
    "資源與連線"
  ],
  [
    "AI Context",
    "檢查送出前的內容審閱，原型沒有外送",
    "資源與連線"
  ],
  [
    "空白連線",
    "沒有核准設定時，連線維持停用",
    "資源與連線"
  ],
  [
    "唯讀設定",
    "選取模擬 DEV Profile，檢視環境資訊",
    "資源與連線"
  ],
  [
    "唯讀工作階段",
    "檢查頂部連線標記與診斷入口",
    "資源與連線"
  ],
  [
    "過期與復原",
    "中止模擬工作階段，重新選取設定",
    "資源與連線"
  ],
  [
    "核准 View",
    "沒有核准範圍時不能執行查詢",
    "資源與連線"
  ],
  [
    "人工走查",
    "從清單開啟情境並在頂部記錄觀察",
    "驗收中心"
  ],
  [
    "按工作區篩選",
    "檢閱 SQL 編輯器的十個情境",
    "驗收中心"
  ],
  [
    "精確編號搜尋",
    "輸入 2H.22 定位單一情境",
    "驗收中心"
  ],
  [
    "只看未完成",
    "排除已完成的走查，失敗需註明原因",
    "驗收中心"
  ],
  [
    "下一個待驗",
    "跳轉至下一項待驗紀錄",
    "驗收中心"
  ],
  [
    "截圖附件",
    "附加已審閱的 PNG 或 WebP，檢視與移除",
    "驗收中心"
  ],
  [
    "工作階段保存",
    "檢查自動儲存提示與圖片保存選項",
    "驗收中心"
  ],
  [
    "匯入匯出",
    "匯出 v16 JSON，再匯入確認格式檢查",
    "驗收中心"
  ],
  [
    "自動驗收對照",
    "對照 RC25.1 的 Windows 本機與 CI",
    "驗收中心"
  ],
  [
    "放行條件",
    "逐一核對未完成項目及放行限制",
    "驗收中心"
  ],
  [
    "八張原生畫面",
    "切換 RC25.1 本機原生截圖",
    "視覺基準"
  ],
  [
    "重開視窗",
    "拖曳分隔線確認窄版與重開後的相同布局",
    "視覺基準"
  ],
  [
    "環境差異",
    "切換參數映射與窄版的環境標記",
    "視覺基準"
  ],
  [
    "缺少基準",
    "範本庫無核准基準，保留待審",
    "視覺基準"
  ],
  [
    "映射偏差",
    "查看 8.83% 的歷史偏差與對照圖",
    "視覺基準"
  ],
  [
    "結果偏差",
    "查看 21.80% 的歷史偏差與對照圖",
    "視覺基準"
  ],
  [
    "並排檢視",
    "選取兩個畫面，並排核對布局",
    "視覺基準"
  ],
  [
    "差異檢視",
    "切換疊圖及差異模式，檢查位移",
    "視覺基準"
  ],
  [
    "審閱註記",
    "記錄接受或要求修正，不變更正式基準",
    "視覺基準"
  ],
  [
    "證據匯入",
    "使用原有驗收工具載入 JSON 與 PNG",
    "視覺基準"
  ],
  [
    "測試實驗室",
    "執行瀏覽器自測及 50,000 列量測",
    "測試與預覽"
  ],
  [
    "Windows 一鍵預覽",
    "選擇 PR 或 main 並檢查隔離路徑",
    "測試與預覽"
  ],
  [
    "固定版本驗收",
    "核對 RC25.1 已知提交與版本",
    "測試與預覽"
  ],
  [
    "版本不符",
    "檢視驗收前攔截與復原流程",
    "測試與預覽"
  ],
  [
    "工作目錄有變更",
    "模擬保留現有修改，改用新資料夾",
    "測試與預覽"
  ],
  [
    "剪貼簿佔用",
    "保留現有內容並略過 DDL 複製",
    "測試與預覽"
  ],
  [
    "DPI 與縮放",
    "比較瀏覽器尺寸與原生多螢幕限制",
    "測試與預覽"
  ],
  [
    "完整驗收",
    "演練 F 模式的檢查與證據輸出",
    "測試與預覽"
  ],
  [
    "失敗重試",
    "僅允許同一提交重試失敗項目",
    "測試與預覽"
  ],
  [
    "發佈前複核",
    "確認人工註記、原生證據及 Stable 封鎖",
    "測試與預覽"
  ]
]
;
const phase2g=[
  [
    "原生基準管理",
    "同時載入同一次驗收的 acceptance.json 與原生 PNG，選取畫面。"
  ],
  [
    "八個原生畫面清單",
    "逐一選取八個畫面，核對 ENV DIFF 及 MISSING。"
  ],
  [
    "多組已核准環境",
    "切換不同執行環境，確認核准副本只對應原來環境。"
  ],
  [
    "基準與實際並排",
    "選取左右參照與候選，核對工具列、內容與頁尾。"
  ],
  [
    "拖曳視覺比較",
    "拖動圖片下方滑桿，向左顯示更多本機畫面。"
  ],
  [
    "差異區域與比例",
    "查看紅色像素及比例，對照環境差異說明。"
  ],
  [
    "環境差異說明",
    "核對 WebView2、視窗大小及 DPI。環境不同時保留候選。"
  ],
  [
    "人工核准與拒絕",
    "核對完整驗收、版本、原始檔案與環境，填寫審查意見後核准或拒絕。"
  ],
  [
    "基準歷史與回復",
    "為同一畫面建立兩筆核准紀錄，從歷史回復上一版。"
  ],
  [
    "防止未核准替換",
    "以不同版本或重試證據嘗試核准，確認正式基準不變。"
  ],
  [
    "手動驗收清單",
    "切換人工走查項目的狀態並記錄原因。"
  ],
  [
    "自動與手動證據",
    "切換自動與人工分頁，確認手動標記不影響自動結果。"
  ],
  [
    "CI 與本機差異",
    "分別匯入 CI 及本機紀錄，核對各測試結果。"
  ],
  [
    "Clipboard 安全略過",
    "檢查 Clipboard 略過原因，保留既有剪貼簿內容。"
  ],
  [
    "Oracle 驗收紀錄",
    "核對 Oracle 狀態，於人工走查記錄待驗證條件。"
  ],
  [
    "DPI 驗收紀錄",
    "檢查實機 DPI 狀態，前往 2G.98 模擬切換螢幕。"
  ],
  [
    "驗收匯入與匯出",
    "在人工走查附加已審查截圖，匯出 JSON 再匯入。"
  ],
  [
    "Commit 一致性",
    "匯入不同提交的驗收紀錄，確認不可混用。"
  ],
  [
    "未完成與下一步",
    "逐項檢視未執行及欠缺基準的項目。"
  ],
  [
    "發佈條件摘要",
    "確認 Stable 保持 BLOCKED，人工紀錄不會解除限制。"
  ],
  [
    "連線狀態整合",
    "連線後查看頂部 Profile、時限及工作階段紀錄。"
  ],
  [
    "Profile、Schema 與環境",
    "查看時限提示、連線資訊、Schema 與 DEV 或 UAT。"
  ],
  [
    "Session 剩餘時間",
    "觀察唯讀請求後閒置計時與絕對時限。"
  ],
  [
    "逾時前提示",
    "等待倒數結束，觀察工作區如何保留草稿。"
  ],
  [
    "重新認證",
    "在原生視窗重新認證，核對新環境。"
  ],
  [
    "已核准 Profile 切換",
    "切換至另一已批准的 Profile 並重新認證，核對舊輸出失效。"
  ],
  [
    "連線診斷紀錄",
    "在合成測試或授權環境開啟工作階段紀錄。"
  ],
  [
    "失敗原因分類",
    "比對連線診斷階段與失敗分類。"
  ],
  [
    "Metadata 與映射失效",
    "重新認證後檢查舊映射，手動重新載入 Metadata。"
  ],
  [
    "中斷後保留草稿",
    "中斷後切到 SQL 編輯器，核對未儲存內容仍在。"
  ],
  [
    "最近物件與收藏",
    "選擇物件後按收藏，切換最近及收藏清單。"
  ],
  [
    "定位目前物件",
    "開啟目前物件的更多選單，按定位目前物件。"
  ],
  [
    "物件分頁管理",
    "開啟多個物件，切換並關閉分頁。"
  ],
  [
    "批量物件操作",
    "勾選兩個物件，合併匯出 DDL。"
  ],
  [
    "欄位搜尋與篩選",
    "使用欄位篩選文字，檢視名稱或型別。"
  ],
  [
    "複製欄位與定義",
    "分別複製名稱和定義，確認本頁剪貼簿內容。"
  ],
  [
    "複製 Owner 與物件名稱",
    "比較 Owner、名稱與完整名稱三種格式。"
  ],
  [
    "送往 SQL 編輯器",
    "從欄位操作建立 SELECT，再送往編輯器。"
  ],
  [
    "送往 SQL Generator",
    "按 SQL Generator，核對目標及欄位。"
  ],
  [
    "Procedure／Function 映射",
    "開啟程序或函數，按批次映射並自動配對。"
  ],
  [
    "DDL 預覽與匯出",
    "檢視 DDL 後使用既有授權複製及匯出。"
  ],
  [
    "Dependencies 導覽",
    "點擊相依物件，使用上方分頁返回。"
  ],
  [
    "Relationships 導覽",
    "沿著關聯欄位前往另一張表。"
  ],
  [
    "比較與快照整合",
    "建立快照後按比較，編輯右側以觀察差異。"
  ],
  [
    "AI Context 整合",
    "按 AI Context，確認只有物件定義。"
  ],
  [
    "多分頁與重新命名",
    "新增分頁，重新命名後關閉。"
  ],
  [
    "未儲存標示",
    "輸入 SQL 觀察圓點，再儲存草稿。"
  ],
  [
    "Oracle SQL 語法高亮",
    "切換 Check.sql，核對關鍵字、字串及數字顏色。"
  ],
  [
    "行號與選取",
    "按左側行號選取整行。"
  ],
  [
    "尋找與取代",
    "輸入關鍵字並按下一筆，再逐筆或全部取代。"
  ],
  [
    "跳至指定行",
    "輸入有效行號，測試超出範圍的提示。"
  ],
  [
    "自動換行",
    "加入長行並開關換行，觀察行號。"
  ],
  [
    "格式化 SQL",
    "輸入 select 'from' from dual; 並格式化，確認字串不變。"
  ],
  [
    "獨立復原與重做",
    "修改兩個分頁，再分別復原與重做。"
  ],
  [
    "單行及區塊註解",
    "選取 SQL 後按 -- 或 /* */，再次按下取消註解。"
  ],
  [
    "縮排與反縮排",
    "選取多行後按 Tab 或 Shift+Tab。"
  ],
  [
    "插入物件參照",
    "從右側選物件，按完整名稱或欄位插入。"
  ],
  [
    "插入範本",
    "在游標位置插入範本。"
  ],
  [
    "原稿與目前差異",
    "暫存草稿，修改後按比較原稿。"
  ],
  [
    "儲存與匯出",
    "儲存本頁草稿，再匯出 SQL。"
  ],
  [
    "左右並排比較",
    "選擇兩份同類型快照，開啟並排比較。"
  ],
  [
    "差異行對齊",
    "比較兩份含插入行的檔案，核對相同行對齊。"
  ],
  [
    "新增、刪除與修改",
    "比較綠色新增、紅色刪除和黃色修改。"
  ],
  [
    "同步捲動",
    "捲動任一側，關閉同步再比較。"
  ],
  [
    "上一個與下一個差異",
    "使用上下箭頭逐一檢視差異。"
  ],
  [
    "忽略空白",
    "切換忽略空白，比較差異總數。"
  ],
  [
    "忽略大小寫",
    "切換忽略大小寫，檢查 CREATE 行。"
  ],
  [
    "DDL 結構摘要",
    "向下檢視結構摘要，核對欄位與型別。"
  ],
  [
    "快照名稱與時間",
    "由 Explorer 建立快照，在快照管理重新命名並查看時間。"
  ],
  [
    "匯出差異報告",
    "匯出差異 JSON，核對方向、原文與行號。"
  ],
  [
    "成功及失敗摘要",
    "匯入日誌後核對正常、失敗、未處理及空值。"
  ],
  [
    "Oracle 錯誤分類",
    "使用錯誤類別選單篩選，展開錯誤代碼。"
  ],
  [
    "ORA／PLS／SP2 辨識",
    "切換 ORA、PLS、SP2 類別，檢查原文。"
  ],
  [
    "定位原始資料列",
    "展開來源列號，核對來源識別、內容及錯誤。"
  ],
  [
    "批次 ID 追蹤",
    "核對 Batch ID，前往核對與日誌。"
  ],
  [
    "只顯示失敗",
    "取消再勾選僅失敗，確認未知列不會被重送。"
  ],
  [
    "複製錯誤詳情",
    "按複製詳情檢視完整錯誤。"
  ],
  [
    "匯出失敗資料",
    "選擇錯誤類別後匯出失敗資料。"
  ],
  [
    "建立待修正批次",
    "對已核對的失敗回滾日誌建立修正選取，確認原資料仍在。"
  ],
  [
    "Journal 與核對狀態",
    "由已識別的批次開啟核對與日誌，再核對交易標記。"
  ],
  [
    "Explorer → Editor",
    "在 Explorer 的欄位 SQL 預覽送至編輯器。"
  ],
  [
    "Explorer → Generator",
    "選擇測試資料表，按產生 SQL。"
  ],
  [
    "Explorer → 批次",
    "從程序或套件進入參數映射。"
  ],
  [
    "Explorer → Compare",
    "將目前 DDL 送往比較與快照。"
  ],
  [
    "Explorer → AI Context",
    "檢視 AI Context 的實際範圍與敏感資訊警示。"
  ],
  [
    "範本 → Editor／Generator／批次",
    "由 SQL、文字或映射範本進入適用工作區，核對預覽。"
  ],
  [
    "Generator → Editor",
    "通過驗證並產生 SQL，再按草稿。"
  ],
  [
    "批次 SQL → Editor",
    "將預覽送往編輯器，確認新增獨立分頁。"
  ],
  [
    "匯入日誌 → 結果 → 核對",
    "在結果分析匯入同批次日誌，再前往核對與日誌。"
  ],
  [
    "失敗列 → 修正草稿",
    "選擇失敗列，建立修正草稿並核對來源。"
  ],
  [
    "工作區狀態隔離",
    "在兩個工作區修改資料後檢視分頁及草稿。"
  ],
  [
    "Profile 切換失效",
    "切換 Profile，重新認證後檢查失效映射。"
  ],
  [
    "未儲存內容保護",
    "建立未儲存分頁並嘗試關閉，測試取消。"
  ],
  [
    "大量資料效能",
    "量測合成資料生成與篩選，另核對真實批次上限。"
  ],
  [
    "多分頁記憶體",
    "開啟多個分頁，檢查草稿字元數與系統記憶體，再關閉分頁。"
  ],
  [
    "長時間操作",
    "檢查長時間閒置、重新認證與工作區還原。"
  ],
  [
    "快捷鍵衝突",
    "測試編輯器與全域快捷鍵的作用範圍。"
  ],
  [
    "Windows DPI 與多螢幕",
    "在 Windows 切換螢幕與 DPI，檢查尺寸、重啟及縮放。"
  ],
  [
    "完整回歸與 CI",
    "匯入相同版本的本機及 CI 報告，核對未完成項目。"
  ],
  [
    "安全負面測試與歷史",
    "覆核拒絕執行、未核准環境、錯誤版本與 UNKNOWN 交易測試，查看更新歷史。"
  ],
  [
    "智能插入欄位",
    "在 SELECT 後插入 PERSON_ID，核對完整 SQL 與間距。"
  ],
  [
    "句首保護",
    "在 select 前雙擊欄位，確保不會出現 PERSON_IDselect"
  ],
  [
    "選取後取代",
    "雙擊欄位取代 OLD_ID，保留相鄰逗號"
  ],
  [
    "SELECT 欄位分隔",
    "在 NAME 後插入欄位，應自動補逗號"
  ],
  [
    "句點與限定名稱",
    "在 t. 後插入 PERSON_ID，保持緊接"
  ],
  [
    "括號內插入",
    "將欄位置入 COUNT 括號，保留括號"
  ],
  [
    "保留換行與縮排",
    "在新行插入欄位，核對前方縮排"
  ],
  [
    "單擊選取與雙擊插入",
    "單擊後原文不變，雙擊才插入"
  ],
  [
    "切換物件參照",
    "從 Explorer 載入已核准的物件，展開第二組欄位。"
  ],
  [
    "插入範本",
    "選用右側範本，核對插入位置"
  ],
  [
    "收合參照區",
    "顯示參照後再收合，檢查編輯區寬度"
  ],
  [
    "拖曳調整面板",
    "拖動參照區左側把手後切換工作區"
  ],
  [
    "分頁切換與游標",
    "選取文字，新增分頁後返回核對選區"
  ],
  [
    "復原與重做",
    "復原剛才的插入，再重做"
  ],
  [
    "尋找與取代",
    "尋找 NAME，取代並核對筆數"
  ],
  [
    "跳至行",
    "按 Ctrl+G 輸入有效行號"
  ],
  [
    "換行與長句",
    "切換換行，檢查長行與行號"
  ],
  [
    "格式化與引號保護",
    "格式化，核對字串、q 引號及註解"
  ],
  [
    "註解與縮排",
    "選取多行後切換註解與縮排"
  ],
  [
    "比較原稿與暫存",
    "檢視比較後關閉並按 Ctrl+S"
  ],
  [
    "混合結果摘要",
    "比較四種狀態和文字標記"
  ],
  [
    "失敗與回滾",
    "確認失敗列顯示紅色及回滾提示"
  ],
  [
    "尚未處理",
    "只列出未處理項目"
  ],
  [
    "未知交易狀態",
    "確認未知交易無法建立修正草稿"
  ],
  [
    "空白日誌",
    "空白日誌不得顯示成功"
  ],
  [
    "放大與還原",
    "還原視窗後檢查篩選保留"
  ],
  [
    "僅看失敗",
    "取消僅失敗並核對總數"
  ],
  [
    "查找來源列",
    "輸入列號或錯誤文字"
  ],
  [
    "ORA 分類",
    "核對唯一鍵重複提示"
  ],
  [
    "PLS 分類",
    "檢查簽章與參數說明"
  ],
  [
    "SP2 分類",
    "檢查腳本路徑提示"
  ],
  [
    "錯誤明細",
    "點選來源列查看明細"
  ],
  [
    "定位來源資料",
    "確認來源識別及示範資料"
  ],
  [
    "複製錯誤摘要",
    "複製至模擬剪貼簿"
  ],
  [
    "匯出篩選結果",
    "匯出目前可見的列"
  ],
  [
    "核對與日誌",
    "開啟核對與日誌工作區"
  ],
  [
    "建立修正草稿",
    "勾選已核對後建立本機映射草稿"
  ],
  [
    "批次不符攔截",
    "核對不符提示及停用按鈕"
  ],
  [
    "日誌截斷",
    "檢查截斷警示與未知狀態"
  ],
  [
    "原始日誌分析",
    "貼上 ROW=2 FAILED: ORA-00001，確認僅供分析。"
  ],
  [
    "走查總覽",
    "核對完成進度和總數"
  ],
  [
    "依工作區篩選",
    "切換工作區，核對清單"
  ],
  [
    "編號與關鍵字",
    "輸入 2G.102 或關鍵字"
  ],
  [
    "只看未完成",
    "切換未完成篩選"
  ],
  [
    "下一個待驗項目",
    "按下一個待驗，定位到待驗列"
  ],
  [
    "通過紀錄",
    "標記 PASS 後檢查進度"
  ],
  [
    "失敗原因",
    "選 FAIL 並記錄原因"
  ],
  [
    "未執行原因",
    "選 SKIP 並記錄限制"
  ],
  [
    "重新審查",
    "改回 REVIEW 並觀察進度"
  ],
  [
    "附加畫面",
    "附加已審閱且不含敏感資訊的 PNG。"
  ],
  [
    "檢視與移除圖片",
    "按縮圖檢閱或移除"
  ],
  [
    "自動儲存",
    "啟用本機儲存並輸入備註，確認儲存提示。"
  ],
  [
    "恢復進度",
    "重新開啟後檢查上次位置"
  ],
  [
    "匯出走查",
    "審查內容後匯出本版本走查 JSON。"
  ],
  [
    "匯入走查",
    "匯入相同版本與 Build 的 JSON。"
  ],
  [
    "無效格式攔截",
    "不相容檔案應拒絕且保留原紀錄"
  ],
  [
    "本機與 CI",
    "比較兩組測試環境"
  ],
  [
    "驗收證據匯入",
    "載入同一輪的 acceptance.json 及原生 PNG。"
  ],
  [
    "放行條件",
    "確認人工結果無法變更正式狀態"
  ],
  [
    "回到情境",
    "由走查開啟工作區，再返回清單。"
  ],
  [
    "兩欄資料表",
    "確認 PERSON_ID 及 NAME 均為必填"
  ],
  [
    "九欄貼上預覽",
    "核對來源九欄與目標兩欄"
  ],
  [
    "完整來源名稱",
    "檢查來源下拉完整名稱"
  ],
  [
    "依名稱配對",
    "反向來源仍以名稱配對"
  ],
  [
    "依位置配對",
    "按位置後檢查來源變化"
  ],
  [
    "清除映射",
    "清除映射，確認套用停用"
  ],
  [
    "重複來源",
    "兩欄選同一來源應阻擋"
  ],
  [
    "必填欄位",
    "補回缺少的必填來源"
  ],
  [
    "只保留已映射",
    "只顯示兩個已配對來源"
  ],
  [
    "未映射提示",
    "核對七欄未輸出"
  ],
  [
    "最大化映射",
    "還原後核對確認區"
  ],
  [
    "確認取代",
    "先確認再套用，變更映射應重設確認"
  ],
  [
    "取消與保留",
    "取消後檢查原資料未改變"
  ],
  [
    "SQL 預覽",
    "核對輸出的欄位與值"
  ],
  [
    "多分頁與欄位設定",
    "新增分頁及開啟欄位設定"
  ],
  [
    "工作首頁",
    "載入範例，檢視批次步驟"
  ],
  [
    "批次參數映射",
    "開啟參數匯入與進階設定"
  ],
  [
    "窄版側欄",
    "檢查 944 px 側欄及固定頁尾"
  ],
  [
    "範本庫與收藏",
    "篩選收藏並檢查 SQL 預覽"
  ],
  [
    "未核准連線",
    "無 Profile 時不得連線"
  ],
  [
    "已核准唯讀範例",
    "使用已核准的 DEV 唯讀設定，無權限時記錄未執行。"
  ],
  [
    "Database Explorer",
    "瀏覽示範物件與欄位"
  ],
  [
    "比較與快照",
    "比較快照或貼上文字"
  ],
  [
    "AI Context",
    "檢閱本機 AI 內容，無外送"
  ],
  [
    "核准 View 查詢",
    "檢查未核准時無法查詢"
  ],
  [
    "設定與密度",
    "切換密度並核對間距"
  ],
  [
    "全域搜尋",
    "輸入 SQL 搜尋功能"
  ],
  [
    "開發指南",
    "檢查指南連結"
  ],
  [
    "共用狀態與焦點",
    "按 Tab 檢查焦點與文字狀態"
  ],
  [
    "版本與歷史",
    "查閱版本演進"
  ],
  [
    "八個原生畫面",
    "切換八個原生截圖"
  ],
  [
    "重開位置比較",
    "拖曳滑桿比對窄版與重開畫面"
  ],
  [
    "環境差異",
    "核對 WebView2 版本差異"
  ],
  [
    "缺少視覺基準",
    "缺少基準時應保留待審"
  ],
  [
    "映射偏差",
    "核對映射差異與 3% 門檻。"
  ],
  [
    "結果偏差",
    "核對結果差異與 3% 門檻。"
  ],
  [
    "WebView2 與 DPI",
    "核對 96 DPI 與真實多 DPI 限制"
  ],
  [
    "剪貼簿保護",
    "確認佔用時沒有覆寫"
  ],
  [
    "回歸自測",
    "執行本頁自測並核對實際結果"
  ],
  [
    "Stable 放行檢查",
    "確認 Stable 持續封鎖"
  ]
]
;
// Review copies only. No access to the release gate, native bridge or approved files.
const acceptanceDesk=(()=>{
 const {row,box,btn,check,gap,node}=workflow;
 const keys=['home','mapping','narrow','reopen','explorer','generator','paste','templates'];
 const labels=['工作首頁','參數映射','窄視窗','重新開啟','物件瀏覽器','SQL Generator','貼上映射','範本庫'];
 const statuses=['REVIEW','PASS','FAIL','SKIPPED','BLOCKED'];
 const runs=[],history=[],approved=new Map();
 let stage,screen,which=0,reference=0,shot=0,mode=0,view=0,generation=0,changed=false;
 const version=()=>$('aboutDialog').dataset.version;
 const build=()=>($('aboutDialog').dataset.sqlBuild||'').replace(/^Build /,'');
 const compatible=r=>r&&r.version===version()&&/^[a-f0-9]{12}$/.test(build())&&r.revision.slice(0,12)===build()&&!r.dirty&&r.mode!=='retry';
 const tag=s=>el('b',s,'wfTag '+(s==='PASS'?'wfPass':s==='FAIL'?'wfFail':s==='UNKNOWN'?'wfUnknown':'wfSkip'));
 const section=(name,...body)=>box('wfCard',el('h3',name),...body);
 const save=(name,data)=>downloadText(name,JSON.stringify(data,null,2),'application/json');
 const input=(s,p)=>{const x=el('input');x.placeholder=p;x.value=s;x.maxLength=400;return x};
 function select(names,i,fn){
    const sel=el('select');names.forEach(x=>sel.add(new Option(x)));sel.selectedIndex=i;
    sel.onchange=()=>fn(sel.selectedIndex);return sel
 }
 function grid(head,rows){
    const t=el('table'),h=t.createTHead().insertRow(),b=t.createTBody();
    for(const s of head)h.append(el('th',s));
    for(const r of rows){const tr=b.insertRow();for(const item of r)tr.insertCell().append(StringOrNode(item))}
    return box('wfScroll',t)
 }
 function StringOrNode(v){return v instanceof Node?v:String(v)}
 function read(accept,multiple,fn){
    const f=el('input');f.type='file';f.accept=accept;f.multiple=multiple;
    f.onchange=async()=>{
        try{
            const files=[...f.files];
            if(files.length>9||files.reduce((n,x)=>n+x.size,0)>24000000)throw Error();
            await fn(files);changed=true;draw()
        }catch{alert('未載入。請檢查格式、版本、影像尺寸及總大小（最多 24 MB）。')}
    };f.click()
 }
 async function image(file,webp=false){
    if(!file||file.size>3000000)throw Error();
    const bytes=new Uint8Array(await file.arrayBuffer()),data=new DataView(bytes.buffer);
    if(webp&&data.getUint32(0)===0x52494646&&data.getUint32(8)===0x57454250){
        const kind=data.getUint32(12);
        let w,h;
        if(kind===0x56503820){
            w=data.getUint16(26,true)&16383;h=data.getUint16(28,true)&16383
        }else if(kind===0x5650384c){
            const size=data.getUint32(21,true);w=1+(size&16383);h=1+((size>>>14)&16383)
        }else if(kind===0x56503858&&!(bytes[20]&2)){
            w=1+bytes[24]+256*data.getUint16(25,true);h=1+bytes[27]+256*data.getUint16(28,true)
        }else throw Error();
        if(!w||!h||w>4096||h>4096)throw Error();
        file=new Blob([bytes],{type:'image/webp'})
    }else if(data.getUint32(0)!==0x89504e47||data.getUint32(4)!==0x0d0a1a0a||data.getUint32(16)>4096||data.getUint32(20)>4096)throw Error();
    else file=new Blob([bytes],{type:'image/png'});
    const img=new Image();img.src=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(file)});
    await img.decode();if(img.naturalWidth>4096||img.naturalHeight>4096)throw Error();return img
 }
 async function load(files){
    const json=files.filter(f=>f.name.endsWith('.json'));
    if(json.length!==1||json[0].size>4000000||runs.length>=8)throw Error();
    const data=JSON.parse(await json[0].text());
    const {version,revision,mode,dirty,checks,native,utc}=data;
    if(typeof version!=='string'||!/^[a-f0-9]{40}$/.test(revision)||!['local','retry','ci'].includes(mode)||typeof dirty!=='boolean'||
        !Array.isArray(checks)||!checks.length||checks.length>200||!checks.every(x=>typeof x.name==='string'&&typeof x.status==='string')||typeof utc!=='string')throw Error();
    const record={version,revision,mode,dirty,utc,checks,frames:{},clipboard:String(data.nativeDiagnostics?.clipboard||'NOT RUN')};
    for(const key of keys){
        const frame=native?.[key],env=frame?.environment;
        if(!Array.isArray(env)||env.length!==8||!env.slice(1).every(Number.isFinite)||typeof env[0]!=='string')continue;
        const f=files.find(x=>x.name===key+'.png'),img=f?await image(f):null;
        if(img&&(img.width!==env[3]||img.height!==env[4]))throw Error();
        record.frames[key]={env:JSON.stringify(env),label:env.slice(0,5).join(' / '),img,status:String(frame.decision||'REVIEW')}
    }
    record.drift=[];
    for(const key of ['home','compare','generator','map','strategy','results']){
        const value=data.visual?.[key]?.drift;
        if(Number.isFinite(value)&&value>=0&&value<=100)record.drift.push([key,value])
    }
    runs.push(record);which=runs.length-1
 }
 function visual(root,run){
    const key=keys[shot],candidate=run?.frames[key],base=runs[reference]?.frames[key];
    const actual=candidate?.img,ref=base?.img,match=candidate&&base&&candidate.env===base.env;
    const rail=section('原生畫面 · '+keys.filter(x=>run?.frames[x]?.img).length+' / 8',...keys.map((k,i)=>{
        const f=run?.frames[k],b=approved.get(k+f?.env);
        return btn(labels[i]+'　'+(!f?.img?'缺圖':b?.run===which?'已核准副本':f.status),()=>{shot=i;draw()},i===shot?'active':'')
    }));
    const pane=section(labels[shot],row('參照',selector(reference,i=>{reference=i;draw()}),gap(),...['並排檢視','拖曳比較','差異標示'].map((s,i)=>btn(s,()=>{mode=i;draw()},mode===i?'active':''))));
    pane.append(el('p','參照與候選依次為 Runtime / DPI / Zoom / 寬 / 高。'+(match?'環境相符':'環境不同或資料不足，禁止直接替換。')),
        el('small','參照　'+(base?.label||'—')),el('small','候選　'+(candidate?.label||'—')));
    if(actual&&ref){
        const a=ref.cloneNode(),b=actual.cloneNode(),frame=box(mode?'wfOverlay':'wfImages',a,b);
        pane.append(frame);
        if(mode===1){
            const range=el('input');range.type='range';range.setAttribute('aria-label','拖曳對照');
            range.oninput=()=>b.style.clipPath='inset(0 0 0 '+range.value+'%)';range.oninput();pane.append(range)
        }
        if(mode===2){
            const c=el('canvas'),w=c.width=actual.width,h=c.height=actual.height,k=c.getContext('2d',{willReadFrequently:true});
            const pixels=img=>{k.drawImage(img,0,0,w,h);return k.getImageData(0,0,w,h).data};
            const x=pixels(ref),y=pixels(actual),z=k.createImageData(w,h);let count=0;
            for(let i=0;i<x.length;i+=4)if(Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))>38){
                z.data[i]=230;z.data[i+3]=175;count++
            }
            k.putImageData(z,0,0);frame.append(c);
            pane.append(el('p','差異 '+(100*count/(w*h)).toFixed(2)+'% · RGB 單通道差 > 38。'+(match?'':'縮放後僅供目視。')))
        }
    }else pane.append(el('p','請同時選取同一次驗收的 acceptance.json 和八張原生 PNG。缺圖時不作核准。'));
    function decide(ok){
        if(!actual||!compatible(run)||!keys.every(k=>run.frames[k]?.img)||!run.checks.some(c=>c.name==='WPF / WebView2'&&c.status==='PASS')||run.checks.some(c=>c.status==='FAIL'))return alert('BLOCKED · 請先核對完整版本、非重試結果及影像。');
        if(history.length>=200)return alert('本次審查紀錄已達 200 筆');
        const reason=prompt('僅供本機審查。請填寫影像與環境核對意見。')?.trim();
        if(!reason)return;
        const v={run:which,key,env:candidate.env,reason:reason.slice(0,400),ok,time:new Date().toISOString(),revision:run.revision};
        history.push(v);if(ok)approved.set(key+v.env,v);changed=true;draw()
    }
    pane.append(row(btn('拒絕',()=>decide(false)),btn('核准此環境副本',()=>decide(true),'go')));
    root.append(box('wfReview',rail,pane),section('基準歷史 · 只管理本次工作階段的審查副本',
        grid(['時間','畫面','環境','紀錄','操作'],history.map(v=>[v.time,v.key,v.env,v.reason,!v.ok?'已拒絕':btn(approved.get(v.key+v.env)===v?'目前版本':'回復此版本',()=>{
            if(!confirm('僅回復同環境已核准的副本？'))return;
            approved.set(v.key+v.env,v);reference=v.run;shot=keys.indexOf(v.key);changed=true;draw()
        })])),btn('匯出審查歷史',()=>save('baseline-review.json',{history,current:[...approved.values()]}))))
 }
 const selector=(index,fn)=>!runs.length?el('small','尚未載入紀錄'):select(runs.map((v,i)=>'#'+(i+1)+' '+v.mode+' · '+v.revision.slice(0,12)+' · '+v.utc),index,fn);
 function checklist(tasks,phase){
 const current=phase==='2H',prefix=phase+'.';
 const states=current?['REVIEW','PASS','FAIL','SKIP','UNKNOWN']:statuses;
 let manual={},photo='';
 const ranges=current?tasks.filter((_,i)=>i%10===0).map((x,i)=>[(i+1)*10,x[2]]):[[100,'RC25 全部'],[120,'SQL 編輯器'],[140,'結果分析'],[160,'驗收中心'],[175,'SQL Generator'],[190,'共用工作區'],[200,'視覺與安全']];
 const filters={query:'',area:0,state:0,pending:false,position:-1};
 const storageKey=()=>(current?'odms.review.2h.':'odms.review.v2.')+version()+'.'+build();
 let persist=false,savePhotos=false,loaded='',storageMessage='';
 function payload(includePhotos){
    return {format:current?'ODMS-review-2H':'ODMS-review-v2',version:version(),build:build(),position:filters.position,
        manual:Object.fromEntries(Object.entries(manual).map(([key,x])=>[key,{state:x.state,note:x.note,...(includePhotos&&x.img?{img:x.img}:{})}])),
        photo:includePhotos?photo:''}
 }
 function persistReview(){
    if(!persist)return;
    try{
        localStorage.setItem(storageKey(),JSON.stringify({...payload(savePhotos),savePhotos}));
        storageMessage=savePhotos?'已儲存紀錄及截圖':'已儲存紀錄，截圖僅保留於本次工作階段'
    }catch{storageMessage='本機儲存失敗，請匯出走查。'}
 }
 async function validatePhoto(src){
    if(!src)return '';
    if(typeof src!=='string'||!/^data:image\/(?:png|webp);base64,[a-zA-Z0-9+/=]+$/.test(src))throw Error();
    const normalized=await image(new Blob([Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}),current);
    if(normalized.src!==src)throw Error();
    return normalized.src
 }
 async function validated(v){
    if((current?v.format!=='ODMS-review-2H':!['ODMS-review-v1','ODMS-review-v2'].includes(v.format))||v.version!==version()||v.build!==build()||
        !v.manual||typeof v.manual!=='object'||Array.isArray(v.manual))throw Error();
    const clean={};
    for(const [k,x] of Object.entries(v.manual)){
        if(!/^(0|[1-9]\d{0,2})$/.test(k)||!tasks[k]||!Number.isInteger(x.state)||!states[x.state]||
            typeof x.note!=='string'||x.note.length>(current?500:400))throw Error();
        clean[k]={state:x.state,note:x.note,img:await validatePhoto(x.img)}
    }
    return {clean,attachment:await validatePhoto(v.photo)}
 }
 async function restore(v,ask){
    const {clean,attachment}=await validated(v);
    if(ask&&!confirm('僅取代人工走查紀錄，匯入結果不改變自動驗收。'))return;
    manual=clean;photo=attachment;
    filters.position=Number.isInteger(v.position)&&tasks[v.position]?v.position:-1;
    if(!ask){persist=true;savePhotos=v.savePhotos===true;storageMessage='已恢復本機走查紀錄'}
    else persistReview()
 }
 async function importManual([f]){await restore(JSON.parse(await f.text()),true)}
 function manualPanel(){
    const key=storageKey();
    if(loaded!==key){
        loaded=key;
        try{
            const data=localStorage.getItem(key);
            if(data&&!Object.keys(manual).length){
                const waiting=section('正在檢查本機走查紀錄');
                Promise.resolve().then(()=>restore(JSON.parse(data),false)).catch(()=>storageMessage='無法恢復，原檔未覆寫。').finally(()=>{if(waiting.isConnected)draw()});
                return waiting
            }
        }catch{storageMessage='無法存取本機儲存空間'}
    }
    const saved=el('small',storageMessage||'預設僅本次工作階段'),count=el('b'),progress=el('progress'),summary=el('small');
    const root=section('Phase '+phase+' · 人工走查'),query=input(filters.query,'編號、關鍵字或備註');
    const table=grid(['編號','情境及操作','結果','紀錄','截圖'],[]),body=table.querySelector('tbody');
    table.classList.add('wfManual');progress.max=tasks.length;
    const done=x=>x&&(x.state===1||([2,3].includes(x.state)&&x.note.trim()));
    function counts(){
        const values=Object.values(manual);
        progress.value=values.filter(done).length;count.textContent=progress.value+' / '+progress.max+' 已走查';
        summary.textContent=states.map((s,i)=>s+' '+(i?values.filter(x=>x.state===i).length:tasks.length-values.filter(x=>x.state).length)).join('　')+' · 失敗及未執行須記錄原因'
    }
    function update(){changed=true;persistReview();saved.textContent=storageMessage;counts()}
    function attach(rec,i){
        if(rec.img){
            const d=el('dialog',undefined,'wfModal'),img=new Image();img.src=rec.img;img.alt=prefix+(i+1);
            d.append(row(el('b',img.alt),gap(),btn('移除截圖',()=>{delete rec.img;update();d.close();refresh()}),btn('關閉',()=>d.close())),img);
            document.body.append(d);d.onclose=()=>d.remove();d.showModal();return
        }
        if(confirm('確認截圖已審閱且不含個人、連線或敏感資料？'))read(current?'.png,.webp':'.png',false,async ([f])=>{
            const src=(await image(f,current)).src;
            if(JSON.stringify(payload(true)).length+src.length>23000000)throw Error();
            rec.img=src;manual[i]=rec;filters.position=i;update()
        })
    }
    function refresh(){
        body.replaceChildren();counts();
        const needle=filters.query.trim().toLowerCase(),id=needle.startsWith(prefix.toLowerCase())&&/^[0-9]+$/.test(needle.slice(3))?[needle,needle.slice(3)]:null;
        tasks.forEach(([name,hint],i)=>{
            const area=ranges.findIndex(([end])=>i<end),rec=manual[i]||{state:0,note:''};
            if((filters.area&&filters.area!==area+1)||(filters.state&&filters.state!==rec.state+1)||
                (filters.pending&&done(rec))||(id?Number(id[1])!==i+1:!(prefix+(i+1)+' '+name+hint+rec.note).toLowerCase().includes(needle)))return;
            const tr=body.insertRow(),memo=input(rec.note,'觀察或原因');
            if(current)memo.maxLength=500;
            tr.dataset.index=i;tr.insertCell().textContent=prefix+(i+1);
            const detail=node('details','',el('summary',name),hint);
            if(current){
                const open=btn(name+' ↗',()=>{filters.position=i;persistReview();launch(i+1)});
                open.className='wfScene';open.title=hint;tr.insertCell().append(open,el('small',hint))
            }else if(i>=100){
                const target=['','editor','results','evidence','generator','start','visual'][area];
                const shared=['start','batch','batch','templates','connection','connection','explore','browse','ai','view','settings','start','dev','settings','about'];
                const dest=area===5?shared[i-175]:i>=196?'lab':target;
                detail.append(btn('前往工作區',()=>{filters.position=i;persistReview();document.dispatchEvent(new CustomEvent('odms-route',{detail:dest}))}))
            }
            if(!current)tr.insertCell().append(detail);
            const choice=select(states,rec.state,j=>{
                rec.state=j;manual[i]=rec;filters.position=i;update();paint();
                if(filters.state||filters.pending&&done(rec))refresh()
            });
            function paint(){choice.className=['wfNeutral','wfPass','wfFail','wfSkip','wfUnknown'][rec.state]}
            paint();choice.setAttribute('aria-label',prefix+(i+1)+' 結果');
            memo.oninput=()=>{rec.note=memo.value;manual[i]=rec;filters.position=i;update()};
            memo.onchange=()=>{if(filters.pending&&done(rec))refresh()};
            tr.insertCell().append(choice);tr.insertCell().append(memo);tr.insertCell().append(btn(rec.img?'檢視':'＋',()=>attach(rec,i)))
        });
        if(!body.rows.length){const cell=body.insertRow().insertCell();cell.colSpan=5;cell.textContent='沒有符合的情境。'}
    }
    function locate(next){
        const rows=[...body.rows].filter(x=>x.dataset.index!==undefined&&(!next||!done(manual[x.dataset.index])));
        const r=rows.find(x=>next?+x.dataset.index>filters.position:+x.dataset.index===filters.position)||rows[0];
        if(!r){saved.textContent='未找到待驗項目';return}
        filters.position=+r.dataset.index;persistReview();
        for(const t of body.rows)t.classList.toggle('wfCurrent',r===t);
        r.querySelector('select').focus();r.scrollIntoView({block:'center'})
    }
    query.oninput=()=>{filters.query=query.value;refresh()};
    const pictures=check('儲存截圖',savePhotos,v=>{
        savePhotos=v&&confirm('允許在此裝置保存已審閱的截圖？');
        pictures.firstChild.checked=savePhotos;update()
    });
    pictures.firstChild.disabled=!persist;
    const keep=check('本機自動儲存',persist,v=>{
        if(!confirm(v?'確認紀錄不含敏感資訊，並允許在此裝置保存？':'移除此版本本機副本？工作階段內容將保留。')){keep.firstChild.checked=persist;return}
        if(!v){
            try{localStorage.removeItem(key)}catch{keep.firstChild.checked=true;saved.textContent='移除失敗';return}
            savePhotos=pictures.firstChild.checked=false;storageMessage='僅本次工作階段'
        }
        persist=v;pictures.firstChild.disabled=!v;update()
    });
    root.append(row(count,progress,btn('繼續走查',()=>locate(false)),btn('下一個待驗',()=>locate(true),'go')),summary,
        row(select(['所有工作區',...ranges.map(x=>x[1])],filters.area,j=>{filters.area=j;refresh()}),query,
            select(['所有結果',...states],filters.state,j=>{filters.state=j;refresh()}),
            check('只看未完成',filters.pending,v=>{filters.pending=v;refresh()}),
            btn('重設篩選',()=>{Object.assign(filters,{area:0,state:0,pending:false,query:''});draw()})),
        row(btn('匯入走查',()=>read('.json',false,importManual)),
            btn(photo?'移除截圖':current?'附加 PNG / WebP':'附加審閱過的 PNG',()=>{
                if(photo){photo='';update();draw()}else if(confirm('已確認不含個人、連線或敏感資料？'))read(current?'.png,.webp':'.png',false,async ([f])=>{
                    const src=(await image(f,current)).src;if(JSON.stringify(payload(true)).length+src.length>23000000)throw Error();photo=src;update()
                })
            }),btn('匯出走查',()=>{if(confirm('確認已審閱備註和所有截圖，並有權匯出？'))save(current?'ODMS-2H.json':'ODMS-manual.json',payload(true))},'go'),
            keep,pictures,saved));
    if(photo){const img=new Image();img.src=photo;img.alt='人工審閱附件';root.append(img)}
    if(current){
        root.append(row(btn('匯入 v16 JSON',()=>read('.json',false,async ([file])=>{
            const data=JSON.parse(await file.text());
            if(data.schema!=='ODMS.v16'||!Array.isArray(data.records)||data.records.length!==100)throw Error();
            const clean={};
            for(const [i,x] of data.records.entries()){
                const state=v16.indexOf(x.s);
                if(x.id!==i+1||state<0||typeof x.note!=='string'||x.note.length>500)throw Error();
                clean[i]={state,note:x.note,img:await validatePhoto(x.img)}
            }
            if(!confirm('外部原型紀錄未核實。取代目前 2H 人工紀錄及附件？不影響正式驗收。'))return;
            manual=clean;photo='';update()
        })),btn('匯出 v16 JSON',()=>{
            if(confirm('只匯出逐項紀錄及其附件，略過全域附件。確認內容已審閱且有權匯出？'))
                save('ODMS_v16_Review.json',{schema:'ODMS.v16',records:tasks.map((_,i)=>({
                    id:i+1,s:v16[manual[i]?.state||0],note:manual[i]?.note||'',img:manual[i]?.img
                }))})
        }),el('small','原型格式僅供對照。正式紀錄請使用同版本、同 Build 的匯入走查。')))
    }
    refresh();root.append(table);return root
 }

 const v16=states;
 function preset(n){
    Object.assign(filters,{query:n===73?'2H.22':'',pending:n===74,area:n===72?2:0,state:0});
    if(n===75)requestAnimationFrame(()=>stage.querySelector('.wfManual')?.closest('.wfCard')?.querySelector('button.go')?.click())
 }
 function record(){
    const i=scenario-1,rec=manual[i]||{state:0,note:''},d=el('dialog',undefined,'wfModal');
    const state=select(states,rec.state,()=>{}),note=input(rec.note,'觀察或原因'),msg=el('small');
    note.maxLength=500;
    d.append(el('h3',prefix+scenario+'　'+tasks[i][0]),el('p',tasks[i][1]),row(state,note),msg,
        row(btn('取消',()=>d.close()),btn('儲存',()=>{
            if([2,3].includes(state.selectedIndex)&&!note.value.trim()){msg.textContent='請填寫原因';return}
            manual[i]={...rec,state:state.selectedIndex,note:note.value};filters.position=i;changed=true;
            persistReview();d.close();if(stage?.isConnected)draw();guide()
        },'go')));
    d.onclose=()=>d.remove();document.body.append(d);d.showModal()
 }
 function guide(){
    document.querySelector('#wfGuide')?.remove();
    if(!scenario)return;
    const bar=row(btn('‹',()=>launch(scenario===1?100:scenario-1)),btn(prefix+scenario+'　'+tasks[scenario-1][0],()=>{view=3;route('evidence')}),
        btn('›',()=>launch(scenario===100?1:scenario+1)),el('small',tasks[scenario-1][1]),gap(),
        btn('記錄結果 · '+states[manual[scenario-1]?.state||0],record,'go'),btn('結束走查',()=>{scenario=0;bar.remove()}));
    bar.id='wfGuide';document.querySelector('#ui .top').after(bar)
 }
 return {manualPanel,preset,guide}
 }
 const legacy=checklist(phase2g,'2G'),walk=checklist(phase2h,'2H');
 function simulate(root,n){
    const path=el('pre'),steps=box('wfSteps'),run=btn('開始演練',()=>show(true),'go');
    const source=select(['PR #3 · 固定 RC26','PR #3 · 最新預覽','main · 唯讀預覽'],0,()=>show());
    const mode=select(['F　完整驗收','僅預覽','R　重試失敗項目'],n===92?1:n===99?2:0,()=>show());
    const env=select(['乾淨工作目錄','版本不符','有未提交修改','剪貼簿已有內容','多螢幕 DPI 待驗','相同提交有可重試失敗','提交已變更'],
        ({94:1,95:2,96:3,97:4,99:5})[n]||0,()=>show());
    const reset=()=>{source.selectedIndex=mode.selectedIndex=env.selectedIndex=0;show()};
    function show(start=false){
        const e=env.selectedIndex,m=mode.selectedIndex,s=source.selectedIndex;
        path.textContent='%LOCALAPPDATA%\\ODMS-'+(s?'Preview\\'+(s===1?'PR-3':'main'):'Acceptance\\RC26-'+build())+
            '\n'+(s?'啟動前取回並核對版本':version()+' · '+build())+' · 隔離設定';
        const block=e===1?'版本不符，請重新取得指定版本。':e===2?'保留既有修改，改用新目錄。':
            e===6?'提交已變更，請重新完整驗收。':s&&m!==1?'此來源只開放預覽。':
            m===2&&e!==5?'沒有相同提交的失敗紀錄，請使用 F。':'';
        run.disabled=!!block;
        steps.replaceChildren(row(tag(block?'FAIL':'PASS'),el('b','來源與隔離目錄'),block||'保留既有 ODMS 與 Preview 資料'));
        if(block){steps.append(btn('改用乾淨隔離目錄',reset));return}
        steps.append(row(tag('PASS'),'版本及完整性 · Git 狀態與來源檔案檢查示意'));
        if(!start)return;
        if(m===1)steps.append(row(tag('PASS'),'準備開啟隔離工作區'));
        else steps.append(row(tag('PASS'),m===2?'僅重試同一提交的失敗項目，不視為完整驗收':'建置、政策、UI、原生畫面'),
            row(tag(e===3?'SKIP':'PASS'),e===3?'保留剪貼簿內容，略過複製':'空白剪貼簿檢查'),
            row(tag('SKIP'),'Oracle 19c、多螢幕 DPI 與 Stable 仍須另行驗收'),
            row(tag('REVIEW'),'acceptance.json · ODMS_Acceptance.html · NativeDiagnostics.zip'));
        steps.append(el('p','演練結束。沒有執行實際測試或建立發佈檔案。'))
    }
    const control=(label,field)=>{field.setAttribute('aria-label',label);return row(el('b',label),field)};
    root.append(box('wfPlan',section('Windows 預覽與驗收',row(tag('離線演練'),'不會啟動 Git、CMD、Oracle 或修改電腦設定。'),
        control('來源版本',source),control('執行方式',mode),control('模擬環境',env),path,
        row(btn('檢查環境',()=>show()),run,gap(),btn('重設',reset))),section('執行紀錄',steps)));
    show([96,97,98,99].includes(n))
 }
 function route(key){document.dispatchEvent(new CustomEvent('odms-route',{detail:key}))}
 let scenario=0,walkthrough;
 function launch(n){
    scenario=n;walk.guide();
    // Never replace user data, connect, or invent transaction evidence.
    const direct={3:'start',8:'dev',9:'settings',10:'about',51:'s0',52:'s1',53:'s1',54:'s1',55:'s2',56:'s3',57:'s1',
        58:'audit',59:'csv',60:'log',64:'browse',65:'ai',70:'view',91:'lab'};
    const dest=direct[n]||(n<=10?'start':n<=20?'editor':n<=30?'results':n<=40?'explore':n<=50?'generator':
        n<=63?'templates':n<=69?'connection':n<=80||n===100?'evidence':n<=90?'visual':'lab');
    if(n>=71&&n<=78)walk.preset(n);
    if(n>=71)view=n===79||n===91?0:n===80||n===100?2:n>=92?4:3;
    if(n>=81&&n<=90){
        shot=({82:3,83:2,84:7,85:1,87:1,88:3})[n]||0;
        mode=n===82?1:n===88?2:0
    }
    if(n>=11&&n<=20||n>=41&&n<=50)walkthrough(n);else route(dest);
    if(n===16)document.getElementById('devEditor')?.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true}));
    if(n===64)workflow.compare('SELECT PERSON_ID, NAME FROM DEMO.T_SAMPLE;','SELECT PERSON_ID, NAME, HIRE_DATE FROM DEMO.T_SAMPLE;','演練 · 查詢差異');
    if(n===3)document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}));
    if(n===57&&!document.body.classList.contains('split'))route('split');
    if(n>=21&&n<=30){
        if([22,23,24,25,28,29].includes(n)){
            const text=document.querySelector('.wfResults textarea');
            const examples={22:'ROW=2 FAILED: ORA-00001: duplicate key',23:'ROW=2 FAILED: ORA-00001: test',
                24:'ROW=2 FAILED: PLS-00306: wrong argument types',25:'ROW=2 FAILED: SP2-0310: unable to open file',
                28:'ROW=2 FAILED: UNKNOWN'};
            if(examples[n]){
                text.value=examples[n];text.dispatchEvent(new Event('input'));$('bsAnalyze').click()
            }
        }else{
            if(n===27){$('demoRule').value='1';$('demoFailure').value='stop'}
            $('bsDemo').click();document.querySelector('.log16').open=false;
            document.querySelector('.demo16').open=n===27
        }
    }
    if(n===26&&!$('wfFailed')?.checked)$('wfFailed')?.click();
    if(n===30)document.querySelector('.wfResults .bsRow button')?.click();

 }

 function evidence(root,run){
    root.append(row(...['自動驗收','人工走查','放行與下一步','2H 人工走查','Windows 演練','視覺基準'].map((s,i)=>btn(s,()=>{view=i;draw()},view===i?'active':''))));
    if(view===1){root.append(legacy.manualPanel());return}
    if(view===3){root.append(walk.manualPanel());return}
    if(view===4)return simulate(root,scenario);
    if(view===5)return visual(root,run);
    if(view===2)root.append(section('放行條件',tag('Stable · BLOCKED'),el('p','另需核對 Oracle 19c 授權環境、跨螢幕 DPI、剪貼簿、簽章、乾淨 VM 安裝與回復。走查及重試不會放行。')));
    if(view===0)root.append(section('RC25.1 · 2c1a835314d4 歷史對照',row(tag('Windows 本機 35 / 39'),tag('CI 每輪 36 / 39'),tag('版面 32 / 32')),el('small','歷史資料不列入本版驗收。請匯入本版紀錄以比較執行結果。')));
    if(!run){root.append(tag('Stable · BLOCKED'),el('p','請載入 acceptance.json，或前往人工走查。'));return}
    const all=new Set(runs.flatMap(x=>x.checks.map(c=>c.name)));
    const advice=name=>/Clipboard/.test(name)?'保留已有剪貼簿，於獨立空白工作階段重試':/Oracle/.test(name)?'等待授權的隔離環境':/DPI/.test(name)?'跨螢幕實測後重開':/Stable/.test(name)?'待簽章、安裝及回復驗收':'檢視診斷並執行完整驗收';
    root.append(row(tag(compatible(run)?'版本相符':'BLOCKED · 版本不同、工作樹或重試'),tag('Stable · BLOCKED'),el('small',run.version+' · '+run.revision)),
        el('p','Windows Clipboard · '+(['CHANGED','OCCUPIED'].includes(run.clipboard)?'SKIPPED · ':'')+run.clipboard));
    if(run.drift.length)root.append(section('瀏覽器視覺差異 · 3% 審查門檻',
        row(...run.drift.map(([name,v])=>el('span',name+' '+v+'%','wfTag '+(v>3?'wfFail':'wfPass'))))));
    if(view===2){
        root.append(grid(['待完成','狀態','下一步'],run.checks.filter(c=>c.status!=='PASS').map(c=>[c.name,c.status,advice(c.name)]).concat(keys.filter(k=>run.frames[k]?.status!=='MATCH').map(k=>[k,run.frames[k]?.status||'MISSING','於視覺基準核對環境及畫面']))));return
    }
    root.append(grid(['項目',...runs.map((r,i)=>'#'+(i+1)+' '+r.mode),'判定'],[...all].map(name=>{
        const values=runs.map(r=>r.checks.find(c=>c.name===name)?.status||'MISSING');
        return [name,...values.map(tag),runs.some(r=>r.revision!==run.revision)?'版本不同':new Set(values).size>1?'結果不同':'一致']
    })))
 }
 function lab(root){
    const output=el('pre','尚未量測'),id=++generation;
    root.append(section('工作區自測 · 不更改正式驗收',btn('執行自測',()=>{
        const cases=[
            ['select 1',0,0,'ID','select ID, 1'],
            ['SELECT A FROM T',8,8,'B','SELECT A, B FROM T'],
            ['t.',2,2,'ID','t.ID'],
            ['SELECT OLD FROM T',7,10,'ID','SELECT ID FROM T'],
            ['COUNT()',6,6,'ID','COUNT(ID)']
        ];
        output.textContent=cases.map(([sql,l,r,x,expected])=>
            (workflow.spliceSQL(sql,l,r,x)[0]===expected?'PASS':'FAIL')+' · '+expected
        ).concat((phase2g.length===200&&phase2h.length===100?'PASS':'FAIL')+' · '+(phase2g.length+phase2h.length)+' 項人工情境').join('\n')
    })),section('本機量測 · 與 CI、Windows 實機分開記錄',row(btn('量測 50,000 列',()=>{
        const start=performance.now(),rows=Array.from({length:50000},(_,i)=>'ROW'+i);
        output.textContent=rows.filter(x=>x.endsWith('7')).length+' 筆符合，生成及篩選 '+(performance.now()-start).toFixed(2)+' ms'
    }),btn('分頁及草稿',()=>output.textContent=JSON.stringify(window.odmsDocumentStats(),null,2)),
    btn('視窗與縮放',()=>output.textContent=innerWidth+' × '+innerHeight+' · DPR '+devicePixelRatio+' · 螢幕 '+screenInfo()),
    btn('工作階段',()=>output.textContent='本頁運行 '+Math.floor(performance.now()/1000)+' 秒 · '+$('signal').title),
    btn('開啟走查',()=>{if(id===generation){view=1;document.dispatchEvent(new CustomEvent('odms-route',{detail:'evidence'}))}})),output,
    ...phase2g.slice(90,100).map(([title,hint],i)=>el('p','2G.'+(i+91)+'　'+title+'　·　'+hint))));
    function screenInfo(){return window.screen.width+' × '+window.screen.height}
 }
 function draw(){
    if(!stage?.isConnected)return;
    stage.replaceChildren();
    if(screen==='lab'){
        stage.append(row(btn('工作區自測',()=>{view=0;draw()}),btn('Windows 演練',()=>{view=4;draw()})));
        return view===4?simulate(stage,scenario):lab(stage)
    }
    const run=runs[which];
    stage.append(row(btn('載入驗收紀錄與原生 PNG',()=>read('.json,.png',true,load),'go'),selector(which,i=>{which=i;draw()}),gap(),btn('清除匯入紀錄',()=>{
        if(confirm('清除本次匯入的驗收及視覺紀錄？')){runs.length=history.length=0;approved.clear();which=reference=0;draw()}
    })),el('small','匯入內容僅供對照，未驗證來源。最多八組，須自行確認檔案來自同一輪。正式基準與發佈狀態維持唯讀。'));
    if(screen==='visual'){
        if(scenario===85||scenario===86)stage.append(el('p','RC25.1 · 2c1a835314d4 歷史瀏覽器格點差異 · 參數映射 8.83% · 結果分析 21.80%。下方原生畫面依匯入證據顯示。'));
        visual(stage,run)
    }else evidence(stage,run)
 }
 return {mount(host,key,openDemo){walkthrough=openDemo;screen=key;stage=box('wfDesk');host.append(stage);draw()},get dirty(){return changed}}
})();


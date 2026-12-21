# AI Context Export — v3.1.0-rc.4

## 操作方式
1. Desktop 以既有批准 Profile 連線；不需要額外 AI API Key。
2. Object Explorer 選擇 Schema 及物件。可用「加入 AI Context」、勾選多個後「加入勾選物件」，或 Copy for AI…（前往審閱，不會立即複製未審閱內容）。清單可跨物件搜尋與 Schema 累積，但不可跨連線工作階段。
3. 左側 AI Context Export 開啟獨立工作區。可移除個別物件，選擇 Package Header / Body 或一層同 Schema referenced dependencies；確認候選名單才加入。相關搜尋有限制：每次 60 請求、每次物件 lookup 最多 3 頁、依賴第一頁、總共 20 個物件；非完整依賴圖。可手動補充。
4. 選擇 SQL / PL/SQL / API / 效能 / 文件 / 問題排查 / 結構比較範本，或自訂分類；「套用任務指令範本」經確認才取代自訂文字。來源預設關閉，PL/SQL/問題排查範本會選取來源，務必確認授權。
5. 收集並預覽。每個分類從 offset 0 開始，使用既有 structure/search/arguments/catalog 及 Session 驗證，最多 20 物件、200 請求、30 頁/分類、2 MiB 序列化資料列（不是最終 ZIP 大小）。超限保留標記為 truncated 的已收集資料，Coverage 列出未執行的物件/分類。網絡、身分、物件變更、取消等非預期失敗不提供部分匯出。程序搜尋仍最多 200 筆；Arguments 查詢沿用原有上限。
6. 審閱 Metadata、註解、Source、手動輸入的指令。偵測疑似常見明文憑證時阻擋所有匯出；掃描不是完整 DLP，亦不會自動遮蔽，可能漏報或誤報。排除相關分類/物件後重收集。完成審閱確認後可複製 Markdown 或選擇本機儲存。

## 檔案
- Markdown：任務、Coverage、每物件結構，表格內容以 fenced TSV 顯示，Source 以行號顯示。使用動態 fence，未將資料作 HTML 執行。
- JSON：結構化列及 Source 行，包含 coverage 狀態與限制。
- SQL：全部為 `--` 註解的參考文字，不是可執行 CREATE DDL。
- ZIP：AI_CONTEXT.md、CONTEXT.json、REFERENCE.sql、MANIFEST.json。ZIP STORE（無壓縮），固定安全路徑及 CRC32。非簽署或加密格式。

只在 Desktop 啟用新功能，離線與 Legacy 原有功能保持不變。沒有新增依賴、AI API、任意 SQL、業務資料列、DBA 權限或政策修改。匯出不主動包含 Profile、DB identity、Host、帳戶、密碼/Token 或 connection string；原始碼/註解本身仍可能含敏感資訊或 prompt injection。將內容視為不可信參考。跨 Schema 關係與 Filtered Profile source 權限遵守既有規則。DB 版本未驗證，空結果不等於不存在。多次查詢非一致性快照，LAST_DDL_TIME 比較不是完整的並發保證。

目前未提供完整 DDL、逐物件 SQL 檔案、實際 Sample Data、遮蔽、保存自訂範本、跨 Profile 比對或自動上傳。比較範本只是任務指令，沒有差異引擎。Context size/token 估算是粗略字元估算，不是 tokenizer。Windows SaveFileDialog、真實 Oracle 及 WebView2 安全邊界仍待驗證。

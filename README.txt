EPUB Studio v0.3
解壓後以 Chrome 開啟 index.html；需網路載入 Mammoth、JSZip、DOMPurify。
保留 v0.2 專案格式。新增場景辨識、空白段落選項、手動段落樣式、視覺化 CSS、乾淨 XHTML 與圖片命名。
視覺設定會覆蓋 CSS 對應屬性；既有場景符號保留。Word 樣式名稱須與原稿一致。
輸出前執行結構檢查；仍須 Sigil 與 EPUBCheck 實測。


v0.3.1：每章可選文字、圖片取代、圖片＋文字、隱藏。圖片模式必須上傳扉頁；切換模式保留已上傳圖片但非圖片模式不輸出。目錄不受影響。舊專案依 hide 與 front 欄位自動轉換。
v0.4 beta: Pages IWA 純文字與段落匯入，尚不支援原始樣式、圖片或多文字區塊。請核對正文。

 v0.4.1 beta：封面依檔案簽章辨識 PNG/JPEG，解碼檢查、讀取狀態、移除封面及 OPF 連結檢查。

0.4.2: 預設移除未標記空白段落，正文段距 0.3em；保留手動場景分隔及其他樣式。舊專案保留原設定，請手動調整。

0.4.3: 防止刪除最後一章；可復原本次工作階段刪除的章節（開啟其他專案或重新整理後清除）；明確區分隱藏標題及刪除整章。

v0.4.4 beta：輸出按鈕旁即時顯示欄位缺漏、檢查／輸出進度、錯誤及下載狀態。

v0.5.1: 基本設定優先，進階出版資訊、Word 樣式、XHTML、段落樣式及 CSS 預設收合；匯入設定移至原稿匯入旁。轉換程式不變，沒有自動儲存。

 v0.5.2: Red required-field labels and asterisks; conditional chapter image marked when visible. Conversion logic unchanged.

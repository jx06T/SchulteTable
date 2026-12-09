# 舒爾特方格 SEO 稽核與追蹤

稽核日期為 2026-12-09（台灣時間）。正式站稽核記錄部署前的回應，本機驗收使用此次修改後的產物。網站沿用 Svelte 5、Vite 與 Cloudflare Workers Static Assets。Vite 在建置時輸出各公開頁的內容及 metadata，瀏覽器載入後接手遊戲與練習單操作。

## P0 技術稽核

| 項目 | 正式站基準 | 此次處理與本機驗收 |
| --- | --- | --- |
| HTTPS 與永久轉址 | HTTPS 正常，HTTP 首頁回傳 200。抽測的尾斜線網址回傳 301，但 `/about/index.html` 回傳 307。 | Worker 將正式網域 HTTP 導向 HTTPS 標準路徑（308）。尾斜線、明確的 `index.html` 及歷史網址以 301 轉址。保留查詢參數。 |
| Canonical 與參數 | 八個標準網址皆回傳 200 並各有自己的 Canonical。抽測 UTM 與自訂棋盤網址仍可開啟，Canonical 指向同頁的無參數版本。 | 沿用無尾斜線的既有公開網址。Sitemap、Canonical 和 HTML 站內連結使用同一規則，參數繼續供遊戲與練習單使用。 |
| Robots 與 Sitemap | 兩份檔案皆回傳 200。Sitemap 含首頁、關於、練習單、五種棋盤，共八個正式 HTTPS 網址。Robots 允許爬取，Sitemap 未填 lastmod。 | 加入評分與變體指南，共十個有獨立 HTML 的可索引網址。預覽網域的 HTML 另送出 `X-Robots-Tag: noindex, follow`。 |
| 個人及暫態頁 | `/me`、遊玩頁已有 noindex，短成績連結可供收件人開啟。 | 沿用個人、遊玩與分享頁的索引控制。分享頁的 noindex 管理搜尋曝光，持連結可讀的行為照舊。 |
| 原始 HTML 與深層網址 | 五種棋盤已各有 HTML，但主標題都叫「開局確認」。首頁原始 HTML 缺主要內容。不存在的網址回傳 404。 | 首頁建置輸出主標題、試玩預覽、玩法和可爬取的連結。棋盤頁的 H1 使用棋盤類型全名，例如「不規則多邊形」。開局確認與預設名稱顯示在預覽區。關閉 JavaScript 抽驗公開頁，檢查深層路由、重新整理和 404。 |
| 語意及社群呈現 | 已有網站圖示及分享圖片。 | 驗證十頁各有一個 H1、獨立 Title 與 Description、`zh-Hant` 和 HTTPS 分享圖片。練習單預覽有可讀名稱。 |

Canonical、重複網址與 JavaScript 頁面採 Google 的爬取指引檢查。Worker 保留既有的靜態資產流程，路徑規則由 Vite 和 Worker 共用。[Google Canonical 指引](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) · [Cloudflare Worker 與靜態資產路由](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)

## P1 與 P2 關鍵字和頁面對應

以繁體中文與台灣常見用語查詢，每組檢視搜尋工具回傳的前 8 筆。結果包含部分簡體中文、App Store 或其他地區頁面。下表記錄用來判斷搜尋意圖的頁面樣本。實際 Google 台灣結果、搜尋量、流量與排名須透過有權限的資料核對。

| 優先 | 代表查詢與相關用語 | 承接頁 | 搜尋結果與頁面定位 |
| --- | --- | --- | --- |
| P1 | 舒爾特方格線上、舒爾特方格線上版、Schulte Table | `/` | 常見結果是直接可玩的小遊戲，也有教室或朋友排行。本站首屏維持選局，底下說明基本玩法與五種棋盤。[小雞快玩](https://gggames.cc/zht/game/schulte-table) · [PLAYROOM](https://playroom-game.com/zh-tw/schulte/) · [小森課堂](https://classmori.com/tools/schulte-table) · [Cleverini](https://cleverini.com/zh-hant/games/schulte-table/) · [Quizzz](https://quizzz.techtranslab.com/zh-TW/features/schulte-grid) |
| P1 | 舒爾特方格產生器、PDF、列印、練習單 | `/worksheets` | 結果包含可調的 A4 產生器、瀏覽器列印與固定 PDF。本站著重 1–20 頁的批量生成、兩種排版、五種棋盤和可回到同玩法的 QR Code。[ToolPiyo](https://toolpiyo.com/tools/schulte-grid-generator) · [線上列印](https://schulte-table.org/zh/schulte-table-printable) · [固定 PDF](https://schulte-table.org/zh/schulte-table-pdf) · [Concentration Grids](https://concentrationgrids.com/zh-tw) · [列印資源](https://schulte-table.org/zh/resources) |
| P1 | 舒爾特方格是什麼、舒爾特方格怎麼玩 | `/about` | 多個遊戲網站把定義和玩法放在操作區。本站由關於頁解釋玩法、起源和練習方式，並連回實際模式。[Yorimichi](https://yorimichi-games.com/zh-hant/schulte/) · [Brainmo](https://www.brainmo.app/zh-hant/games/schulte-grid) · [Plyyard](https://schulte.plyyard.com/zh-tw/) · [小森課堂](https://classmori.com/tools/schulte-table) · [PLAYROOM](https://playroom-game.com/zh-tw/schulte/) |
| P1 | 舒爾特方格幾秒算快、舒爾特方格評分、標準時間 | `/guide/scoring` | 結果混合線上測試、App 和時間解說。評分指南展示與遊戲共用資料的 5×5 評級表，並說明計時、排名與百分位。[WebGround](https://webground.app/zh-tw/games/schulte-table/) · [小森課堂](https://classmori.com/tools/schulte-table) · [腦力技能庫](https://brainskillhub.com/zh/games/schulte-table) · [時間解說](https://www.adhdfocuspro.com/zh-Hant/resources/schulte-grid-average-time) · [台灣 App Store](https://apps.apple.com/tw/app/id6764247661) |
| P2 | 舒爾特方格變體、不同格數、字母、倒序、Schulte Grid Variants | `/guide/variants` 與五個 `/boards/…` | 常見結果提供規則切換、格數調整或練習方式。變體指南比較格數、布局、動態及規則，五個棋盤頁提供各自的預覽與開局入口。[Yorimichi](https://yorimichi-games.com/zh-hant/schulte/) · [查找規則](https://schulte-table.org/zh/schulte-table-exercises) · [模式成績](https://schulte-table.org/zh/blog/why-schulte-table-modes-need-separate-results) · [Plyyard 規則](https://schulte.plyyard.com/zh/rules/) · [自訂方格](https://schulte-table.org/zh/custom-schulte-table) |
| P2 | 舒爾特方格有用嗎、注意力、練習技巧 | `/about` | 結果包含研究整理、遊戲和產品介紹。本站介紹作答時的視覺搜尋、練習方式與證據界線。網站內文引用實際的雙色方格研究。[Optics Trainer](https://www.opticstrainer.com/zh/guides/schulte-table/) · [WebGround](https://webground.app/zh-tw/games/schulte-table/) · [ADHD Focus Pro](https://www.adhdfocuspro.com/zh-Hant/resources/is-schulte-grid-effective-for-adhd) · [台灣 App Store](https://apps.apple.com/tw/app/id6744963490) · [雙色方格原始研究](https://doi.org/10.1002/brb3.2471) |

評分與棋盤比較各有不同的查詢目的，兩篇指南各自提供完整答案和挑戰入口。關於頁保留基本玩法、起源、搜尋技巧與研究限制，也保留舊段落錨點供既有連結使用。個人紀錄、單次分享及產生的 PDF 排除於站內索引入口。結構化資料留待有符合資格的內容時再評估。

## 手機效能及功能驗收

以 Lighthouse 12.8.2 的手機模擬測試同機前後各三次，表列中位數。首頁的 LCP 減少約 0.31 秒。練習單頁的 LCP 差約 0.05 秒，落在各次測量的波動內。兩頁都延後載入練習單匯出的程式，生成時才取得 PDF 和 QR Code 依賴。

| 頁面 | 效能分數，前 → 後 | LCP，前 → 後 | CLS，前 → 後 | TBT，前 → 後 |
| --- | --- | --- | --- | --- |
| 首頁 | 98 → 99 | 1.90 → 1.59 秒 | 0 → 0 | 100 → 34 ms |
| 練習單 | 99 → 99 | 1.68 → 1.73 秒 | 0 → 0 | 100 → 100 ms |

首頁和練習單頁的 Lighthouse 自動無障礙與 SEO 檢查皆為 100。Playwright 使用 Edge 驗證 320 px 與 1280 px 的頁面、鍵盤遊玩、手機模擬觸控及誤點、結算重整及紀錄，以及無 JavaScript 的頁面內容與連結。實際下載單張及雙張排版 PDF，確認 A4 方向、兩張題目使用不同排列，並解碼紙上三組 QR Code，皆回到測試站同設定的開局路徑。

Worker dry run、TypeScript、靜態 SEO 與本機 D1 路由測試已通過。正式站 PageSpeed Insights API 回傳配額限制，因此前後比較採同機、同手機模擬條件的 Lighthouse。實驗室的 LCP、CLS 及 TBT 與正式使用者的第 75 百分位 LCP、CLS、INP 要分開追蹤。[Core Web Vitals 定義](https://web.dev/articles/vitals)

## 上線與 GSC 基準

目前修改在本機。本站的 Search Console 資源未對此工作階段開放，Sitemap 提交狀態、Google 選定的 Canonical、實際索引狀態及搜尋數據有待站主環境驗證。

1. 部署前保存 GSC「成效」基準。搜尋類型用「網頁」，地區選台灣，匯出最近 28 天的查詢、頁面、裝置、點擊、曝光、CTR 和平均排名。優先將首頁、`/worksheets`、`/about` 與五種棋盤的查詢和登陸頁對照上表。保留擷取日期，區分裝置及品牌詞。 [GSC 成效報表](https://support.google.com/webmasters/answer/7576553)
2. 部署後檢查十個公開網址回傳 200，HTTP 與尾斜線各一次轉到 HTTPS 標準網址，參數保留且 Canonical 正確。抽查預覽、個人頁、遊玩路徑、成績分享和未知路徑的狀態與索引指令。
3. 在 GSC「Sitemap」確認 `sitemap.xml` 是否已提交、是否讀取成功，以及發現的網址是否符合十頁範圍。首次提交或修正讀取錯誤時使用正式網址。以「網址審查」檢查首頁、關於、練習單、兩篇指南和至少一個棋盤的即時版本，再查看 Google 選定的 Canonical。必要時請求重新索引重要改版頁。即時測試和請求索引需另看後續索引結果。[GSC Sitemap 說明](https://support.google.com/webmasters/answer/7451001) · [GSC 網址審查](https://support.google.com/webmasters/answer/9012289)
4. 累積一個完整 28 天後用相同篩選比較。依查詢及實際登陸頁看曝光、點擊與 CTR，再對照平均排名、收錄及裝置差異。有足夠實地資料時，另外比較正式站的 LCP、INP 和 CLS 第 75 百分位。

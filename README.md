# Schulte Table · 舒爾特方格

![Schulte Table 圖示](docs/readme-icon.png)

依序找出打散的數字，完成後查看用時與誤點。可以在線上挑戰動態棋盤，也能把題目印成 A4 練習單。

**[開始遊戲](https://schulte.jx06t.com/)** · [開啟經典 5×5](https://schulte.jx06t.com/boards/classic) · [產生練習單](https://schulte.jx06t.com/worksheets)

![Schulte Table 桌面首頁，左側選擇棋盤，右側預覽旋轉圓環](docs/screenshots/home.jpg)

## 玩法

- **18 組官方挑戰。** 五種棋盤包含經典方格、同心圓環、蜂巢、不規則多邊形與隨機散佈。可以試內外圈反向旋轉，也能玩圓圈會彼此讓路的「借過一下」。
- **自訂玩法。** 可改格數、倒序、字母、記憶預覽或動態。分享設定後，朋友會用同一套規則生成新棋盤。
- **紙本練習。** 批量產生 1–20 頁 A4 PDF，每頁排一張或兩張。掃描 QR Code 可開啟同設定的線上挑戰。

[玩法說明](https://schulte.jx06t.com/about) · [手機遊玩畫面](docs/screenshots/rings.jpg)

## 成績與資料

每組官方挑戰以玩家的最佳用時獨立排名。自訂預設與完整對局保存在目前的瀏覽器，可從「我的成績」查看對局，或在資料管理中匯出及匯入 JSON 備份。單局成績可分享為公開連結或圖片。

## 本機開發

在專案目錄使用 Node.js 22.12 或更新版本。

```sh
npm ci
npm run dev
```

開啟 [localhost:5173](http://localhost:5173) 即可玩棋盤與匯出練習單。

**測試排行榜或公開成績連結**時，請另開終端機啟動本機 Worker 與 D1。

```sh
npx wrangler d1 migrations apply schulte-db --local
npm run dev:worker
```

`npm run build:worker` 將 HTML、CSS 與 JavaScript 輸出到 `dist/`，供 Cloudflare Workers 部署。

技術使用 Svelte 5、Vite、Paper.js 和 Cloudflare Workers／D1。詳見[專案架構](docs/architecture.md)。

import { boardCodeForPath, boardPages } from '../src/lib/board-pages'
import { officialPresets } from '../src/lib/preset-config'
import { batchUrl, boardPath } from '../src/lib/share-settings'
import { siteFooter, siteHeader } from './content-layout'
import { boardPreview } from './board-preview'
import { presetDisplayName } from '../src/lib/official-challenges'

export function boardHtml(path: string) {
  const code = boardCodeForPath(path)
  if (!code) return
  const page = boardPages[code]
  const preset = officialPresets[code]
  const title = `${page.title} · Schulte Table`
  const startLink = `<a class="primary start ready-start" href="${boardPath(preset,'play')}">開始遊戲</a>`

  return `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#ecebe6">
    <meta name="description" content="${page.description}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${page.description}">
    <meta property="og:type" content="website">
    <link rel="icon" href="/icon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/src/app.css">
    <title>${title}</title>
  </head>
  <body>
    <div id="app">
      <div class="shell">
        ${siteHeader({ active:'home' })}
        <main>
          <section class="interior ready-page">
            <div class="section-heading"><h1>${preset.layout}</h1><a class="text-button" href="/">返回</a></div>
            <aside class="settings-preview">
              <div class="preview-heading">
                <p class="ready-preset"><strong>${presetDisplayName(preset)}</strong></p>
                <span class="ready-preview-meta">${preset.count} 格 · 正向計時</span>
              </div>
              <figure class="sample-image">${boardPreview(preset)}</figure>
            </aside>
            ${startLink}
            <section class="ready-details">
              <h2>玩法細節</h2>
              <p class="note">${page.english} · ${page.heading}</p>
              <p>${page.detail}</p>
              <p><a href="${batchUrl(preset).replaceAll('&','&amp;')}">批量生成 ${preset.name} 練習單</a></p>
              <p><a href="/guide/variants">比較五種棋盤玩法</a></p>
            </section>
            <noscript><p class="note">開啟 JavaScript 即可遊玩或調整設定。</p></noscript>
          </section>
        </main>
        ${siteFooter()}
      </div>
    </div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>`
}

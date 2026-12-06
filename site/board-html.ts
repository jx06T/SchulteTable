import { sampleBoard, boardSize } from '../src/lib/board-layout'
import { boardCodeForPath, boardPages } from '../src/lib/board-pages'
import { officialPresets } from '../src/lib/preset-config'
import { batchUrl, boardPath } from '../src/lib/share-settings'
import { siteHeader } from './content-layout'

export function boardHtml(path: string) {
  const code = boardCodeForPath(path)
  if (!code) return
  const page = boardPages[code]
  const preset = officialPresets[code]
  const title = `${page.title} · Schulte Table`
  const preview = sampleBoard(preset).map(cell => `
      <path d="${cell.path}" fill="var(--color-paper)" stroke="var(--color-ink)" stroke-width="1"/>
      <text x="${cell.center[0]}" y="${cell.center[1]}" text-anchor="middle" dominant-baseline="central" fill="var(--color-ink)" font-size="${cell.fontSize}">${cell.value}</text>`).join('')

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
            <div class="section-heading"><h1>開局確認</h1><a class="text-button" href="/#home">返回</a></div>
            <aside class="settings-preview">
              <div class="preview-heading"><h2>${preset.name}</h2><span>${preset.count} 格</span></div>
              <div class="preview-hud"><span>正向計時</span></div>
              <figure class="sample-image">
                <svg viewBox="0 0 ${boardSize} ${boardSize}" role="img" aria-label="${preset.layout}預覽">${preview}
                </svg>
              </figure>
              <p class="summary">${preset.layout} · ${preset.motion ? '動態' : '靜止'}</p>
            </aside>
            <a class="primary start" href="${boardPath(preset,'play')}">開始遊戲</a>
            <details class="rule-summary">
              <summary>玩法細節</summary>
              <p class="note">${page.english} · ${page.heading}</p>
              <p>${page.detail}</p>
              <p><a href="${batchUrl(preset).replaceAll('&','&amp;')}">批量生成 ${preset.name} 練習單</a></p>
            </details>
            <noscript><p class="note">開啟 JavaScript 即可遊玩或調整設定。</p></noscript>
          </section>
        </main>
        <footer class="site-footer"><a href="/about/">關於</a><a href="/worksheets/">批量生成</a><span>Crafted by <a href="https://github.com/jx06t">jx06t</a></span></footer>
      </div>
    </div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>`
}

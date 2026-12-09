import { boardCodeForPath } from '../src/lib/board-pages'
import { officialPresets } from '../src/lib/preset-config'
import { batchUrl, boardPath } from '../src/lib/share-settings'
import { newTabLink, siteFooter, siteHeader } from './content-layout'
import { boardPreview } from './board-preview'
import { localizedBoardPage, localizedPresetName } from '../src/lib/localized-game'
import { localizedPath, type Locale } from '../src/lib/locale'
import { localLabel, translate } from '../src/lib/messages'

export function boardHtml(path: string, locale: Locale) {
  const code = boardCodeForPath(path)
  if (!code) return
  const preset = officialPresets[code]
  const page = localizedBoardPage(preset.layout,locale)!
  const local = (href: string) => localizedPath(href,locale)
  const t = (key: Parameters<typeof translate>[1]) => translate(locale,key)
  const title = `${page.title} · Schulte Table`
  const startLink = `<a class="primary start ready-start" href="${local(boardPath(preset,'play'))}">${t('navGame')}</a>`

  return `<!doctype html>
<html lang="${locale}">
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
        ${siteHeader({ active:'home',locale,path })}
        <main>
          <section class="interior ready-page">
            <div class="section-heading"><h1>${localLabel(preset.layout,locale)}</h1><a class="text-button" href="${local('/')}">${t('back')}</a></div>
            <aside class="settings-preview">
              <div class="preview-heading">
                <p class="ready-preset"><strong>${localizedPresetName(preset,locale)}</strong></p>
                <span class="ready-preview-meta">${preset.count}${t('cells2')} · ${t('countUp')}</span>
              </div>
              <figure class="sample-image">${boardPreview(preset,locale)}</figure>
            </aside>
            ${startLink}
            <section class="ready-details">
              <h2>${t('playDetails')}</h2>
              <p class="note">${page.english} · ${page.heading}</p>
              <p>${page.detail}</p>
              <p><a href="${local(batchUrl(preset)).replaceAll('&','&amp;')}">${locale === 'en' ? 'Make a worksheet for '+localLabel(preset.layout,locale) : '批量生成 '+preset.name+' 練習單'}</a></p>
              <p>${newTabLink(local('/guide/variants'),t('compareBoards'),locale)}</p>
            </section>
            <noscript><p class="note">${locale === 'en' ? 'Enable JavaScript to play or change the settings.' : '開啟 JavaScript 即可遊玩或調整設定。'}</p></noscript>
          </section>
        </main>
        ${siteFooter(undefined,locale)}
      </div>
    </div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>`
}

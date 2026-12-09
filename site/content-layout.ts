import { mainNavigation } from '../src/lib/site-nav'
import { ratingsFor } from '../src/lib/ratings'
import { builtins, officialPresets } from '../src/lib/preset-config'
import { boardPreview } from './board-preview'
import type { ContentPage } from '../src/lib/site-routes'

export function siteHeader({ active, homeLabel }: {
  active?: typeof mainNavigation[number]['page']
  homeLabel?: string
} = {}) {
  const links = mainNavigation.map(({ page, href, label }) =>
    `<a href="${href}"${page === active ? ' aria-current="page"' : ''}>${page === 'home' && homeLabel ? homeLabel : label}</a>`
  ).join('')
  return `<header class="masthead">
        <a class="brand" href="/" aria-label="Schulte Table 首頁"><i aria-hidden="true"></i>Schulte Table</a>
        <nav aria-label="主選單">${links}</nav>
      </header>`
}

export function siteFooter(currentPage?: ContentPage) {
  return `<footer class="site-footer">
    <a href="/about"${currentPage === '/about' ? ' aria-current="page"' : ''}>關於</a>
    <a href="/worksheets"${currentPage === '/worksheets' ? ' aria-current="page"' : ''}>批量生成</a>
    <span>Crafted by <a href="https://github.com/jx06t">jx06t</a></span>
  </footer>`
}

function scoringTable() {
  const scale = ratingsFor(officialPresets.g)
  const tiers = scale.tiers.map((tier,index) => {
    const previous = scale.tiers[index-1]
    const range = previous ? `${previous.seconds} &lt; t ≤ ${tier.seconds}` : `t ≤ ${tier.seconds}`
    return `<tr><th scope="row">${tier.title}</th><td>${range}</td></tr>`
  }).join('')
  const slowest = scale.tiers.at(-1)!.seconds
  return `<table class="ranking-table">
    <caption>經典 5×5 預設的時間評級</caption>
    <thead><tr><th scope="col">評級</th><th scope="col">用時 t（秒）</th></tr></thead>
    <tbody>${tiers}<tr><th scope="row">${scale.fallback}</th><td>t &gt; ${slowest}</td></tr></tbody>
  </table>`
}

function worksheetFallback() {
  return `<fieldset class="batch-options" disabled>
    <label class="form-label">棋盤配置<select>
      ${builtins.map(preset => `<option>${preset.name} · ${preset.count} 格</option>`).join('')}
    </select></label>
    <div class="field-pair">
      <label>頁數<input type="number" min="1" max="20" step="1" value="5"></label>
      <label>每頁版式<select><option>A4 直式 · 一張</option><option>A4 橫式 · 兩張</option></select></label>
    </div>
  </fieldset>
  <div class="sample-image worksheet-sample">${boardPreview(officialPresets.g)}</div>
  <div class="actions"><button class="primary start" disabled>生成並下載 PDF</button></div>`
}

export function applyContentLayout(html: string, currentPage: ContentPage) {
  let content = html
  if (currentPage === '/guide/scoring') content = content.replace('<!-- scoring-table -->',scoringTable())
  if (currentPage === '/worksheets') content = content.replace('<!-- worksheet-preview -->',worksheetFallback())
  return content.replace('<!-- content-layout -->', `<div class="shell">
      ${siteHeader({ homeLabel:currentPage === '/worksheets' ? '回到首頁' : undefined })}
      <main class="interior content-page">`)
    .replace('<!-- /content-layout -->', `</main>
      ${siteFooter(currentPage)}
    </div>`)
}

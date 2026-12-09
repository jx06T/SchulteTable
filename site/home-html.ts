import { homeGuide, homePoster } from '../src/lib/home-content'
import { officialPresets, type Layout } from '../src/lib/preset-config'
import { homePresets, officialByPresetId } from '../src/lib/official-challenges'
import { motionSummary } from '../src/lib/preset-summary'
import { boardPath } from '../src/lib/share-settings'
import { boardPreview } from './board-preview'
import { siteFooter, siteHeader } from './content-layout'

const glyphs: Record<Layout,string> = {
  經典方格:'▦', 同心圓環:'◎', 蜂巢:'⬡', 不規則多邊形:'⬠', 隨機散佈:'◌'
}

export function homeHtml() {
  const rows = homePresets('easy').map(preset => {
    const entry = officialByPresetId.get(preset.id)!
    return `
      <div class="preset-row">
        <a class="preset" href="${boardPath(preset).replaceAll('&','&amp;')}">
          <span class="preset-badge">官方</span>
          <span class="glyph" aria-hidden="true">${glyphs[preset.layout]}</span>
          <span class="preset-name-with-note"><strong>${entry.title}</strong><small>${entry.feature ?? motionSummary(preset)}</small></span>
          <span class="quantity">${preset.count} 格</span>
        </a>
      </div>`
  }).join('')
  return `<div class="shell">
    ${siteHeader({active:'home'})}
    <main>
      ${homePoster}
      <div class="selection">
        <section class="preset-panel">
          <div class="section-heading"><h2>選擇棋盤</h2></div>
          <div class="home-options">${rows}</div>
        </section>
        <section class="preview-panel">
          <div class="preview-heading"><h2>棋盤預覽</h2><span>經典方格初階</span></div>
          <div class="sample-image home-sample">${boardPreview(officialPresets.g)}</div>
          <p class="summary">25 格　·　1 → 25　·　靜止</p>
          <a class="primary start" href="/boards/classic">確認棋盤</a>
        </section>
      </div>
      ${homeGuide}
    </main>
    ${siteFooter()}
  </div>`
}

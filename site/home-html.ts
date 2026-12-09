import { homeGuide, homePoster } from '../src/lib/home-content'
import { officialPresets, type Layout } from '../src/lib/preset-config'
import { homePresets, officialByPresetId } from '../src/lib/official-challenges'
import { motionSummary } from '../src/lib/preset-summary'
import { boardPath } from '../src/lib/share-settings'
import { boardPreview } from './board-preview'
import { siteFooter, siteHeader } from './content-layout'
import { localizedPath, type Locale } from '../src/lib/locale'
import { localLabel, translate } from '../src/lib/messages'
import { localizedChallengeTitle, localizedPresetName } from '../src/lib/localized-game'

const glyphs: Record<Layout,string> = {
  經典方格:'▦', 同心圓環:'◎', 蜂巢:'⬡', 不規則多邊形:'⬠', 隨機散佈:'◌'
}

export function homeHtml(locale: Locale) {
  const rows = homePresets('easy').map(preset => {
    const entry = officialByPresetId.get(preset.id)!
    return `
      <div class="preset-row">
        <a class="preset" href="${localizedPath(boardPath(preset),locale).replaceAll('&','&amp;')}">
          <span class="preset-badge">${translate(locale,'official')}</span>
          <span class="glyph" aria-hidden="true">${glyphs[preset.layout]}</span>
          <span class="preset-name-with-note"><strong>${localizedChallengeTitle(entry,locale)}</strong><small>${entry.feature ? localLabel(entry.feature,locale) : motionSummary(preset,undefined,locale)}</small></span>
          <span class="quantity">${preset.count}${translate(locale,'cells2')}</span>
        </a>
      </div>`
  }).join('')
  return `<div class="shell">
    ${siteHeader({active:'home',locale})}
    <main>
      ${homePoster(locale)}
      <div class="selection">
        <section class="preset-panel">
          <div class="section-heading"><h2>${translate(locale,'selectBoard')}</h2></div>
          <div class="home-options">${rows}</div>
        </section>
        <section class="preview-panel">
          <div class="preview-heading"><h2>${translate(locale,'boardPreview')}</h2><span>${localizedPresetName(officialPresets.g,locale)}</span></div>
          <div class="sample-image home-sample">${boardPreview(officialPresets.g,locale)}</div>
          <p class="summary">25${translate(locale,'cells2')}　·　1 → 25　·　${translate(locale,'static')}</p>
          <a class="primary start" href="${localizedPath('/boards/classic',locale)}">${translate(locale,'confirmBoard')}</a>
        </section>
      </div>
      ${homeGuide(locale)}
    </main>
    ${siteFooter(undefined,locale)}
  </div>`
}

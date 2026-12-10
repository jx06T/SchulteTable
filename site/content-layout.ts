import { languageSwitchContent, mainNavigation } from '../src/lib/site-nav'
import { ratingGridExponent, ratingsFor } from '../src/lib/ratings'
import { officialByPresetId } from '../src/lib/official-challenges'
import { builtins, officialPresets } from '../src/lib/preset-config'
import { boardPath } from '../src/lib/share-settings'
import { boardPreview } from './board-preview'
import type { ContentPage } from '../src/lib/site-routes'
import { alternateLocale, languageNames, localizedPath, type Locale } from '../src/lib/locale'
import { localLabel, translate, type MessageKey } from '../src/lib/messages'
import { localizedChallengeTitle, localizedPresetName } from '../src/lib/localized-game'

export function siteHeader({ active, homeLabel, locale = 'zh-Hant', path = '/' }: {
  active?: typeof mainNavigation[number]['page']
  homeLabel?: MessageKey
  locale?: Locale
  path?: string
} = {}) {
  const other = alternateLocale(locale)
  const links = mainNavigation.map(({ page, href, label }) =>
    `<a href="${localizedPath(href,locale)}"${page === active ? ' aria-current="page"' : ''}>${translate(locale,page === 'home' && homeLabel ? homeLabel : label)}</a>`
  ).join('')
  return `<header class="masthead">
        <a class="brand" href="${localizedPath('/',locale)}" aria-label="${translate(locale,'brandHome')}"><i aria-hidden="true"></i><span>Schulte Table</span></a>
        <nav aria-label="${translate(locale,'navLabel')}">${links}</nav>
        <a class="language-switch" href="${localizedPath(path,other)}" lang="${other}" hreflang="${other}" aria-label="${languageNames[other]}" title="${languageNames[other]}">${languageSwitchContent(other)}</a>
      </header>`
}

export function siteFooter(currentPage?: ContentPage, locale: Locale = 'zh-Hant') {
  return `<footer class="site-footer">
    <a href="${localizedPath('/about',locale)}"${currentPage === '/about' ? ' aria-current="page"' : ''}>${translate(locale,'about')}</a>
    <a href="${localizedPath('/worksheets',locale)}"${currentPage === '/worksheets' ? ' aria-current="page"' : ''}>${translate(locale,'worksheets')}</a>
    <span>Crafted by <a href="https://github.com/jx06t">jx06t</a></span>
  </footer>`
}

export function newTabLink(href: string, label: string, locale: Locale = 'zh-Hant') {
  return `<a class="text-button" href="${href.replaceAll('&','&amp;')}" target="_blank" rel="noopener">${label}<span class="ms-0.5 me-1 inline-flex align-middle"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="M5 19 19 5M9 5h10v10" stroke="currentColor" stroke-width="1.8"/></svg></span><span class="sr-only">${translate(locale,'newTab')}</span></a>`
}

function scoringTable(locale: Locale) {
  const scale = ratingsFor(officialPresets.g)
  const tiers = scale.tiers.map((tier,index) => {
    const previous = scale.tiers[index-1]
    const range = previous ? `${previous.seconds} &lt; t ≤ ${tier.seconds}` : `t ≤ ${tier.seconds}`
    return `<tr><th scope="row">${localLabel(tier.title,locale)}</th><td>${range}</td></tr>`
  }).join('')
  const slowest = scale.tiers.at(-1)!.seconds
  return `<table class="ranking-table">
    <caption>${locale === 'en' ? 'Default time ratings for the classic 5×5' : '經典 5×5 預設的時間評級'}</caption>
    <thead><tr><th scope="col">${locale === 'en' ? 'Rating' : '評級'}</th><th scope="col">${translate(locale,'timeInSeconds')}</th></tr></thead>
    <tbody>${tiers}<tr><th scope="row">${localLabel(scale.fallback,locale)}</th><td>t &gt; ${slowest}</td></tr></tbody>
  </table>`
}

function worksheetFallback(locale: Locale) {
  return `<fieldset class="batch-options" disabled>
    <label class="form-label">${translate(locale,'boardSetup')}<select>
      ${builtins.map(preset => `<option>${locale === 'en' ? localizedPresetName(preset,locale) : preset.name} · ${preset.count}${translate(locale,'cells2')}</option>`).join('')}
    </select></label>
    <div class="field-pair">
      <label>${translate(locale,'pages')}<input type="number" min="1" max="20" step="1" value="5"></label>
      <label>${translate(locale,'pageLayout')}<select><option>${translate(locale,'singlePerA4')}</option><option>${translate(locale,'doublePerA4')}</option></select></label>
    </div>
  </fieldset>
  <div class="sample-image worksheet-sample">${boardPreview(officialPresets.g,locale)}</div>
  <div class="actions"><button class="primary start" disabled>${translate(locale,'makeAndDownloadPdf')}</button></div>`
}

export function applyContentLayout(html: string, currentPage: ContentPage, locale: Locale = 'zh-Hant') {
  let content = html
  if (currentPage === '/guide/scoring') {
    content = content.replace('<!-- scoring-table -->',scoringTable(locale))
      .replace('<!-- scoring-exponent -->',String(ratingGridExponent))
  }
  if (currentPage === '/guide/variants') {
    content = content.replace(/<!-- challenge:([a-z-]+) -->/g, (_marker,id) => {
      const challenge = officialByPresetId.get(id)
      if (!challenge) throw new Error('Unknown challenge in the variants guide: '+id)
      return newTabLink(localizedPath(boardPath(challenge.preset),locale),localizedChallengeTitle(challenge,locale),locale)
    })
  }
  if (currentPage === '/worksheets') content = content.replace('<!-- worksheet-preview -->',worksheetFallback(locale))
  return content.replace('<!-- content-layout -->', `<div class="shell">
      ${siteHeader({ locale, path:currentPage, homeLabel:currentPage === '/worksheets' ? 'navHome' : undefined })}
      <main class="interior content-page">`)
    .replace('<!-- /content-layout -->', `</main>
      ${siteFooter(currentPage,locale)}
    </div>`)
}

import { mount } from 'svelte'
import Worksheets from './Worksheets.svelte'
import { alternateLocale, localeFromPath, localizedPath } from './lib/locale'

const languageSwitch = document.querySelector<HTMLAnchorElement>('.language-switch')
if (languageSwitch) {
  const locale = alternateLocale(localeFromPath(location.pathname))
  languageSwitch.href = localizedPath(location.pathname+location.search+location.hash,locale)
}

const target = document.getElementById('app')!
target.replaceChildren()
mount(Worksheets, { target })

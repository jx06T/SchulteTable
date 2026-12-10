import { languageNames, type Locale } from './locale'

export const mainNavigation = [
  { page: 'home', href: '/', label: 'navPlay' },
  { page: 'history', href: '/me', label: 'navRecords' }
] as const

export function languageSwitchContent(locale: Locale) {
  return `<span>${languageNames[locale]}</span><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>`
}

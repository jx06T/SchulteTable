export const locales = ['zh-Hant','en'] as const
export type Locale = typeof locales[number]

export function localeFromPath(path: string): Locale {
  return path === '/en' || /^\/en[/?#]/.test(path) ? 'en' : 'zh-Hant'
}

export function unlocalizedPath(path: string) {
  return localeFromPath(path) === 'en' ? path.slice(3).replace(/^(?!\/)/,'/') : path
}

export function localizedPath(path: string, locale: Locale) {
  const local = unlocalizedPath(path)
  if (locale === 'zh-Hant') return local
  return '/en'+local.replace(/^\/(?=[?#]|$)/,'')
}

export const alternateLocale = (locale: Locale): Locale => locale === 'en' ? 'zh-Hant' : 'en'
export const languageNames = { en:'English', 'zh-Hant':'繁體中文' } as const

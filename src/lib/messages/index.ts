import { en } from './en'
import { zhHant } from './zh-Hant'
import type { Locale } from '../locale'

export type MessageKey = keyof typeof zhHant
const keysByChinese = new Map(Object.entries(zhHant).map(([key,value]) => [value,key as MessageKey]))

export function translate(locale: Locale, key: MessageKey, ...values: (string | number)[]) {
  return (locale === 'en' ? en : zhHant)[key].replace(/\{(\d+)\}/g,
    (placeholder,index) => String(values[Number(index)] ?? placeholder))
}

export function localLabel(value: string, locale: Locale) {
  const key = keysByChinese.get(value)
  return locale === 'en' && key ? en[key] : value
}

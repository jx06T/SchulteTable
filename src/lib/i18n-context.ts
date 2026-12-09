import { createContext } from 'svelte'
import { translate } from './messages'
import { localizedPath, type Locale } from './locale'

export const [getLocale,setLocale] = createContext<() => Locale>()

export function useI18n() {
  const locale = getLocale()
  return {
    locale,
    t: (key: Parameters<typeof translate>[1], ...values: (string | number)[]) => translate(locale(),key,...values),
    localPath: (path: string) => localizedPath(path,locale())
  }
}

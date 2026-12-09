import { boardPages } from './board-pages'
import { localizedPath } from './locale'

export const productionOrigin = 'https://schulte.jx06t.com'
export const boardPaths = Object.values(boardPages).map(page => page.path)
export const playPaths = boardPaths.map(path => path+'/play')
export const contentPages = ['/about','/worksheets','/guide/scoring','/guide/variants'] as const
export type ContentPage = typeof contentPages[number]

export function isContentPage(path: string): path is ContentPage {
  return contentPages.some(page => page === path)
}

const directories = [...contentPages,'/me',...boardPaths,...playPaths]
export const canonicalRedirects = new Map<string,string>([
  ['/index','/'], ['/index.html','/'], ['/history','/me'], ['/history/','/me'],
  ...directories.flatMap((path): [string,string][] => [path,localizedPath(path,'en')].flatMap((target): [string,string][] => [
    [target+'/',target], [target+'/index',target], [target+'/index.html',target]
  ])),
  ['/en/','/en'], ['/en/index','/en'], ['/en/index.html','/en']
])

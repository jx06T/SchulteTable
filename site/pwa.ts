import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import type { HtmlTagDescriptor, Plugin } from 'vite'
import { canonicalRedirects } from '../src/lib/site-routes'

export function pwa(pages: string[], build: boolean): Plugin {
  const publicDir = new URL('../public/',import.meta.url)
  return {
    name:'schulte-pwa',
    transformIndexHtml(html) {
      const manifest = /<html lang="en"/.test(html) ? '/manifest-en.webmanifest' : '/manifest.webmanifest'
      const tags: HtmlTagDescriptor[] = [
        {tag:'link',attrs:{rel:'manifest',href:manifest}},
        {tag:'link',attrs:{rel:'apple-touch-icon',href:'/pwa/apple-touch-icon.png'}},
        {tag:'meta',attrs:{name:'apple-mobile-web-app-capable',content:'yes'}},
        {tag:'meta',attrs:{name:'apple-mobile-web-app-status-bar-style',content:'default'}},
        {tag:'meta',attrs:{name:'apple-mobile-web-app-title',content:'Schulte Table'}},
        {tag:'meta',attrs:{name:'application-name',content:'Schulte Table'}},
        {tag:'meta',attrs:{name:'mobile-web-app-capable',content:'yes'}}
      ]
      if (build) tags.push({
        tag:'script',injectTo:'body',children:`if ('serviceWorker' in navigator) {
          window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(error => console.warn('Service worker registration failed', error));
          });
        }`
      })
      return tags.map(tag=>({injectTo:'head',...tag}))
    },
    generateBundle: {
      order:'post',
      handler(_options,bundle) {
        const source = readFileSync(new URL('./service-worker.js',import.meta.url),'utf8')
        const aliases = Object.fromEntries(canonicalRedirects)
        const hash = createHash('sha256').update(source).update(JSON.stringify({pages,aliases}))
        const assets = Object.keys(bundle).filter(file=>file.startsWith('assets/')).sort()
        for (const file of Object.keys(bundle).sort()) {
          const entry = bundle[file]
          if (entry.type === 'chunk') hash.update(file).update(entry.code)
          else if (file.endsWith('.html') || file.startsWith('assets/')) hash.update(file).update(entry.source)
        }
        const publicFiles = [
          'manifest.webmanifest','manifest-en.webmanifest','icon.svg',
          ...readdirSync(new URL('pwa/',publicDir)).map(file=>'pwa/'+file),
          ...readdirSync(new URL('board-previews/',publicDir)).map(file=>'board-previews/'+file)
        ].sort()
        for (const file of publicFiles) hash.update(file).update(readFileSync(new URL(file,publicDir)))
        const settings = {
          cacheName:'schulte-pwa-'+hash.digest('hex').slice(0,16),
          pages, aliases,
          assets:[...assets,...publicFiles].map(file=>'/'+file)
        }
        this.emitFile({type:'asset',fileName:'sw.js',source:`const CONFIG = ${JSON.stringify(settings)};\n${source}`})
      }
    }
  }
}

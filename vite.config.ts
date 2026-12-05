import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { relative } from 'node:path'

const root = fileURLToPath(new URL('.',import.meta.url))

function socialMetadata(siteUrl: string | undefined): Plugin {
  const site = siteUrl ? new URL(siteUrl) : undefined
  if (site && !['https:', 'http:'].includes(site.protocol)) {
    throw new Error('VITE_SITE_URL must use HTTP or HTTPS')
  }
  const imageAlt = 'Schulte Table 舒爾特方格與一張 5×5 數字棋盤'
  return {
    name: 'schulte-social-metadata',
    transformIndexHtml(_html, context) {
      const devUrl = context.server?.resolvedUrls?.local[0]
      const origin = site?.origin ?? (devUrl ? new URL(devUrl).origin : undefined)
      const image = origin ? new URL('/social-card.png',origin).href : '/social-card.png'
      const pathname = '/' + relative(root,context.filename).replaceAll('\\','/').replace(/index\.html$/,'')
      const url = origin ? new URL(pathname,origin).href : undefined
      const tags: HtmlTagDescriptor[] = [
        { tag:'meta', attrs:{property:'og:site_name',content:'Schulte Table'} },
        { tag:'meta', attrs:{property:'og:locale',content:'zh_TW'} },
        { tag:'meta', attrs:{property:'og:image',content:image} },
        { tag:'meta', attrs:{property:'og:image:type',content:'image/png'} },
        { tag:'meta', attrs:{property:'og:image:width',content:'1200'} },
        { tag:'meta', attrs:{property:'og:image:height',content:'630'} },
        { tag:'meta', attrs:{property:'og:image:alt',content:imageAlt} },
        { tag:'meta', attrs:{name:'twitter:card',content:'summary_large_image'} },
        { tag:'meta', attrs:{name:'twitter:image',content:image} },
        { tag:'meta', attrs:{name:'twitter:image:alt',content:imageAlt} }
      ]
      if (url) tags.push({ tag:'meta', attrs:{property:'og:url',content:url} })
      if (site && url) tags.push({ tag:'link', attrs:{rel:'canonical',href:url} })
      return tags.map(tag => ({ ...tag, injectTo: 'head' }))
    }
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [svelte(), tailwind(), socialMetadata(loadEnv(mode,root).VITE_SITE_URL)],
  build: {
    rollupOptions: {
      input: {
        game: fileURLToPath(new URL('./index.html',import.meta.url)),
        about: fileURLToPath(new URL('./about/index.html',import.meta.url)),
        worksheets: fileURLToPath(new URL('./worksheets/index.html',import.meta.url))
      }
    }
  }
}))

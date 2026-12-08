import { defineConfig, loadEnv, type Connect, type HtmlTagDescriptor, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { relative } from 'node:path'
import { boardPages } from './src/lib/board-pages'
import { boardHtml } from './site/board-html'
import { applyContentLayout } from './site/content-layout'
import { storedShareId } from './src/lib/result-sharing'

const root = fileURLToPath(new URL('.',import.meta.url))
const productionOrigin = 'https://schulte.jx06t.com'
const workerOrigin = 'http://127.0.0.1:8787'
const apiProxy = { '/api':workerOrigin }
const pages = {
  game:'index.html', about:'about/index.html', worksheets:'worksheets/index.html',
  ...Object.fromEntries(Object.entries(boardPages).map(([code, page]) => [`board-${code}`, page.path.slice(1)+'/index.html']))
}
const pagePath = (file: string) => ('/' + file.replaceAll('\\','/')).replace(/\/index\.html$/,'') || '/'
const playPaths = Object.values(boardPages).map(page => page.path+'/play')
const privateEntry = 'me/index.html'
const publicFiles = new Map(Object.values(pages).map(file => [pagePath(file), file]))
const redirects = new Map([
  ...[...publicFiles.keys(), '/me', ...playPaths].filter(path => path !== '/').map(path => [path+'/', path] as const),
  ['/history','/me'], ['/history/','/me']
])

function localPageRoutes(preview: boolean): Connect.NextHandleFunction {
  return (request, response, next) => {
    const url = request.url ?? '/'
    if (url.startsWith('/api/')) {
      if (request.headers.origin === 'http://'+request.headers.host) request.headers.origin = workerOrigin
      return next()
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return next()
    const path = url.split('?')[0]
    const search = url.slice(path.length)
    const target = redirects.get(path)
    if (target) {
      response.writeHead(301,{ Location:target+search })
      response.end()
      return
    }
    const file = publicFiles.get(path)
      ?? (path === '/me' || (/^\/share\//.test(path) && (storedShareId.test(path.slice(7)) || /^\/share\/[A-Za-z0-9-]{1,32}$/.test(path)))
        ? privateEntry : playPaths.includes(path) ? (preview ? path.slice(1)+'/index.html' : privateEntry) : undefined)
    if (file) request.url = '/'+file+search
    next()
  }
}

function pageEntries(): Plugin {
  return {
    name: 'schulte-page-html',
    configureServer(server) { server.middlewares.use(localPageRoutes(false)) },
    configurePreviewServer(server) { server.middlewares.use(localPageRoutes(true)) },
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const path = pagePath(relative(root,context.filename))
        if (path === '/about' || path === '/worksheets') return applyContentLayout(html,path)
        return boardHtml(path) ?? html
      }
    },
    generateBundle: {
      order:'post',
      handler(_options, bundle) {
        const shell = bundle[privateEntry]
        if (!shell || shell.type !== 'asset') throw new Error('Missing private app entry')
        for (const path of playPaths) {
          const source = String(shell.source).replace('<title>我的成績','<title>遊玩')
          this.emitFile({ type:'asset', fileName:path.slice(1)+'/index.html', source })
        }
        const rules = [...redirects].map(([from,to]) => `${from} ${to} 301`).join('\n')
        this.emitFile({ type:'asset', fileName:'_redirects', source:rules+'\n' })
      }
    }
  }
}

function siteMetadata(siteUrl: string | undefined): Plugin {
  const site = siteUrl ? new URL(siteUrl) : undefined
  if (site && !['https:', 'http:'].includes(site.protocol)) {
    throw new Error('VITE_SITE_URL must use HTTP or HTTPS')
  }
  const imageAlt = 'Schulte Table 舒爾特方格與一張 5×5 數字棋盤'
  return {
    name: 'schulte-site-metadata',
    transformIndexHtml(_html, context) {
      const pathname = pagePath(relative(root,context.filename))
      if (!publicFiles.has(pathname)) return
      const devUrl = context.server?.resolvedUrls?.local[0]
      const origin = site?.origin ?? (devUrl ? new URL(devUrl).origin : undefined)
      const image = origin ? new URL('/social-card.png',origin).href : '/social-card.png'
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
    },
    generateBundle() {
      if (!site) return
      const origin = site.origin
      const urls = Object.values(pages).map(file => `  <url><loc>${new URL(pagePath(file),origin).href}</loc></url>`)
      this.emitFile({ type:'asset', fileName:'sitemap.xml', source:[
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls,
        '</urlset>',
        ''
      ].join('\n') })
      this.emitFile({ type:'asset', fileName:'robots.txt', source:`User-agent: *\nAllow: /\nSitemap: ${new URL('/sitemap.xml',origin).href}\n` })
    }
  }
}

export default defineConfig(({ command, mode }) => ({
  appType:'mpa',
  server:{ proxy:apiProxy },
  preview:{ proxy:apiProxy },
  plugins: [svelte(), tailwind(), pageEntries(), siteMetadata(loadEnv(mode,root).VITE_SITE_URL || (command === 'build' ? productionOrigin : undefined))],
  build: {
    rollupOptions: {
      input: Object.fromEntries(Object.entries({ ...pages, me:privateEntry, notFound:'404.html' }).map(([name, file]) => [name, fileURLToPath(new URL(file,import.meta.url))]))
    }
  }
}))

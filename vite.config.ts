import { defineConfig, loadEnv, normalizePath, type Connect, type HtmlTagDescriptor, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { relative, resolve } from 'node:path'
import { boardPages } from './src/lib/board-pages'
import { boardHtml } from './site/board-html'
import { applyContentLayout } from './site/content-layout'
import { storedShareId } from './src/lib/result-sharing'
import { canonicalRedirects, contentPages, isContentPage, playPaths, productionOrigin } from './src/lib/site-routes'
import { homeHtml } from './site/home-html'
import { alternateLocale, localeFromPath, localizedPath, unlocalizedPath } from './src/lib/locale'
import { pwa } from './site/pwa'

const workspaceRoot = fileURLToPath(new URL('.',import.meta.url))
const pagesRoot = resolve(workspaceRoot,'src/pages')
const workerOrigin = 'http://127.0.0.1:8787'
const apiProxy = { '/api':workerOrigin }
const primaryPages = {
  game:'index.html',
  ...Object.fromEntries(contentPages.map(path => [path.slice(1).replaceAll('/','-'),path.slice(1)+'/index.html'])),
  ...Object.fromEntries(Object.entries(boardPages).map(([code, page]) => [`board-${code}`, page.path.slice(1)+'/index.html']))
}
const pages = {...primaryPages,...Object.fromEntries(Object.entries(primaryPages).map(([key,file]) => ['en-'+key,'en/'+file]))}
const pagePath = (file: string) => ('/' + file.replaceAll('\\','/')).replace(/\/index\.html$/,'') || '/'
const privateEntry = 'me/index.html'
const englishPrivateEntry = 'en/'+privateEntry
const publicFiles = new Map(Object.values(pages).map(file => [pagePath(file), file]))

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
    const target = canonicalRedirects.get(path)
    if (target) {
      response.writeHead(301,{ Location:target+search })
      response.end()
      return
    }
    const base = unlocalizedPath(path)
    const privateFile = localeFromPath(path) === 'en' ? englishPrivateEntry : privateEntry
    const file = publicFiles.get(path)
      ?? (base === '/me' || (/^\/share\//.test(base) && (storedShareId.test(base.slice(7)) || /^\/share\/[A-Za-z0-9-]{1,32}$/.test(base)))
        ? privateFile : playPaths.includes(base) ? (preview ? path.slice(1)+'/index.html' : privateFile) : undefined)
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
        const path = pagePath(relative(pagesRoot,context.filename))
        const base = unlocalizedPath(path)
        const locale = localeFromPath(path)
        if (base === '/') return html.replace('<!-- home-shell -->',homeHtml(locale))
        if (isContentPage(base)) return applyContentLayout(html,base,locale)
        return boardHtml(base,locale) ?? html
      }
    },
    generateBundle: {
      order:'post',
      handler(_options, bundle) {
        for (const [locale,entry,title,playTitle] of [
          ['zh-Hant',privateEntry,'我的成績','遊玩'],['en',englishPrivateEntry,'My Scores','Play']
        ] as const) {
          const shell = bundle[entry]
          if (!shell || shell.type !== 'asset') throw new Error('Missing private app entry: '+entry)
          for (const path of playPaths) {
            const source = String(shell.source).replace('<title>'+title,'<title>'+playTitle)
            this.emitFile({ type:'asset', fileName:localizedPath(path,locale).slice(1)+'/index.html', source })
          }
        }
        const rules = [...canonicalRedirects].map(([from,to]) => `${from} ${to} 301`).join('\n')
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
  return {
    name: 'schulte-site-metadata',
    transformIndexHtml(_html, context) {
      const pathname = pagePath(relative(pagesRoot,context.filename))
      if (!publicFiles.has(pathname)) return
      const locale = localeFromPath(pathname)
      const alternate = alternateLocale(locale)
      const imageAlt = locale === 'en' ? 'Schulte Table and a 5×5 number grid' : 'Schulte Table 舒爾特方格與一張 5×5 數字棋盤'
      const devUrl = context.server?.resolvedUrls?.local[0]
      const origin = site?.origin ?? (devUrl ? new URL(devUrl).origin : undefined)
      const image = origin ? new URL('/social-card.png',origin).href : '/social-card.png'
      const url = origin ? new URL(pathname,origin).href : undefined
      const tags: HtmlTagDescriptor[] = [
        { tag:'meta', attrs:{property:'og:site_name',content:'Schulte Table'} },
        { tag:'meta', attrs:{property:'og:locale',content:locale === 'en' ? 'en_US' : 'zh_TW'} },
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
      if (site && url) {
        tags.push({ tag:'link', attrs:{rel:'canonical',href:url} })
        tags.push({ tag:'link', attrs:{rel:'alternate',hreflang:locale,href:url} })
        tags.push({ tag:'link', attrs:{rel:'alternate',hreflang:alternate,href:new URL(localizedPath(pathname,alternate),site).href} })
      }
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
  root:pagesRoot,
  envDir:workspaceRoot,
  publicDir:resolve(workspaceRoot,'public'),
  appType:'mpa',
  resolve:{ alias:{ '/src':normalizePath(resolve(workspaceRoot,'src')) } },
  server:{ proxy:apiProxy },
  preview:{ proxy:apiProxy },
  plugins: [svelte(), tailwind(), pageEntries(), siteMetadata(loadEnv(mode,workspaceRoot).VITE_SITE_URL || (command === 'build' ? productionOrigin : undefined)),
    pwa([...publicFiles.keys(),'/me','/en/me',...playPaths.flatMap(path=>[path,localizedPath(path,'en')])],command === 'build')],
  build: {
    outDir:resolve(workspaceRoot,'dist'),
    emptyOutDir:true,
    rollupOptions: {
      input: Object.fromEntries(Object.entries({ ...pages, me:privateEntry, englishMe:englishPrivateEntry, notFound:'404.html', englishNotFound:'en/404.html' }).map(([name, file]) => [name,resolve(pagesRoot,file)]))
    }
  }
}))

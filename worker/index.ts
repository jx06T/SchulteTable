import { parseSharePayload, readSharedResult, sharedResultText, sharedResultTitle, sharedResultUrl, storedShareId } from '../src/lib/result-sharing'
import { boardPath } from '../src/lib/share-settings'
import { readResult, sharedResultsApi } from './shared-results'
import { clearExpiredRounds, rankedRecordsApi } from './ranked-records'
import { privateJson, randomId } from './http'
import { canonicalRedirects, productionOrigin } from '../src/lib/site-routes'
import { localeFromPath, localizedPath, unlocalizedPath } from '../src/lib/locale'
import { translate } from '../src/lib/messages'

const productionHost = new URL(productionOrigin).hostname

function logFailure(request: Request, operation: string, status: number, error?: unknown) {
  const requestId = request.headers.get('CF-Ray') ?? randomId()
  const message = error instanceof Error ? error.message : ''
  const code = /no such table/i.test(message) ? 'migration_required' : /D1_/i.test(message) ? 'd1_error' : undefined
  console.warn(JSON.stringify({operation,status,requestId,code,error:error instanceof Error ? error.name : undefined}))
  return requestId
}

function unavailableShare(request: Request, error?: unknown) {
  logFailure(request,'share-page',503,error)
  return new Response(request.method === 'HEAD' ? null : translate(localeFromPath(new URL(request.url).pathname),'scoreUnavailable'),{
    status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
  })
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    if (url.hostname === productionHost && url.protocol === 'http:') {
      const destination = new URL(productionOrigin)
      destination.pathname = canonicalRedirects.get(url.pathname) ?? url.pathname
      destination.search = url.search
      return Response.redirect(destination,308)
    }
    if (url.pathname.startsWith('/api/')) {
      const shares = /^\/api\/shared-results(?:\/|$)/.test(url.pathname)
      const operation = shares ? 'shared-results' : 'ranked-records'
      try {
        const response = await (shares ? sharedResultsApi(request,url,env) : rankedRecordsApi(request,url,env))
        if (response.status === 429 || response.status >= 500) logFailure(request,operation,response.status)
        return response
      }
      catch (error) {
        const requestId = logFailure(request,operation,503,error)
        return privateJson({error:'temporarily_unavailable',requestId},503)
      }
    }
    const locale = localeFromPath(url.pathname)
    const path = unlocalizedPath(url.pathname)
    if (!path.startsWith('/share/')) {
      const alias = canonicalRedirects.get(url.pathname)
      if (alias && (request.method === 'GET' || request.method === 'HEAD')) {
        const destination = new URL(alias,url)
        destination.search = url.search
        return Response.redirect(destination,301)
      }
      const response = await env.ASSETS.fetch(request)
      if (url.hostname === productionHost || !response.headers.get('Content-Type')?.includes('text/html')) return response
      const preview = new Response(response.body,response)
      preview.headers.set('X-Robots-Tag','noindex, follow')
      return preview
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null,{ status:405, headers:{ Allow:'GET, HEAD' } })
    }

    const id = path.slice('/share/'.length)
    let payload: string | null = null
    if (storedShareId.test(id)) {
      try { payload = await readResult(env.DB,id) }
      catch (error) { return unavailableShare(request,error) }
    }
    const stored = payload ? parseSharePayload(payload) : null
    if (payload && !stored) return unavailableShare(request)
    const shareAddress = new URL(url)
    shareAddress.pathname = path
    const share = stored ? {result:stored} : readSharedResult(shareAddress)
    if (!share) return env.ASSETS.fetch(request)
    if ('settings' in share) {
      const target = new URL(localizedPath(share.preset ? boardPath(share.preset) : '/#ready?',locale),url)
      if (share.preset && share.recovered) target.search = share.settings.toString()
      return Response.redirect(target,302)
    }
    const { result } = share

    const page = await env.ASSETS.fetch(new Request(new URL(localizedPath('/',locale),url),{ method:request.method }))
    if (!page.ok) return page
    const headers = new Headers(page.headers)
    headers.set('Cache-Control','no-store')
    headers.set('X-Robots-Tag','noindex, follow')
    headers.delete('ETag')
    headers.delete('Last-Modified')
    if (request.method === 'HEAD') return new Response(null,{ headers })

    const title = sharedResultTitle(result,locale)
    const description = sharedResultText({...result,nickname:result.nickname || translate(locale,'anonymous')},locale)
    const shareUrl = stored ? new URL(url.pathname,url).href : sharedResultUrl(result,url.origin,locale)
    const image = new URL('/social-card.png',url).href
    return new HTMLRewriter()
      .on('title',{ element:element => { element.setInnerContent(title) } })
      .on('meta[property="og:title"]',{ element:element => { element.setAttribute('content',title) } })
      .on('meta[name="description"], meta[property="og:description"]',{ element:element => { element.setAttribute('content',description) } })
      .on('meta[property="og:url"]',{ element:element => { element.setAttribute('content',shareUrl) } })
      .on('meta[property="og:image"], meta[name="twitter:image"]',{ element:element => { element.setAttribute('content',image) } })
      .on('link[rel="canonical"]',{ element:element => { element.setAttribute('href',shareUrl) } })
      .on('link[rel="alternate"][hreflang]',{ element:element => { element.remove() } })
      .on('#app',{ element:element => { element.setInnerContent(description) } })
      .on('head',{ element:element => {
        if (stored && payload) element.append(`<script id="shared-result" data-id="${id}" type="application/json">${payload.replaceAll('<','\\u003c')}</script>`,{html:true})
      } })
      .transform(new Response(page.body,{ headers }))
  },
  async scheduled(_event,env) {
    await clearExpiredRounds(env.DB)
  }
} satisfies ExportedHandler<Env>

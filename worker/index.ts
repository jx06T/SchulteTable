import { readSharedResult, sharedResultText, sharedResultTitle, sharedResultUrl } from '../src/lib/result-sharing'
import { boardPath } from '../src/lib/share-settings'

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/share/')) return env.ASSETS.fetch(request)
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null,{ status:405, headers:{ Allow:'GET, HEAD' } })
    }

    const share = readSharedResult(url)
    if (!share) return env.ASSETS.fetch(request)
    if ('settings' in share) {
      const target = new URL(share.preset ? boardPath(share.preset) : '/#ready?',url)
      if (share.preset && share.recovered) target.search = share.settings.toString()
      return Response.redirect(target,302)
    }
    const { result } = share

    const page = await env.ASSETS.fetch(new Request(new URL('/',url),{ method:request.method }))
    if (!page.ok) return page
    const headers = new Headers(page.headers)
    headers.set('Cache-Control','no-store')
    headers.set('X-Robots-Tag','noindex, follow')
    headers.delete('ETag')
    headers.delete('Last-Modified')
    if (request.method === 'HEAD') return new Response(null,{ headers })

    const title = sharedResultTitle(result)
    const description = sharedResultText(result)
    const shareUrl = sharedResultUrl(result,url.origin)
    const image = new URL('/social-card.png',url).href
    const ready = JSON.stringify(boardPath(result.game)).replaceAll('<','\\u003c')
    return new HTMLRewriter()
      .on('title',{ element:element => { element.setInnerContent(title) } })
      .on('meta[property="og:title"]',{ element:element => { element.setAttribute('content',title) } })
      .on('meta[name="description"], meta[property="og:description"]',{ element:element => { element.setAttribute('content',description) } })
      .on('meta[property="og:url"]',{ element:element => { element.setAttribute('content',shareUrl) } })
      .on('meta[property="og:image"], meta[name="twitter:image"]',{ element:element => { element.setAttribute('content',image) } })
      .on('link[rel="canonical"]',{ element:element => { element.setAttribute('href',shareUrl) } })
      // Keep the response's OG metadata, then enter the existing readiness screen before the app mounts.
      .on('head',{ element:element => { element.append(`<script>history.replaceState(history.state,'',${ready})</script>`,{ html:true }) } })
      .transform(new Response(page.body,{ headers }))
  }
} satisfies ExportedHandler<Env>

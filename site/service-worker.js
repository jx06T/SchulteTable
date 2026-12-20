const pages = new Set(CONFIG.pages)
const assets = new Set(CONFIG.assets)

self.addEventListener('install', event => {
  // Install a complete build before activation. Open games keep their current worker.
  event.waitUntil(caches.open(CONFIG.cacheName).then(cache =>
    cache.addAll([...pages,...assets].map(path=>new Request(path,{cache:'reload'})))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name=>name.startsWith('schulte-pwa-') && name !== CONFIG.cacheName).map(name=>caches.delete(name)))
    await self.clients.claim()
  })())
})

async function navigate(request, page, url) {
  try {
    return await fetch(request)
  } catch {
    const cache = await caches.open(CONFIG.cacheName)
    const fallback = await cache.match(page)
    if (fallback) {
      if (page !== url.pathname) return Response.redirect(new URL(page+url.search,url),301)
      return fallback
    }
    return new Response(url.pathname.startsWith('/en') ? 'This page is unavailable offline.' : '這個頁面目前無法離線開啟。',{
      status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
    })
  }
}

async function staticAsset(request, path) {
  const cache = await caches.open(CONFIG.cacheName)
  return await cache.match(path) ?? fetch(request)
}

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  // Requests for rankings, public shares and other API data remain network-only.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    const page = CONFIG.aliases[url.pathname] ?? url.pathname
    if (pages.has(page)) event.respondWith(navigate(request,page,url))
  } else if (assets.has(url.pathname)) {
    event.respondWith(staticAsset(request,url.pathname))
  }
})

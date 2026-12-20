const assert = require('node:assert/strict')
const { existsSync, readFileSync } = require('node:fs')

const read = path => readFileSync('dist/'+path,'utf8')
const site = 'https://schulte.jx06t.com'
const chinesePages = ['/','/about','/worksheets','/guide/scoring','/guide/variants','/boards/classic','/boards/rings','/boards/honeycomb','/boards/polygon','/boards/scatter']
const englishPath = path => path === '/' ? '/en' : '/en'+path
const pages = [...chinesePages,...chinesePages.map(englishPath)]
const documentFor = path => read(path === '/' ? 'index.html' : path.slice(1)+'/index.html')
assert.equal(existsSync('dist/src/pages'),false,'template directories should not appear in deployment output')
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([,url]) => url)
assert.deepEqual(urls.sort(),pages.map(path => site+path).sort())
assert.match(read('robots.txt'),/^User-agent: \*\nAllow: \/\nSitemap: https:\/\/schulte\.jx06t\.com\/sitemap\.xml\n$/)

const titles = new Set(), descriptions = new Set()
const links = html => [...html.matchAll(/\bhref="([^"]+)"/g)].map(([,url]) => url)
for (const path of pages) {
  const html = documentFor(path)
  const english = path === '/en' || path.startsWith('/en/')
  const alternate = english ? path.slice(3) || '/' : englishPath(path)
  assert.match(html,english ? /<html lang="en">/ : /<html lang="zh-Hant">/)
  assert.ok(html.includes(`hreflang="${english ? 'zh-Hant' : 'en'}" href="${site+alternate}"`),path)
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length,1,path)
  assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1],site+path,path)
  assert.ok(!html.includes('content="noindex'),path)
  assert.ok(html.includes(`rel="manifest" href="/manifest${english ? '-en' : ''}.webmanifest"`),path)
  assert.ok(html.includes('rel="apple-touch-icon" href="/pwa/apple-touch-icon.png"'),path)
  assert.match(html,/<meta property="og:image" content="https:\/\/schulte\.jx06t\.com\/social-card.png">/)
  titles.add(html.match(/<title>([^<]+)<\/title>/)[1])
  descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)[1])
  for (const href of links(html).filter(url => url.startsWith('/') && !/\.(js|css|svg|png|webmanifest)$/.test(url))) {
    const destination = new URL(href.replaceAll('&amp;','&'),site)
    const target = destination.pathname
    assert.ok(pages.includes(target) || target === '/me' || target === '/en/me'
      || pages.some(page => /^(\/en)?\/boards\//.test(page) && page+'/play' === target),href)
    if (destination.hash && target === '/about') assert.ok(documentFor(target).includes(`id="${destination.hash.slice(1)}"`),href)
  }
}
for (const [file,start] of [['manifest.webmanifest','/'],['manifest-en.webmanifest','/en']]) {
  const manifest = JSON.parse(read(file))
  assert.equal(manifest.id,'/')
  assert.equal(manifest.scope,'/')
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.start_url,start)
  for (const size of [192,512]) {
    const icon = manifest.icons.find(icon=>icon.sizes===`${size}x${size}`)
    assert.ok(existsSync('dist'+icon.src),icon.src)
  }
}
assert.ok(existsSync('dist/sw.js'))
assert.equal(titles.size,pages.length)
assert.equal(descriptions.size,pages.length)
const home = documentFor('/')
for (const path of chinesePages.slice(1)) assert.ok(links(home).includes(path),path)
for (const path of chinesePages.slice(1)) assert.ok(links(documentFor('/en')).includes(englishPath(path)),path)
assert.match(home,/怎麼玩舒爾特方格/)
const boardHeadings = {
  '/boards/classic': '經典方格',
  '/boards/rings': '同心圓環',
  '/boards/honeycomb': '蜂巢',
  '/boards/polygon': '不規則多邊形',
  '/boards/scatter': '隨機散佈'
}
for (const [path,heading] of Object.entries(boardHeadings)) {
  const html = documentFor(path)
  assert.equal(html.match(/<h1>([^<]+)<\/h1>/)?.[1],heading,path)
  assert.equal(links(html).filter(link => link === path+'/play').length,1,path)
  assert.doesNotMatch(html,/class="page-end-cta"/)
}
for (const [path,target] of [['/about','/'],['/guide/scoring','/boards/classic'],['/guide/variants','/']]) {
  const html = documentFor(path)
  const bottom = html.match(/<div class="page-end-cta">([\s\S]+?)<\/div>/)?.[1]
  assert.match(bottom,/<a class="primary start"/,path)
  assert.deepEqual(links(bottom),[target],path)
}
assert.match(documentFor('/boards/polygon'),/<p class="ready-preset"><strong>多邊形初階<\/strong><\/p>/)
const about = documentFor('/about')
assert.doesNotMatch(about,/<table/)
assert.ok(links(about).includes('/guide/scoring') && links(about).includes('/guide/variants'))
assert.doesNotMatch(documentFor('/worksheets'),/class="page-end-cta"/)
const scores = documentFor('/guide/scoring').match(/<tbody>([\s\S]+?)<\/tbody>/)[1]
assert.deepEqual([...scores.matchAll(/<td>([^<]+)<\/td>/g)].map(([,text]) => text),
  ['t ≤ 10','10 &lt; t ≤ 15','15 &lt; t ≤ 20','20 &lt; t ≤ 25','25 &lt; t ≤ 40','40 &lt; t ≤ 60','t &gt; 60'])
const guideImages = [...documentFor('/guide/variants').matchAll(/<img[^>]+src="(\/board-previews\/[^"]+\.svg)"[^>]+alt="([^"]+)"/g)]
assert.equal(new Set(guideImages.map(([,src]) => src)).size,5,'each layout should have an indexable board image')
for (const [,src] of guideImages) assert.match(read(src.slice(1)),/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/,src)
assert.match(documentFor('/worksheets'),/數字棋盤預覽/)
assert.match(read('_redirects'),/^\/about\/index\.html \/about 301$/m)
assert.match(read('_redirects'),/^\/guide\/scoring\/ \/guide\/scoring 301$/m)
assert.match(read('_redirects'),/^\/history\/ \/me 301$/m)
for (const path of [...pages.filter(path => /^(\/en)?\/boards\//.test(path)).map(path => path+'/play'),'/me','/en/me']) {
  const html = documentFor(path)
  assert.match(html,/<meta name="robots" content="noindex">/)
  assert.ok(!html.includes('rel="canonical"'),path)
}
assert.match(read('404.html'),/<meta name="robots" content="noindex">/)
console.log('SEO build: canonicals, sitemap, real internal links, metadata, scoring boundaries, aliases and noindex passed.')

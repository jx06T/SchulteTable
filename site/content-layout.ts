import { mainNavigation } from '../src/lib/site-nav'

export function siteHeader({ active, homeLabel }: {
  active?: typeof mainNavigation[number]['page']
  homeLabel?: string
} = {}) {
  const links = mainNavigation.map(({ page, href, label }) =>
    `<a href="${href}"${page === active ? ' aria-current="page"' : ''}>${page === 'home' && homeLabel ? homeLabel : label}</a>`
  ).join('')
  return `<header class="masthead">
        <a class="brand" href="/#home" aria-label="Schulte Table 首頁"><i aria-hidden="true"></i>Schulte Table</a>
        <nav aria-label="主選單">${links}</nav>
      </header>`
}

export function applyContentLayout(html: string, currentPage: '/about/' | '/worksheets/') {
  return html.replace('<!-- content-layout -->', `<div class="shell">
      ${siteHeader({ homeLabel:currentPage === '/worksheets/' ? '回到首頁' : undefined })}
      <main class="interior content-page">`)
    .replace('<!-- /content-layout -->', `</main>
      <footer class="site-footer">
        <a href="/about/"${currentPage === '/about/' ? ' aria-current="page"' : ''}>關於</a>
        <a href="/worksheets/"${currentPage === '/worksheets/' ? ' aria-current="page"' : ''}>批量生成</a>
        <span>Crafted by <a href="https://github.com/jx06t">jx06t</a></span>
      </footer>
    </div>`)
}

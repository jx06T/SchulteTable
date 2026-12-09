import { boardPages } from './board-pages'
import { localizedPath, type Locale } from './locale'
import { localizedBoardPage } from './localized-game'
import { layoutCodes } from './preset-config'

export const homeTitle = '舒爾特方格線上版｜免費數字挑戰 · Schulte Table'
export const homeTitleFor = (locale: Locale) => locale === 'en' ? 'Play the Schulte Table Online · Schulte Table' : homeTitle
export const homePoster = (locale: Locale) => `<section class="poster">
  <div class="title-cut"><h1>${locale === 'en' ? 'Schulte<span>Table</span>' : '舒爾特<span>方格</span>'}</h1></div>
  <div class="poster-art" aria-hidden="true"><div class="plate"></div><div class="loops"><i></i><i></i><i></i></div></div>
</section>`

export function homeGuide(locale: Locale) {
  if (locale === 'en') return `<section class="home-intro about-content">
    <h2>How to play the Schulte Table</h2>
    <p>Start with the classic 5×5. After the countdown, tap 1 through 25 in order. The numbers shuffle every round, and the result shows your time and mistakes. Try letters, reverse order, or memory preview for a different search.</p>
    <section><h3>Choose a layout</h3><ul>${Object.values(layoutCodes).map(layout => {
      const page = localizedBoardPage(layout,locale)!
      return `<li><a href="${localizedPath(page.path,locale)}">${page.title}</a> · ${page.heading}</li>`
    }).join('')}</ul></section>
    <p>Make <a href="/en/worksheets">printable A4 worksheets</a>, read the <a href="/en/about">rules and practice tips</a>, compare the <a href="/en/guide/variants">board variants</a>, or read the <a href="/en/guide/scoring">scoring guide</a>.</p>
  </section>`
  return `<section class="home-intro about-content">
  <h2>怎麼玩舒爾特方格</h2>
  <p>從經典 5×5 開始，倒數結束後從 1 依序點到 25。每局會重新排列數字，完成後可查看用時和誤點。想換一種搜尋方式，可以選字母、倒序或先看幾秒再開始找的記憶模式。</p>
  <section>
    <h3>選一種棋盤</h3>
    <ul>${Object.values(boardPages).map(page => `<li><a href="${page.path}">${page.title}</a> · ${page.heading}</li>`).join('')}</ul>
  </section>
  <p>想在紙上練習，可以<a href="/worksheets">生成 A4 練習單</a>。也可以先讀<a href="/about">玩法與練習技巧</a>、<a href="/guide/variants">棋盤變體指南</a>或<a href="/guide/scoring">用時與評分說明</a>。</p>
</section>`
}

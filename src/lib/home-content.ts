import { boardPages } from './board-pages'

export const homeTitle = '舒爾特方格線上版｜免費數字挑戰 · Schulte Table'
export const homePoster = `<section class="poster">
  <div class="title-cut"><h1>舒爾特<span>方格</span></h1></div>
  <div class="poster-art" aria-hidden="true"><div class="plate"></div><div class="loops"><i></i><i></i><i></i></div></div>
</section>`

export const homeGuide = `<section class="home-intro about-content">
  <h2>怎麼玩舒爾特方格</h2>
  <p>從經典 5×5 開始，倒數結束後從 1 依序點到 25。每局會重新排列數字，完成後可查看用時和誤點。想換一種搜尋方式，可以選字母、倒序或先看幾秒再開始找的記憶模式。</p>
  <section>
    <h3>選一種棋盤</h3>
    <ul>${Object.values(boardPages).map(page => `<li><a href="${page.path}">${page.title}</a> · ${page.heading}</li>`).join('')}</ul>
  </section>
  <p>想在紙上練習，可以<a href="/worksheets">生成 A4 練習單</a>。也可以先讀<a href="/about">玩法與練習技巧</a>、<a href="/guide/variants">棋盤變體指南</a>或<a href="/guide/scoring">用時與評分說明</a>。</p>
</section>`

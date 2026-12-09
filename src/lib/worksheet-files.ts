import { sampleBoard, boardSize } from './board-layout'
import { printCanvas, canvasPng } from './print-canvas'
import { range, symbol, type Preset } from './presets'
import { ratingRows, ratingsFor } from './ratings'
import { gameUrl } from './share-settings'
import { localLabel, translate, type MessageKey } from './messages'
import { localizedPresetName } from './localized-game'
import type { Locale } from './locale'

async function worksheet(preset: Preset, qr: {size:number;get(row:number,column:number):number}, seed: number, locale: Locale) {
  const t = (key: MessageKey) => translate(locale,key)
  const english = locale === 'en'
  const {canvas,ctx,text,line,brand,ink,paper,active,muted} = printCanvas(620,877,2)
  brand(30,51,25)
  text(english ? 'Practice worksheet' : '棋盤練習單',590,51,14,{align:'right'})
  line(30,74,590,2)
  ctx.fillStyle = active
  const banner = new Path2D('M30 102h26V88h278v12h50v52h-30v12H50v-11H30Z')
  ctx.fill(banner)
  text(english ? 'Schulte Table' : '舒爾特方格',45,119,42,{weight:900,max:318})
  text((english ? localizedPresetName(preset,locale) : preset.name)+' · '+preset.count+t('cells2'),47,149,14,{max:516})

  ctx.save()
  const boardWidth = 425
  ctx.translate((620-boardWidth)/2,402-boardWidth/2)
  ctx.scale(boardWidth/boardSize,boardWidth/boardSize)
  ctx.lineWidth = .85
  ctx.strokeStyle = ink
  for (const cell of sampleBoard(preset,seed)) {
    const outline = new Path2D(cell.path)
    ctx.fillStyle = paper
    ctx.fill(outline)
    ctx.stroke(outline)
    text(symbol(cell.value,preset.letters),cell.center[0],cell.center[1],cell.fontSize,{weight:800,align:'center'})
  }
  ctx.restore()
  ctx.translate(0,8)
  line(30,642,590,2)
  text(t('paperChallenge'),30,660,17,{weight:850})
  text(t('ratingLevels'),320,660,17,{weight:850})
  text(t('timeInSeconds'),590,660,11,{color:muted,align:'right'})
  line(30,674,300); line(320,674,590)
  const configs = [
    [t('layoutLabel'),localLabel(preset.layout,locale)+(preset.outline === 'circle' ? (english ? ' (circular)' : '（圓形）') : '')],
    [t('sequence'),range(preset).join(' → ')],
    [t('timerLabel'),preset.countdown ? t('gameTimedWithSpace')+preset.limit+t('seconds2') : t('countUp')]
  ]
  const row = (pairs: string[][], left: number, right: number) => pairs.forEach(([key,value],index) => {
    const y = 686+index*21
    text(key,left,y,12,{max:165})
    text(value,right,y,12,{align:'right'})
    line(left,y+10,right)
  })
  row(configs,30,300)
  row(ratingRows(ratingsFor(preset)).map(item=>[localLabel(item.title,locale),item.time]),320,590)

  const qrSlot = 124
  const moduleSize = Math.floor(2*qrSlot/(qr.size+8))/2
  const qrWidth = (qr.size+8)*moduleSize
  const left = 30 + Math.round((qrSlot-qrWidth)/2)
  const top = 742
  ctx.fillStyle = ink
  for (let r=0; r<qr.size; r++) for (let c=0; c<qr.size; c++) {
    if (qr.get(r,c)) ctx.fillRect(left+(c+4)*moduleSize,top+(r+4)*moduleSize,moduleSize,moduleSize)
  }
  text(t('onlineChallenge'),166,790,17,{weight:900})
  text(t('scanSame'),166,814,12,{color:muted,max:134})
  return canvasPng(canvas,english ? 'Schulte-Worksheet.png' : 'Schulte-棋盤練習單.png')
}

async function qrFor(preset: Preset, locale: Locale) {
  const { create } = await import('qrcode')
  return create(gameUrl(preset,location.origin,locale),{errorCorrectionLevel:'M'}).modules
}

export async function worksheetImage(preset: Preset, seed: number, locale: Locale = 'zh-Hant') {
  return worksheet(preset,await qrFor(preset,locale),seed,locale)
}

export async function worksheetPdf(preset: Preset, seeds: number[], perPage: 1 | 2, onPage?: (page: number)=>void, locale: Locale = 'zh-Hant') {
  const [{PDFDocument,PageSizes},qr] = await Promise.all([import('pdf-lib'),qrFor(preset,locale)])
  const pdf = await PDFDocument.create()
  pdf.setTitle(locale === 'en' ? 'Schulte Table · Practice Worksheets' : 'Schulte Table · 棋盤練習單')
  const [short,long] = PageSizes.A4
  for (let index=0; index<seeds.length; index+=perPage) {
    const page = pdf.addPage(perPage === 1 ? [short,long] : [long,short])
    const slot = page.getWidth()/perPage
    for (let column=0; column<perPage && index+column<seeds.length; column++) {
      const file = await worksheet(preset,qr,seeds[index+column],locale)
      const png = await pdf.embedPng(await file.arrayBuffer())
      page.drawImage(png,{x:column*slot,y:0,width:slot,height:page.getHeight()})
    }
    onPage?.(Math.floor(index/perPage)+1)
  }
  return new File([new Uint8Array(await pdf.save())],locale === 'en' ? 'Schulte-Worksheets.pdf' : 'Schulte-棋盤練習單.pdf',{type:'application/pdf'})
}

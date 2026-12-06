import { sampleBoard, boardSize } from './board-layout'
import { printCanvas, canvasPng } from './print-canvas'
import { range, symbol, type Preset } from './presets'
import { ratingRows, ratingsFor } from './ratings'
import { gameUrl } from './share-settings'

async function worksheet(preset: Preset, qr: {size:number;get(row:number,column:number):number}, seed: number) {
  const {canvas,ctx,text,line,brand,ink,paper,active,muted} = printCanvas(620,877,2)
  brand(30,51,25)
  text('棋盤練習單',590,51,14,{align:'right'})
  line(30,74,590,2)
  ctx.fillStyle = active
  const banner = new Path2D('M30 102h26V88h278v12h50v52h-30v12H50v-11H30Z')
  ctx.fill(banner)
  text('舒爾特方格',45,119,42,{weight:900})
  text(preset.name+' · '+preset.count+' 格',47,149,14,{max:516})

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
  text('紙上挑戰',30,660,17,{weight:850})
  text('評分等級',320,660,17,{weight:850})
  text('用時 t（秒）',590,660,11,{color:muted,align:'right'})
  line(30,674,300); line(320,674,590)
  const configs = [
    ['版型',preset.layout+(preset.outline === 'circle' ? '（圓形）' : '')], ['順序',range(preset).join(' → ')],
    ['計時',preset.countdown ? '限時 ' + preset.limit + ' 秒' : '正向計時']
  ]
  const row = (pairs: string[][], left: number, right: number) => pairs.forEach(([key,value],index) => {
    const y = 686+index*21
    text(key,left,y,12,{max:165})
    text(value,right,y,12,{align:'right'})
    line(left,y+10,right)
  })
  row(configs,30,300)
  row(ratingRows(ratingsFor(preset)).map(item=>[item.title,item.time]),320,590)

  const qrSlot = 124
  const moduleSize = Math.floor(2*qrSlot/(qr.size+8))/2
  const qrWidth = (qr.size+8)*moduleSize
  const left = 30 + Math.round((qrSlot-qrWidth)/2)
  const top = 742
  ctx.fillStyle = ink
  for (let r=0; r<qr.size; r++) for (let c=0; c<qr.size; c++) {
    if (qr.get(r,c)) ctx.fillRect(left+(c+4)*moduleSize,top+(r+4)*moduleSize,moduleSize,moduleSize)
  }
  text('線上挑戰',166,790,17,{weight:900})
  text('掃碼開啟相同玩法',166,814,12,{color:muted})
  return canvasPng(canvas,'Schulte-棋盤練習單.png')
}

async function qrFor(preset: Preset) {
  const { create } = await import('qrcode')
  return create(gameUrl(preset,location.origin),{errorCorrectionLevel:'M'}).modules
}

export async function worksheetImage(preset: Preset, seed: number) {
  return worksheet(preset,await qrFor(preset),seed)
}

export async function worksheetPdf(preset: Preset, seeds: number[], perPage: 1 | 2, onPage?: (page: number)=>void) {
  const [{PDFDocument,PageSizes},qr] = await Promise.all([import('pdf-lib'),qrFor(preset)])
  const pdf = await PDFDocument.create()
  pdf.setTitle('Schulte Table · 棋盤練習單')
  const [short,long] = PageSizes.A4
  for (let index=0; index<seeds.length; index+=perPage) {
    const page = pdf.addPage(perPage === 1 ? [short,long] : [long,short])
    const slot = page.getWidth()/perPage
    for (let column=0; column<perPage && index+column<seeds.length; column++) {
      const file = await worksheet(preset,qr,seeds[index+column])
      const png = await pdf.embedPng(await file.arrayBuffer())
      page.drawImage(png,{x:column*slot,y:0,width:slot,height:page.getHeight()})
    }
    onPage?.(Math.floor(index/perPage)+1)
  }
  return new File([new Uint8Array(await pdf.save())],'Schulte-棋盤練習單.pdf',{type:'application/pdf'})
}

import { toBlob } from 'html-to-image'
import { download } from './images'

export async function exportWorksheet(element: HTMLElement, format: 'pdf' | 'png') {
  await document.fonts.ready
  await element.querySelector('img')?.decode()
  const image = await toBlob(element, { pixelRatio: 2, skipFonts: true })
  if (!image) throw new Error('無法擷取練習單')
  if (format === 'png') {
    download(new File([image], 'Schulte-棋盤練習單.png', { type: 'image/png' }))
    return
  }
  const { PDFDocument, PageSizes } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setTitle('Schulte Table · 棋盤練習單')
  const page = pdf.addPage(PageSizes.A4)
  const png = await pdf.embedPng(await image.arrayBuffer())
  page.drawImage(png, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() })
  const bytes = await pdf.save()
  download(new File([new Uint8Array(bytes)], 'Schulte-棋盤練習單.pdf', { type: 'application/pdf' }))
}

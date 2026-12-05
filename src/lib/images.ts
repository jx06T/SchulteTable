import { toBlob, toPng } from 'html-to-image'

const options = { pixelRatio: 2, skipFonts: true }
export function snapshot(node: HTMLElement) {
  const { width, height } = node.getBoundingClientRect()
  return toPng(node, { ...options, width, height, style: { margin: '0', marginInline: '0', width: width+'px', height: height+'px' } })
}
export async function pngFile(node: HTMLElement, name: string) {
  const blob = await toBlob(node, { ...options, pixelRatio: 1, canvasWidth: 900, canvasHeight: 1200 })
  if (!blob) throw new Error('無法建立圖片')
  return new File([blob], name + '.png', { type: 'image/png' })
}
export function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

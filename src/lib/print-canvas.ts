const fonts = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", Arial, sans-serif'

export function printCanvas(width: number, height: number, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = width*scale
  canvas.height = height*scale
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  const ctx = context
  const theme = getComputedStyle(document.documentElement)
  const color = (token: string) => theme.getPropertyValue('--color-'+token).trim()
  const ink = color('ink'), paper = color('paper'), active = color('active'), accent = color('accent'), muted = color('muted')
  ctx.scale(scale,scale)
  ctx.fillStyle = paper
  ctx.fillRect(0,0,width,height)
  ctx.textBaseline = 'middle'
  function text(value: string, x: number, y: number, size: number, options: {
    weight?: number; align?: CanvasTextAlign; max?: number; color?: string; mono?: boolean
  } = {}) {
    ctx.font = `${options.weight ?? 500} ${size}px ${options.mono ? 'Consolas, monospace' : fonts}`
    ctx.fillStyle = options.color ?? ink
    ctx.textAlign = options.align ?? 'left'
    if (options.max) ctx.fillText(value,x,y,options.max)
    else ctx.fillText(value,x,y)
  }
  function line(x: number,y: number,end: number,weight = 1) {
    ctx.strokeStyle = ink
    ctx.lineWidth = weight
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(end,y); ctx.stroke()
  }
  function brand(x: number,y: number,size: number) {
    ctx.fillStyle = ink
    ctx.fillRect(x,y-size*.48,size*.6,size*.6)
    ctx.fillRect(x+size*.32,y-size*.15,size*.6,size*.6)
    text('Schulte Table',x+size*1.28,y,size,{weight:900})
  }
  return { canvas, ctx, text, line, brand, ink, paper, active, accent, muted }
}

export async function canvasPng(canvas: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,'image/png'))
  if (!blob) throw new Error('PNG encoding failed')
  return new File([blob],name,{type:'image/png'})
}

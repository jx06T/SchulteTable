import { canvasPng, printCanvas } from './print-canvas'
import { range } from './presets'
import { clock, type RoundPreview } from './round'

export async function resultImage(result: RoundPreview, title: string, nickname = '') {
  const {canvas,ctx,text,brand,line,accent,muted} = printCanvas(900,1200)
  const completed = !!result.record || result.found === result.game.count
  const state = result.abandoned ? '已放棄' : completed ? '已完成' : '未完成'
  brand(42,56,36)
  text(state,858,56,24,{align:'right'})
  line(42,92,858,2)
  let boardImage = result.image
  const board = result.record ?? result.board
  if (!boardImage && board) {
    const { recordImage } = await import('./board-renderer')
    const { seed,values,layoutVersion } = board
    boardImage = recordImage(result.game,seed,values,result.elapsed,layoutVersion ?? 1)
  }
  if (boardImage) {
    const image = await new Promise<HTMLImageElement>((resolve,reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = boardImage
    })
    ctx.drawImage(image,76,105,748,748)
  }
  ctx.fillStyle = accent
  ctx.fillRect(42,873,816,154)
  text(title,64,925,45,{weight:900,max:405})
  text('本局用時',835,915,24,{weight:800,align:'right'})
  text(clock(result.elapsed),835,975,65,{weight:900,align:'right',mono:true,max:345})
  text('誤點 '+(result.errors ?? 0)+' 次',64,982,24)
  line(42,1054,858,2)
  text(result.game.name+' · '+result.game.count+' 格',42,1080,27,{weight:800,max:nickname ? 510 : 816})
  const rules = [
    '順序 '+range(result.game).join(' → '),
    result.game.motion ? '動態' : '靜止',
    result.game.countdown ? '限時 '+result.game.limit+' 秒' : '正向計時',
    ...(result.game.memory ? ['記憶 '+result.game.seconds+' 秒'] : [])
  ]
  text(rules.join(' · '),42,1124,22,{color:muted,max:816})
  if (nickname) text(nickname,858,1080,27,{weight:800,align:'right',max:280})
  if (!completed && result.found !== undefined) text('完成 '+result.found+' / '+result.game.count+' 格',42,1160,21,{color:muted})
  return canvasPng(canvas,'Schulte-本局結果.png')
}

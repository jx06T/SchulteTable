import { canvasPng, printCanvas } from './print-canvas'
import { range } from './presets'
import { clock, type RoundPreview } from './round'
import { presetDisplayName } from './official-challenges'
import { localizedPresetName } from './localized-game'
import { translate, type MessageKey } from './messages'
import type { Locale } from './locale'

export async function resultImage(result: RoundPreview, title: string, nickname = '', locale: Locale = 'zh-Hant') {
  const t = (key: MessageKey) => translate(locale,key)
  const {canvas,ctx,text,brand,line,accent,muted} = printCanvas(900,1200)
  const completed = !!result.record || result.found === result.game.count
  const state = result.abandoned ? t('abandoned') : completed ? t('completed') : t('unfinished')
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
  text(t('roundTime'),835,915,24,{weight:800,align:'right'})
  text(clock(result.elapsed),835,975,65,{weight:900,align:'right',mono:true,max:345})
  text(t('mistakesWithSpace')+(result.errors ?? 0)+t('occurrences2'),64,982,24)
  line(42,1054,858,2)
  const name = locale === 'en' ? localizedPresetName(result.game,locale,board?.layoutVersion)
    : result.game.id === 'shared' ? result.game.name : presetDisplayName(result.game,board?.layoutVersion)
  text(name+' · '+result.game.count+t('cells2'),42,1080,27,{weight:800,max:nickname ? 510 : 816})
  const rules = [
    t('sequence')+' '+range(result.game).join(' → '),
    result.game.motion ? t('motion') : t('static'),
    result.game.countdown ? t('gameTimedWithSpace')+result.game.limit+t('seconds2') : t('countUp'),
    ...(result.game.memory ? [t('memory')+' '+result.game.seconds+t('seconds2')] : [])
  ]
  text(rules.join(' · '),42,1124,22,{color:muted,max:816})
  if (nickname) text(nickname,858,1080,27,{weight:800,align:'right',max:280})
  if (!completed && result.found !== undefined) text(t('complete')+' '+result.found+' / '+result.game.count+t('cells2'),42,1160,21,{color:muted})
  return canvasPng(canvas,locale === 'en' ? 'Schulte-Result.png' : 'Schulte-本局結果.png')
}

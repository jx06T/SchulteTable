import { rankedChallenge } from './official-challenges'
import { layoutCodes, layouts, motionStyleFor } from './preset-config'
import type { CompletedRound } from './round'

export const achievementTitles = {
  first:'首局完成', flawless:'零誤點完成', officialLayouts:'五種官方棋盤', fullGrid:'滿格搜索',
  motion:'追蹤高手', reversal:'逆向追蹤', shift:'借過一下', topTen:'官方榜前 10%'
}

export type Achievement = keyof typeof achievementTitles

export function achievementProgress(rounds: readonly CompletedRound[]) {
  const officialLayouts = new Set(rounds.filter(round => rankedChallenge(round.game))
    .map(round => round.game.layout))
  const moving = rounds.filter(round => round.game.motion)
  const motionCount = new Set(moving.map(round => motionStyleFor(round.game))).size
  const unlocked: Record<Exclude<Achievement,'topTen'>,boolean> = {
    first:rounds.length > 0,
    flawless:rounds.some(round => round.picks.every(pick => pick.value === pick.expected)),
    officialLayouts:officialLayouts.size === layouts.length,
    fullGrid:rounds.some(round => round.game.layout === layoutCodes.g && round.game.count === 49),
    motion:motionCount >= 3,
    reversal:moving.some(round => round.game.layout === layoutCodes.r && round.game.direction === 'reversing'),
    shift:moving.some(round => motionStyleFor(round.game) === 'shift')
  }
  return {officialLayouts,motionCount,unlocked}
}

export function newlyUnlocked(rounds: readonly CompletedRound[], round: CompletedRound): Achievement[] {
  const previous = achievementProgress(rounds).unlocked
  const current = achievementProgress([round,...rounds]).unlocked
  return (Object.keys(current) as (keyof typeof current)[]).filter(key => current[key] && !previous[key])
}

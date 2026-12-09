import { layoutCodes, motionStyleFor, type Preset } from './preset-config'
import { comparisonKey } from './preset-codec'
import { storedPreset } from './presets'
import { isLayoutVersion, staggeredReversalVersion, type LayoutVersion } from './board-layout'
export interface CompletedRound {
  id: string
  version: 1
  seed: number
  layoutVersion?: LayoutVersion
  completedAt: number
  elapsed: number
  game: Preset
  values: number[]
  picks: { value: number; expected: number; ms: number; index?: number }[]
}
export const roundPrefix = 'schulte:round:v1:'
export function storedRound(value: unknown): CompletedRound | null {
  if (!value || typeof value !== 'object') return null
  const round = value as CompletedRound
  const game = storedPreset(round.game)
  if (!game || typeof round.id !== 'string' || !round.id || round.version !== 1
    || !Number.isFinite(round.completedAt) || Math.abs(round.completedAt) > 8.64e15
    || !Number.isFinite(round.elapsed) || round.elapsed < 0
    || !Number.isInteger(round.seed) || round.seed < 0 || round.seed > 0xffffffff
    || (round.layoutVersion !== undefined && !isLayoutVersion(round.layoutVersion))
    || !Array.isArray(round.values) || round.values.length !== game.count || new Set(round.values).size !== game.count
    || !round.values.every(value => Number.isInteger(value) && value >= 1 && value <= game.count)
    || !Array.isArray(round.picks) || !round.picks.every(p => p && Number.isFinite(p.ms) && Number.isInteger(p.value) && Number.isInteger(p.expected))) return null
  return { ...round, game }
}

export function readRounds(): CompletedRound[] {
  const items: CompletedRound[] = []
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(roundPrefix)) continue
    try {
      const round = storedRound(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (round && key === roundPrefix + round.id) items.push(round)
    } catch { /* Skip unreadable records independently. */ }
  }
  return items.sort((a,b) => b.completedAt-a.completedAt)
}
export interface RoundPreview {
  game: Preset
  image: string
  elapsed: number
  expired: boolean
  abandoned?: boolean
  found?: number
  errors?: number
  record?: CompletedRound
  board?: RoundBoard
}

export type RoundBoard = Pick<CompletedRound,'seed' | 'layoutVersion' | 'values'>

export function previewOfRound(record: CompletedRound): RoundPreview {
  return { record, game:record.game, elapsed:record.elapsed, expired:false, image:'',
    errors:record.picks.filter(pick => pick.value !== pick.expected).length }
}

export function roundComparisonKey(game: Preset, layoutVersion?: LayoutVersion) {
  const key = comparisonKey(game)
  if (layoutVersion !== undefined && layoutVersion >= staggeredReversalVersion && game.layout === layoutCodes.r
    && game.motion && game.direction === 'reversing' && motionStyleFor(game) === 'rotate') {
    return key+'&motionVersion=2'
  }
  return layoutVersion && layoutVersion >= 6 && game.layout === layoutCodes.s && game.motion && motionStyleFor(game) === 'shift'
    ? key+'&motionVersion='+ (layoutVersion >= 7 ? 3 : 2) : key
}

export function compareRoundTimes(result: RoundPreview, rounds: readonly CompletedRound[]) {
  const key = roundComparisonKey(result.game,(result.record ?? result.board)?.layoutVersion)
  const cutoff = result.record?.completedAt ?? Infinity
  let previous: CompletedRound | undefined
  let previousBest: CompletedRound | undefined
  let best = result.record

  for (const round of rounds) {
    if (roundComparisonKey(round.game,round.layoutVersion) !== key) continue
    if (round.completedAt < cutoff) {
      if (!previous || round.completedAt > previous.completedAt) previous = round
      if (!previousBest || round.elapsed < previousBest.elapsed) previousBest = round
    }
    if (!best || round.elapsed < best.elapsed) best = round
  }
  return { previous, previousBest, best }
}

export function clock(ms: number) {
  const tenths = Math.floor(ms/100)
  return String(Math.floor(tenths/600)).padStart(2,'0') + ':' + String(Math.floor(tenths/10)%60).padStart(2,'0') + '.' + tenths%10
}

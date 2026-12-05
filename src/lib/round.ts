import { normalizeStoredMotionStyle, validPlaySettings, type Preset } from './preset-config'
import { rulesKey } from './preset-codec'
import { isLayoutVersion, type LayoutVersion } from './board-layout'
export interface CompletedRound {
  id: string
  version: 1
  seed: number
  layoutVersion?: LayoutVersion
  completedAt: number
  elapsed: number
  game: Preset
  values: number[]
  picks: { value: number; expected: number; ms: number }[]
}
export const roundPrefix = 'schulte:round:v1:'
export function readRounds(): CompletedRound[] {
  const items: CompletedRound[] = []
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(roundPrefix)) continue
    try {
      const r = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (r?.game && typeof r.game === 'object') r.game.motionStyle = normalizeStoredMotionStyle(r.game.motionStyle)
      if (r?.version === 1 && key === roundPrefix + r.id && Number.isFinite(r.completedAt)
        && Number.isFinite(r.elapsed) && r.elapsed >= 0 && validPlaySettings(r.game)
        && Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= 0xffffffff
        && (r.layoutVersion === undefined || isLayoutVersion(r.layoutVersion))
        && Array.isArray(r.values) && r.values.length === r.game.count && new Set(r.values).size === r.game.count
        && r.values.every((v: number) => Number.isInteger(v) && v>=1 && v<=r.game.count)
        && Array.isArray(r.picks) && r.picks.every((p: CompletedRound['picks'][number]) => p && Number.isFinite(p.ms) && Number.isInteger(p.value) && Number.isInteger(p.expected))) items.push(r)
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
}

export function compareRoundTimes(result: RoundPreview, rounds: readonly CompletedRound[]) {
  const key = rulesKey(result.game)
  const cutoff = result.record?.completedAt ?? Infinity
  let previous: CompletedRound | undefined
  let best = result.record

  for (const round of rounds) {
    if (rulesKey(round.game) !== key) continue
    if (round.completedAt < cutoff && (!previous || round.completedAt > previous.completedAt)) previous = round
    if (!best || round.elapsed < best.elapsed) best = round
  }
  return { previous, best }
}

export function clock(ms: number) {
  const tenths = Math.floor(ms/100)
  return String(Math.floor(tenths/600)).padStart(2,'0') + ':' + String(Math.floor(tenths/10)%60).padStart(2,'0') + '.' + tenths%10
}

import type { Preset } from './preset-config'
import { currentLayoutVersion, isLayoutVersion, randomSeed, type LayoutVersion } from './board-layout'
import { roundPrefix, type CompletedRound } from './round'
import { playHash, readSettings } from './share-settings'
import { rankedRoundId, type RankTicket } from './ranking'

const storageKey = 'schulte:active-round:v1'
export type ActiveRound = {
  id: string
  hash: string
  seed: number
  layoutVersion?: LayoutVersion
  openedAt: number | null
  picks: CompletedRound['picks']
  ranked?: RankTicket
  rankingChecked?: boolean
}

export function createActiveRound(hash: string): ActiveRound {
  const seed = randomSeed()
  return { id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('-'), hash, seed, layoutVersion: currentLayoutVersion, openedAt: null, picks: [] }
}

export function readActiveRound(hash: string, preset: Preset): ActiveRound | null {
  try {
    const run = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as ActiveRound | null
    if (!run || typeof run.hash !== 'string' || typeof run.id !== 'string' || !run.id ||
      !Number.isInteger(run.seed) || run.seed < 0 || run.seed > 0xffffffff ||
      (run.layoutVersion !== undefined && !isLayoutVersion(run.layoutVersion)) ||
      (run.openedAt !== null && (!Number.isFinite(run.openedAt) || run.openedAt <= 0)) ||
      !Array.isArray(run.picks) || (run.openedAt === null && run.picks.length)) return null
    if (run.hash !== hash) {
      const saved = run.hash.startsWith('#play?') ? readSettings(run.hash) : null
      if (!saved || playHash(saved) !== hash) return null
      run.hash = hash
    }

    if (run.ranked && (!rankedRoundId.test(run.ranked.id) || run.ranked.seed !== run.seed
      || run.ranked.layoutVersion !== run.layoutVersion || !Number.isSafeInteger(run.ranked.expiresAt))) return null
    let found = 0
    let last = 0
    for (const pick of run.picks) {
      const expected = preset.reverse ? preset.count - found : found + 1
      if (!pick || pick.expected !== expected || !Number.isInteger(pick.value) || pick.value < 1 ||
        pick.value > preset.count || !Number.isFinite(pick.ms) || pick.ms < last
        || (run.ranked && (pick.index === undefined || !Number.isInteger(pick.index) || pick.index < 0 || pick.index >= preset.count))) return null
      if (pick.value === expected) found++
      last = pick.ms
    }
    if (found === preset.count) return null
    // If a completed score already exists, this checkpoint survived an interrupted cleanup.
    try {
      if (localStorage.getItem(roundPrefix + run.id)) return null
    } catch { /* A blocked history store does not prevent resuming. */ }
    return run
  } catch {
    return null
  }
}

export function saveActiveRound(run: ActiveRound) {
  try { sessionStorage.setItem(storageKey, JSON.stringify(run)) }
  catch { /* The current round can continue without session storage. */ }
}

export function clearActiveRound() {
  try { sessionStorage.removeItem(storageKey) }
  catch { /* The current page can still display the result. */ }
}

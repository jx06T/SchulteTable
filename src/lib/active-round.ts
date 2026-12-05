import type { Preset } from './preset-config'
import { roundPrefix, type CompletedRound } from './round'

const storageKey = 'schulte:active-round:v1'
export type ActiveRound = {
  id: string
  hash: string
  seed: number
  openedAt: number | null
  picks: CompletedRound['picks']
}

export function createActiveRound(hash: string): ActiveRound {
  return { id: crypto.randomUUID(), hash, seed: crypto.getRandomValues(new Uint32Array(1))[0], openedAt: null, picks: [] }
}

export function readActiveRound(hash: string, preset: Preset): ActiveRound | null {
  try {
    const run = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as ActiveRound | null
    if (!run || run.hash !== hash || typeof run.id !== 'string' || !run.id ||
      !Number.isInteger(run.seed) || run.seed < 0 || run.seed > 0xffffffff ||
      (run.openedAt !== null && (!Number.isFinite(run.openedAt) || run.openedAt <= 0)) ||
      !Array.isArray(run.picks) || (run.openedAt === null && run.picks.length)) return null

    let found = 0
    let last = 0
    for (const pick of run.picks) {
      const expected = preset.reverse ? preset.count - found : found + 1
      if (!pick || pick.expected !== expected || !Number.isInteger(pick.value) || pick.value < 1 ||
        pick.value > preset.count || !Number.isFinite(pick.ms) || pick.ms < last) return null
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

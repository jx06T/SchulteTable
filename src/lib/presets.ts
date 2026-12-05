import { builtins, displayDefaults, normalizeStoredMotionStyle, validPlaySettings, type Preset } from './preset-config'
import { rulesKey } from './preset-codec'
import { validRatings } from './ratings'

export { builtins, counts, customPresetName, defaultDirection, defaultLimit, defaultSpeed, directions, layouts, memorySeconds, type Preset } from './preset-config'
export { rulesKey } from './preset-codec'
export function range(p: Preset) {
  const first = p.letters ? 'A' : '1'
  const last = p.letters ? String.fromCharCode(64 + p.count) : String(p.count)
  return p.reverse ? [last, first] : [first, last]
}
export function symbol(value: number, letters: boolean) {
  return value ? (letters ? String.fromCharCode(64 + value) : String(value)) : ''
}
export const storagePrefix = 'schulte:preset:v1:'
function readStoredPresets(): Preset[] {
  const presets: Preset[] = []
  for (const key of Object.keys(localStorage).sort()) {
    if (!key.startsWith(storagePrefix)) continue
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (!stored) continue
      const p = { ...displayDefaults, ...stored, motion: stored.motion ?? stored.rotation }
      delete p.rotation
      p.motionStyle = normalizeStoredMotionStyle(p.motionStyle)
      if (!validRatings(p.ratings)) delete p.ratings
      if (p && typeof p.id === 'string' && key === storagePrefix + p.id && typeof p.name === 'string'
        && p.name.trim() && validPlaySettings(p)) {
        presets.push(p)
      }
    } catch { /* Other saved presets can still be used. */ }
  }
  return presets
}
export function readPresets(): Preset[] {
  const seen = new Set(builtins.map(rulesKey))
  return readStoredPresets().filter(preset => {
    const key = rulesKey(preset)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
export function removeSavedPreset(preset: Preset) {
  const key = rulesKey(preset)
  for (const stored of readStoredPresets()) {
    if (rulesKey(stored) === key) localStorage.removeItem(storagePrefix + stored.id)
  }
}


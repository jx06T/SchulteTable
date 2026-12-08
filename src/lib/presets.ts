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
export function storedPreset(value: unknown): Preset | null {
  if (!value || typeof value !== 'object') return null
  const stored = value as Preset & { rotation?: boolean }
  const preset = { ...displayDefaults, ...stored, motion:stored.motion ?? stored.rotation }
  delete preset.rotation
  preset.motionStyle = normalizeStoredMotionStyle(preset.motionStyle) as Preset['motionStyle']
  if (!validRatings(preset.ratings)) delete preset.ratings
  return typeof preset.id === 'string' && !!preset.id && typeof preset.name === 'string'
    && !!preset.name.trim() && validPlaySettings(preset) ? preset : null
}
function readStoredPresets(): Preset[] {
  const presets: Preset[] = []
  for (const key of Object.keys(localStorage).sort()) {
    if (!key.startsWith(storagePrefix)) continue
    try {
      const preset = storedPreset(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (preset && key === storagePrefix + preset.id) presets.push(preset)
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


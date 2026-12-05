import { decodePreset, encodePreset } from './preset-codec'
import type { Preset } from './preset-config'

const readyPrefix = '#ready?'
const playPrefix = '#play?'

export function readyHash(preset: Preset) {
  return readyPrefix + encodePreset(preset)
}
export function playHash(preset: Preset) {
  return playPrefix + encodePreset(preset)
}
export function gameUrl(preset: Preset, page: 'ready' | 'play' = 'ready') {
  return new URL(page === 'play' ? playHash(preset) : readyHash(preset), location.href).href
}
export function readSettings(hash: string): Preset | null {
  const prefix = [readyPrefix,playPrefix].find(candidate => hash.startsWith(candidate))
  return prefix ? decodePreset(new URLSearchParams(hash.slice(prefix.length))) : null
}

import { decodePreset, encodePreset } from './preset-codec'
import type { Preset } from './preset-config'

const readyPrefix = '#ready?'
const playPrefix = '#play?'
const editPrefix = '#edit?'

export function readyHash(preset: Preset) {
  return readyPrefix + encodePreset(preset)
}
export function playHash(preset: Preset) {
  return playPrefix + encodePreset(preset)
}

export function editHash(preset: Preset) {
  return editPrefix + encodePreset(preset)
}
export function gameUrl(preset: Preset, page: 'ready' | 'play' = 'ready') {
  return new URL('/' + (page === 'play' ? playHash(preset) : readyHash(preset)), location.origin).href
}
export function readSettings(hash: string): Preset | null {
  const prefix = [readyPrefix,playPrefix,editPrefix].find(candidate => hash.startsWith(candidate))
  return prefix ? decodePreset(new URLSearchParams(hash.slice(prefix.length))) : null
}
export function batchUrl(preset: Preset) {
  return '/worksheets/' + readyHash(preset)
}

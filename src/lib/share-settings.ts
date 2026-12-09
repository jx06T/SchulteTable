import { boardCodeForPath, boardPageFor } from './board-pages'
import { decodePreset, encodePreset, recoverSharedPreset } from './preset-codec'
import { officialPresets, type Preset } from './preset-config'
import { localizedPath, unlocalizedPath, type Locale } from './locale'

const readyPrefix = '#ready?'
const playPrefix = '#play?'
const editPrefix = '#edit?'

export function playHash(preset: Preset) {
  return playPrefix + encodePreset(preset)
}

export function boardPath(preset: Preset, phase: 'ready' | 'play' | 'edit' | 'result' = 'ready') {
  const path = boardPageFor(preset.layout)?.path ?? '/'
  const settings = encodePreset(preset)
  const search = settings.has('p') ? '' : '?'+settings
  if (phase === 'play') return path+'/play'+search
  return path+search+(phase === 'ready' ? '' : '#'+phase)
}

export function gameUrl(preset: Preset, origin: string, locale: Locale = 'zh-Hant') {
  return new URL(localizedPath(boardPath(preset),locale),origin).href
}

export function readBoardSettings(path: string, search: string) {
  const code = boardCodeForPath(unlocalizedPath(path).replace(/\/play\/?$/,''))
  if (!code) return null
  const official = officialPresets[code]
  const params = new URLSearchParams(search)
  if (![...params.keys()].some(key => ['p','l','c','f','s','t','m','b','a','q','d','n','r'].includes(key))) {
    return { preset:{ ...official }, recovered:false }
  }
  const exact = decodePreset(params)
  if (exact?.layout === official.layout) return { preset:exact, recovered:false }
  params.set('l',code)
  if (params.get('p') !== code) params.delete('p')
  return { preset:recoverSharedPreset(params) ?? { ...official }, recovered:true }
}

export function readSettings(hash: string): Preset | null {
  const prefix = [readyPrefix,playPrefix,editPrefix].find(candidate => hash.startsWith(candidate))
  return prefix ? decodePreset(new URLSearchParams(hash.slice(prefix.length))) : null
}
export function recoverReadySettings(hash: string) {
  if (!hash.startsWith(readyPrefix) || hash.length > 2048) return null
  return recoverSharedPreset(new URLSearchParams(hash.slice(readyPrefix.length)))
}

export function batchUrl(preset: Preset) {
  return '/worksheets' + readyPrefix + encodePreset(preset)
}

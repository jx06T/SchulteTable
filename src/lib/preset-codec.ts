import {
  customPresetName, defaultDirection, defaultLimit, defaultMemorySeconds, defaultSpeed,
  layoutCodes, motionStyleFor, officialPresets, playFlags, validPlaySettings, type Preset
} from './preset-config'
import { ratingsFor, suggestedRatings, validRatings, type RatingScale } from './ratings'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })
const motionCodes = { s: 'scale', w: 'wave', i: 'shift' } as const
const waveCodes = { h: 'horizontal', t: 'turning' } as const
const directionCodes = { '-': 'ccw', a: 'alternating', f: 'differential', r: 'reversing' } as const

function encodeText(value: string) {
  return btoa(String.fromCharCode(...encoder.encode(value)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeText(value: string) {
  if (value.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid text code')
  const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))
  return decoder.decode(bytes)
}

function readNumber(value: string | null) {
  return value !== null && /^[0-9a-z]+$/.test(value) ? Number.parseInt(value, 36) : NaN
}

function packFlags(preset: Preset) {
  return playFlags.reduce((bits, flag, index) => preset[flag] ? bits | (1 << index) : bits, 0)
}

function encodePlaySettings(preset: Preset) {
  const layout = Object.entries(layoutCodes).find(([, value]) => value === preset.layout)?.[0] ?? ''
  const params = new URLSearchParams({ l:layout, c:preset.count.toString(36), f:packFlags(preset).toString(36) })
  if (preset.memory && preset.seconds !== defaultMemorySeconds) params.set('s', preset.seconds.toString(36))
  if (preset.countdown && preset.limit !== defaultLimit) params.set('t', preset.limit.toString(36))
  const speed = preset.speed ?? defaultSpeed
  const direction = preset.direction ?? defaultDirection
  const style = motionStyleFor(preset)
  if (preset.layout === '不規則多邊形' && preset.outline === 'circle') params.set('b', 'c')
  if (preset.motion && speed !== defaultSpeed) params.set('m', speed.toString(36))
  if (preset.motion) {
    const motion = Object.entries(motionCodes).find(([, value]) => value === style)
    if (motion) params.set('a', motion[0])
    if (style === 'wave') {
      const wave = Object.entries(waveCodes).find(([, value]) => value === preset.waveDirection)
      if (wave) params.set('q', wave[0])
    }
  }
  if (preset.motion && style === 'rotate' && direction !== defaultDirection) {
    const code = Object.entries(directionCodes).find(([, mode]) => mode === direction)?.[0]
    if (code) params.set('d', code)
  }
  return params
}

function packRatings(scale: RatingScale) {
  return JSON.stringify([scale.tiers.map(tier => [tier.seconds, tier.title]), scale.fallback])
}

function decodeRatings(value: string): RatingScale {
  const [entries, fallback] = JSON.parse(decodeText(value))
  if (!Array.isArray(entries)) throw new Error('Invalid rating codes')
  const scale = { tiers: entries.map(([seconds, title]) => ({ seconds, title })), fallback }
  if (!validRatings(scale)) throw new Error('Invalid ratings')
  return scale
}

function encodeRules(preset: Preset) {
  const params = encodePlaySettings(preset)
  if (preset.ratings) {
    const ratings = packRatings(ratingsFor(preset))
    if (ratings !== packRatings(suggestedRatings(preset))) params.set('r', encodeText(ratings))
  }
  return params
}

export function rulesKey(preset: Preset) {
  return encodeRules(preset).toString()
}

export function comparisonKey(preset: Preset) {
  return encodePlaySettings({ ...preset, showErrors:false }).toString()
}

const officialEntries = Object.entries(officialPresets)

export function encodePreset(preset: Preset) {
  const rules = encodeRules(preset)
  const named = officialEntries.find(([, candidate]) => candidate.name === preset.name)
  const params = new URLSearchParams({ v: '2' })
  if (named && rulesKey(named[1]) === rules.toString()) {
    params.set('p', named[0])
    return params
  }
  for (const [key, value] of rules) params.set(key, value)
  if (preset.name !== customPresetName) params.set('n', named?.[0] ?? '_' + encodeText(preset.name))
  return params
}

export function decodePreset(params: URLSearchParams): Preset | null {
  if (params.get('v') !== '2') return null
  const official = params.get('p')
  if (official !== null) {
    const match = officialEntries.find(([key]) => key === official)?.[1]
    return match ? { ...match } : null
  }

  const layout = Object.entries(layoutCodes).find(([key]) => key === params.get('l'))?.[1]
  const flags = readNumber(params.get('f'))
  if (!layout || !(flags >= 0 && flags < (1 << playFlags.length))) return null
  try {
    const nameCode = params.get('n')
    const name = nameCode === null ? customPresetName : nameCode.startsWith('_')
      ? decodeText(nameCode.slice(1))
      : officialEntries.find(([key]) => key === nameCode)?.[1].name
    if (!name?.trim() || name.length > 32) return null
    const preset: Preset = {
      ...officialPresets.g, id: 'draft', name, layout,
      count: readNumber(params.get('c')),
      seconds: params.has('s') ? readNumber(params.get('s')) : defaultMemorySeconds,
      limit: params.has('t') ? readNumber(params.get('t')) : defaultLimit
    }
    if (params.has('m')) preset.speed = readNumber(params.get('m'))
    const outline = params.get('b')
    if (outline !== null) {
      if (outline !== 'c') return null
      preset.outline = 'circle'
    }
    const motionCode = params.get('a')
    const motion = motionCode === 'x' || motionCode === 'y' ? 's' : motionCode
    if (motion !== null) {
      if (!Object.hasOwn(motionCodes, motion)) return null
      preset.motionStyle = motionCodes[motion as keyof typeof motionCodes]
    }
    const wave = params.get('q')
    if (wave !== null) {
      if (!Object.hasOwn(waveCodes, wave)) return null
      preset.waveDirection = waveCodes[wave as keyof typeof waveCodes]
    }
    const direction = params.get('d')
    if (direction !== null) {
      if (!Object.hasOwn(directionCodes,direction)) return null
      preset.direction = directionCodes[direction as keyof typeof directionCodes]
    }
    playFlags.forEach((flag, index) => { preset[flag] = !!(flags & (1 << index)) })
    const ratingCode = params.get('r')
    if (ratingCode !== null) preset.ratings = decodeRatings(ratingCode)
    return validPlaySettings(preset) ? preset : null
  } catch {
    return null
  }
}

export function recoverSharedPreset(params: URLSearchParams): Preset | null {
  const version = params.get('v')
  if (version && version !== '2') return null

  const recovered = new URLSearchParams(params)
  recovered.set('v','2')
  const exact = decodePreset(recovered)
  if (exact) return exact

  const fallback = officialEntries.find(([code]) => code === params.get('l'))?.[1]
  if (!fallback) return null
  recovered.delete('p')
  if (!recovered.get('c')) recovered.set('c',fallback.count.toString(36))
  if (!recovered.get('f')) {
    for (const [key,value] of encodePlaySettings(fallback)) {
      if (!recovered.get(key)) recovered.set(key,value)
    }
  }
  return decodePreset(recovered) ?? { ...fallback }
}

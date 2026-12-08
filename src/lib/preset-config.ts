import type { RatingScale } from './ratings'

export const layoutCodes = { g: '經典方格', r: '同心圓環', h: '蜂巢', p: '不規則多邊形', s: '隨機散佈' } as const
export type Layout = typeof layoutCodes[keyof typeof layoutCodes]
export const layouts = Object.values(layoutCodes)

export const playFlags = [
  'letters', 'reverse', 'mark', 'motion', 'memory', 'showTarget', 'showErrors', 'flashErrors', 'countdown'
] as const

export interface Preset extends Record<typeof playFlags[number], boolean> {
  id: string
  name: string
  layout: Layout
  count: number
  limit: number
  seconds: number
  ratings?: RatingScale
  speed?: number
  direction?: RotationDirection
  motionStyle?: MotionStyle
  waveDirection?: WaveDirection
  outline?: Outline
}
export const directions = {
  cw: '順時針', ccw: '逆時針', alternating: '相鄰圈反向',
  differential: '同向差速', reversing: '反向・不定時換向'
} as const
export type RotationDirection = keyof typeof directions
export const rotationDirectionsFor = (layout: Layout): RotationDirection[] =>
  layout === layoutCodes.r ? ['cw','ccw','alternating','differential','reversing'] : ['cw','ccw']
export const motionLabels = { rotate: '旋轉', drift: '漂移', scale: '縮放', wave: '波浪', shift: '間歇移位' } as const
export type MotionStyle = keyof typeof motionLabels
export const waveDirections = { vertical: '上下擺動', horizontal: '左右擺動', turning: '緩慢轉向' } as const
export type WaveDirection = keyof typeof waveDirections
export const defaultWaveDirection: WaveDirection = 'vertical'
export const outlineLabels = { square: '方形', circle: '圓形' } as const
export type Outline = keyof typeof outlineLabels

export function defaultMotionStyle(layout: Layout): MotionStyle {
  return layout === '隨機散佈' ? 'drift' : 'rotate'
}

export function motionStylesFor(layout: Layout): MotionStyle[] {
  return layout === layoutCodes.s ? ['drift', 'shift', 'scale', 'wave'] : ['rotate', 'scale', 'wave']
}

export function motionStyleFor(preset: Pick<Preset, 'layout' | 'motionStyle'>): MotionStyle {
  return preset.motionStyle ?? defaultMotionStyle(preset.layout)
}

export function normalizeStoredMotionStyle(value: unknown) {
  return value === 'horizontal' || value === 'vertical' ? 'scale' : value
}

export const defaultSpeed = 3
export const ringSpeed = 2
export const motionSpeeds = [0, 1, 2, 3, 4, 5]
export const selectableSpeeds = [0, 2, 5]
export function speedLabel(speed: number) {
  return (speed === 0 ? '0.5' : String(speed)) + ' / 5'
}
export const defaultDirection: RotationDirection = 'cw'

export const counts: Record<Layout, number[]> = {
  經典方格: [9, 16, 25, 36, 49],
  同心圓環: [13, 25, 37, 49, 61],
  蜂巢: [7, 19, 37, 61],
  不規則多邊形: [12, 20, 25, 30, 36, 42, 50],
  隨機散佈: [9, 16, 25, 36, 49]
}
export const memorySeconds = [3, 5, 10]
export const defaultMemorySeconds = 5
export const defaultLimit = 60
export const displayDefaults = { showTarget: true, showErrors: true, flashErrors: true, countdown: false, limit: defaultLimit }
const base: Preset = {
  ...displayDefaults, id: 'grid', name: '經典方格', layout: '經典方格', count: 25,
  letters: false, reverse: false, mark: false, showTarget: false, showErrors: false,
  motion: false, memory: false, seconds: defaultMemorySeconds
}
export const officialPresets = {
  g: base,
  r: { ...base, id: 'rings', name: '旋轉圓環', layout: '同心圓環', motion: true, speed: ringSpeed, direction: 'alternating' },
  h: { ...base, id: 'hex', name: '蜂巢排列', layout: '蜂巢', count: 19 },
  p: { ...base, id: 'poly', name: '不規則多邊形', layout: '不規則多邊形' },
  s: { ...base, id: 'scatter', name: '隨機散佈', layout: '隨機散佈', motion: true }
} satisfies Record<keyof typeof layoutCodes, Preset>

export const builtins: Preset[] = Object.values(officialPresets)
export const customPresetName = '自訂棋盤'

export function validPlaySettings(preset: Preset) {
  return layouts.includes(preset.layout) && counts[preset.layout].includes(preset.count)
    && (!preset.letters || preset.count <= 26) && memorySeconds.includes(preset.seconds)
    && Number.isInteger(preset.limit) && preset.limit >= 1 && preset.limit <= 3600
    && playFlags.every(flag => typeof preset[flag] === 'boolean')
    && (preset.speed === undefined || motionSpeeds.includes(preset.speed))
    && (preset.direction === undefined || Object.hasOwn(directions, preset.direction))
    && (preset.layout === layoutCodes.r || (preset.direction !== 'differential' && preset.direction !== 'reversing'))
    && (preset.motionStyle === undefined || motionStylesFor(preset.layout).includes(preset.motionStyle))
    && (preset.waveDirection === undefined || Object.hasOwn(waveDirections, preset.waveDirection))
    && (preset.outline === undefined || preset.outline === 'square' || (preset.outline === 'circle' && preset.layout === '不規則多邊形'))
}

import { defaultSpeed, type Preset } from './preset-config'

export type RatingScale = {
  tiers: { seconds: number; title: string }[]
  fallback: string
}

export const defaultRatings: RatingScale = {
  tiers: [
    { seconds: 10, title: '人類極限' },
    { seconds: 15, title: '毫無延遲' },
    { seconds: 20, title: '自帶雷達' },
    { seconds: 25, title: '行雲流水' },
    { seconds: 40, title: '初露鋒芒' },
    { seconds: 60, title: '步步為營' }
  ],
  fallback: '正在暖機'
}

export function validRatings(value: unknown): value is RatingScale {
  const scale = value as RatingScale | undefined
  const validTitle = (title: unknown): title is string =>
    typeof title === 'string' && title.trim().length > 0 && title.length <= 16
  return !!scale && validTitle(scale.fallback) &&
    Array.isArray(scale.tiers) && [3, defaultRatings.tiers.length].includes(scale.tiers.length) &&
    scale.tiers.every((tier, index, tiers) =>
      tier && validTitle(tier.title) && Number.isInteger(tier.seconds * 2) && tier.seconds > 0 &&
      tier.seconds <= 3600 && (index === 0 || tier.seconds > tiers[index - 1]?.seconds))
}

export function resolveRatings(scale?: RatingScale): RatingScale {
  if (!validRatings(scale)) return defaultRatings
  const legacy = [[25, '超乎常人'], [40, '眼明手快'], [60, '穩紮穩打']]
  if (scale.fallback === '步步到位' && scale.tiers.length === legacy.length &&
    scale.tiers.every((tier, i) => tier.seconds === legacy[i][0] && tier.title === legacy[i][1])) return defaultRatings
  return scale
}

export function ratingFor(ms: number, custom?: RatingScale) {
  const scale = resolveRatings(custom)
  return scale.tiers.find(tier => ms <= tier.seconds * 1000)?.title ?? scale.fallback
}

export function ratingRows(custom?: RatingScale) {
  const scale = resolveRatings(custom)
  const rows = scale.tiers.map((tier, index) => ({
    title: tier.title,
    time: index === 0 ? '≤ ' + tier.seconds : scale.tiers[index - 1].seconds + ' < t ≤ ' + tier.seconds
  }))
  return [...rows, { title: scale.fallback, time: '> ' + scale.tiers[scale.tiers.length - 1].seconds }]
}


const gridLimits: Record<number, number[]> = {
  9: [3,4,5,6.5,10,15], 16: [5.5,8,11,14,22,33], 36: [16,25,33,41,65,98], 49: [25,37,50,62,99,149]
}
const honeycombLimits: Record<number, number[]> = {
  7: [2,3,4,4.5,7,11], 19: [7,10,14,17,28,41], 37: [17,25,34,42,68,102], 61: [33,50,67,83,133,200]
}

export const ratingGridExponent = 1.35

export function suggestedRatingsV1(preset: Preset): RatingScale {
  const table = preset.layout === '經典方格' ? gridLimits : preset.layout === '蜂巢' ? honeycombLimits : undefined
  const limits = table?.[preset.count] ?? defaultRatings.tiers.map(tier => tier.seconds * (preset.count/25)**ratingGridExponent)
  const speed = preset.speed ?? defaultSpeed
  const motionFactor = preset.motion ? 1 + (preset.layout === '隨機散佈' ? .4 : .3)*(speed || .5)/defaultSpeed : 1
  const factor = motionFactor * (preset.reverse ? 1.1 : 1) * (preset.letters ? 1.2 : 1)
  return {
    fallback: defaultRatings.fallback,
    tiers: defaultRatings.tiers.map((tier,i) => ({ title:tier.title, seconds:Math.round(limits[i]*factor*2)/2 }))
  }
}

export const suggestedRatings = suggestedRatingsV1

export function ratingsFor(preset: Preset) {
  return preset.ratings ? resolveRatings(preset.ratings) : suggestedRatings(preset)
}

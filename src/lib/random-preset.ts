import {
  counts, defaultDirection, defaultSpeed, layoutCodes, layouts, motionStyleFor,
  motionStylesFor, officialPresets, ringSpeed, rotationDirectionsFor, type Preset
} from './preset-config'
import { officialRankedPresets } from './official-challenges'
import { comparisonKey } from './preset-codec'

function pick<T>(options: readonly T[]): T {
  return options[Math.floor(Math.random() * options.length)]
}

function mixPreset(base: Preset): Preset {
  const layout = pick(layouts)
  const allowedCounts = layout === layoutCodes.g ? counts[layout] : counts[layout].slice(1, -1)
  const count = pick(allowedCounts.filter(size => !base.letters || size <= 26))
  const motion = Math.random() < 0.5
  const baseStyle = motionStyleFor(base)
  let direction = base.direction ?? (layout === layoutCodes.r ? officialPresets.r.direction : undefined)
  if (direction && !rotationDirectionsFor(layout).includes(direction)) direction = defaultDirection

  return {
    ...base,
    id: 'random',
    name: '隨機・' + layout,
    layout,
    count,
    motion,
    speed: motion ? pick([ringSpeed, defaultSpeed]) : base.speed,
    motionStyle: motionStylesFor(layout).includes(baseStyle) ? baseStyle : undefined,
    direction,
    outline: layout === layoutCodes.p ? base.outline : undefined
  }
}

export function randomPreset(base: Preset, previous?: Preset | null): Preset {
  const previousKey = previous && comparisonKey(previous)
  const official = officialRankedPresets.filter(preset => comparisonKey(preset) !== previousKey)
  if (Math.random() >= .8) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const mixed = mixPreset(base)
      if (comparisonKey(mixed) !== previousKey) return mixed
    }
  }
  return {...pick(official),id:'random'}
}

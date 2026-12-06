import {
  counts, defaultDirection, defaultSpeed, layoutCodes, layouts, motionStyleFor,
  motionStylesFor, officialPresets, ringSpeed, type Preset
} from './preset-config'

function pick<T>(options: readonly T[]): T {
  return options[Math.floor(Math.random() * options.length)]
}

export function randomPreset(base: Preset): Preset {
  const layout = pick(layouts)
  const allowedCounts = layout === layoutCodes.g ? counts[layout] : counts[layout].slice(1, -1)
  const count = pick(allowedCounts.filter(size => !base.letters || size <= 26))
  const motion = Math.random() < 0.5
  const baseStyle = motionStyleFor(base)
  let direction = base.direction ?? (layout === layoutCodes.r ? officialPresets.r.direction : undefined)
  if (direction === 'alternating' && layout !== layoutCodes.r) direction = defaultDirection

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

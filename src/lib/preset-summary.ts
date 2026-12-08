import { defaultDirection, defaultSpeed, defaultWaveDirection, directions, motionLabels, motionStyleFor, speedLabel, waveDirections, type Preset } from './preset-config'

export function sizeLabel(preset: Preset) {
  if (preset.layout !== '經典方格') return preset.count+' 格'
  const size = Math.sqrt(preset.count)
  return `${size}×${size}`
}

export function motionSummary(preset: Preset) {
  if (!preset.motion) return '靜止'
  const style = motionStyleFor(preset)
  const label = style === 'rotate' ? directions[preset.direction ?? defaultDirection]
    : style === 'wave' ? `波浪・${waveDirections[preset.waveDirection ?? defaultWaveDirection]}` : motionLabels[style]
  return `${label} · ${speedLabel(preset.speed ?? defaultSpeed)}`
}

export function presetSetupLabel(preset: Preset) {
  return [
    sizeLabel(preset), preset.letters ? '字母' : '數字', preset.reverse ? '倒序' : '正序', motionSummary(preset),
    preset.layout === '不規則多邊形' ? (preset.outline === 'circle' ? '圓形外框' : '方形外框') : '',
    preset.countdown ? `限時 ${preset.limit} 秒` : '不限時',
    preset.memory ? `記憶 ${preset.seconds} 秒` : '',
    preset.mark ? '標記已找到的格子' : '',
    preset.showTarget ? '顯示下一個目標' : '',
    preset.flashErrors ? '誤點變色' : ''
  ].filter(Boolean).join(' · ')
}

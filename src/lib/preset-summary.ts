import { defaultDirection, defaultSpeed, defaultWaveDirection, directions, motionLabels, motionStyleFor, speedLabel, waveDirections, type Preset } from './preset-config'
import { staggeredReversalVersion } from './board-layout'
import { localLabel, translate } from './messages'
import type { Locale } from './locale'

export function sizeLabel(preset: Preset, locale: Locale = 'zh-Hant') {
  if (preset.layout !== '經典方格') return preset.count+translate(locale,'cells2')
  const size = Math.sqrt(preset.count)
  return `${size}×${size}`
}

export function motionSummary(preset: Preset, layoutVersion?: number, locale: Locale = 'zh-Hant') {
  if (!preset.motion) return translate(locale,'static')
  const style = motionStyleFor(preset)
  const direction = preset.direction ?? defaultDirection
  const label = style === 'rotate' ? (direction === 'reversing' && layoutVersion !== undefined && layoutVersion < staggeredReversalVersion
    ? '各圈同步換向' : directions[direction])
    : style === 'wave' ? `${translate(locale,'wave')}・${localLabel(waveDirections[preset.waveDirection ?? defaultWaveDirection],locale)}` : motionLabels[style]
  const speed = speedLabel(preset.speed ?? defaultSpeed)
  return `${localLabel(label,locale)} · ${locale === 'en' ? localLabel(speed,locale) : speed+'速'}`
}

const shortHomeMotionLabels: Record<string, string> = {
  [directions.alternating]: 'Opposing rings',
  [directions.differential]: 'Variable speeds',
  [directions.reversing]: 'Direction changes',
  轉向波浪: 'Turning wave',
  整盤旋轉: 'Board rotation',
  圓形外框旋轉: 'Circular rotation',
  間歇移位: 'Intermittent shifts',
}

export function homeMotionLabel(preset: Preset, feature: string | undefined, locale: Locale) {
  if (feature) return (locale === 'en' ? shortHomeMotionLabels[feature] : undefined) ?? localLabel(feature,locale)
  if (locale === 'en' && preset.motion && motionStyleFor(preset) === 'rotate' && preset.direction === 'alternating') {
    return `Opposite · ${localLabel(speedLabel(preset.speed ?? defaultSpeed),locale)}`
  }
  return motionSummary(preset,undefined,locale)
}

export function presetSetupLabel(preset: Preset, layoutVersion?: number, locale: Locale = 'zh-Hant') {
  if (locale === 'en') return [
    sizeLabel(preset,locale), preset.letters ? 'Letters' : 'Numbers', preset.reverse ? 'Descending' : 'Ascending', motionSummary(preset,layoutVersion,locale),
    preset.layout === '不規則多邊形' ? (preset.outline === 'circle' ? 'Circular outline' : 'Square outline') : '',
    preset.countdown ? `Time limit ${preset.limit} s` : 'No time limit',
    preset.memory ? `Memory preview ${preset.seconds} s` : '',
    preset.mark ? 'Mark found cells' : '',
    preset.showTarget ? 'Show next target' : '',
    preset.flashErrors ? 'Highlight mistakes' : ''
  ].filter(Boolean).join(' · ')
  return [
    sizeLabel(preset), preset.letters ? '字母' : '數字', preset.reverse ? '倒序' : '正序', motionSummary(preset,layoutVersion),
    preset.layout === '不規則多邊形' ? (preset.outline === 'circle' ? '圓形外框' : '方形外框') : '',
    preset.countdown ? `限時 ${preset.limit} 秒` : '不限時',
    preset.memory ? `記憶 ${preset.seconds} 秒` : '',
    preset.mark ? '標記已找到的格子' : '',
    preset.showTarget ? '顯示下一個目標' : '',
    preset.flashErrors ? '誤點變色' : ''
  ].filter(Boolean).join(' · ')
}

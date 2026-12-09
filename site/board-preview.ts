import { boardSize, sampleBoard } from '../src/lib/board-layout'
import type { Preset } from '../src/lib/preset-config'

export function boardPreview(preset: Preset) {
  const cells = sampleBoard(preset).map(cell => `
      <path d="${cell.path}" fill="var(--color-paper)" stroke="var(--color-ink)" stroke-width="1"/>
      <text x="${cell.center[0]}" y="${cell.center[1]}" text-anchor="middle" dominant-baseline="central" fill="var(--color-ink)" font-size="${cell.fontSize}">${cell.value}</text>`).join('')
  return `<svg viewBox="0 0 ${boardSize} ${boardSize}" role="img" aria-label="${preset.layout}數字棋盤預覽">${cells}</svg>`
}

import { boardPageFor } from './board-pages'
import { rankedChallenge, presetDisplayName } from './official-challenges'
import { localLabel, translate } from './messages'
import type { Locale } from './locale'
import type { Layout, Preset } from './preset-config'

const challengeTitles: Record<string,string> = {
  grid:'Classic Grid I', 'g-hard':'Classic Grid II', 'g-expert':'Classic Grid III', 'g-variant':'Wave Grid',
  rings:'Concentric Rings I', 'r-hard':'Concentric Rings II', 'r-variant':'Variable-Speed Rings',
  'r-expert':'Reversing Rings', hex:'Honeycomb I', 'h-hard':'Honeycomb II', 'h-expert':'Spinning Honeycomb',
  poly:'Polygon Grid I', 'p-hard':'Polygon Grid II', 'p-expert':'Polygon Grid III', 'p-variant':'Polygon Turntable',
  scatter:'Scatter Drift I', 's-hard':'Scatter Drift II', 's-expert':'Make Way'
}

export function localizedChallengeTitle(challenge: {key: string; title: string; preset: Preset}, locale: Locale) {
  if (locale === 'zh-Hant') return challenge.title
  const name = challengeTitles[challenge.preset.id] ?? challenge.title
  return challenge.key === 'r-expert@1' ? name+' (legacy)' : name
}

export function localizedPresetName(preset: Preset, locale: Locale, layoutVersion?: number) {
  if (locale === 'zh-Hant') return presetDisplayName(preset,layoutVersion)
  const official = rankedChallenge(preset)
  if (official && (official.preset.name === preset.name || official.title === preset.name)) {
    return localizedChallengeTitle(rankedChallenge(preset,layoutVersion) ?? official,locale)
  }
  if (preset.id === 'random' || preset.name.startsWith('隨機・')) return 'Random · '+localLabel(preset.layout,locale)
  return preset.name === '自訂棋盤' ? translate(locale,'customBoard') : preset.name
}

const descriptions: Record<Layout,{title: string; heading: string; description: string; detail: string}> = {
  經典方格: {
    title:'Classic Schulte Table', heading:'Find the numbers from 1 to 25',
    description:'Play the classic 5×5 Schulte Table online. Find 1 through 25 in order, choose a grid from 3×3 to 7×7, or make an A4 worksheet.',
    detail:'The numbers are shuffled at the start of each round. Try 3×3 to learn the sequence, then move to 5×5 or 7×7. Remembering where the next one or two numbers are can save a scan.'
  },
  同心圓環: {
    title:'Rotating Ring Schulte Table', heading:'Follow the numbers around each ring',
    description:'Find numbers on concentric rings with 13 to 61 cells. Adjacent rings turn in opposite directions by default.',
    detail:'The center stays still while the sectors around it rotate. Adjacent rings turn in opposite directions in the default setup. Try keeping track of which ring contains the next number.'
  },
  蜂巢: {
    title:'Honeycomb Schulte Table', heading:'Scan along the hexagons',
    description:'Play a Schulte Table made of interlocking hexagons. Choose 7, 19, 37, or 61 cells.',
    detail:'The six-sided cells meet along diagonal lines. Start with 19 cells and scan from the outside in, or try 37 or 61 cells to extend the same search pattern.'
  },
  不規則多邊形: {
    title:'Voronoi Schulte Table', heading:'Follow the changing polygon shapes',
    description:'Play a Schulte Table with 12 to 50 irregular Voronoi cells inside a square or circular outline.',
    detail:'A Voronoi partition divides the board into adjoining polygons with different shapes. Choose a square or circular outline in Custom Settings, and use corners or long edges to remember locations.'
  },
  隨機散佈: {
    title:'Random Scatter Schulte Table', heading:'Find targets in scattered circles',
    description:'Find the numbers in non-overlapping circles. Choose 9 to 49 cells and try the default gentle drift.',
    detail:'Each number sits inside a separate circle, with open space between circles. The default board drifts slowly. Scan one area at a time, then follow the next number as it moves.'
  }
}

export function localizedBoardPage(layout: Layout, locale: Locale) {
  const page = boardPageFor(layout)
  return page && locale === 'en' ? {...page,...descriptions[layout]} : page
}

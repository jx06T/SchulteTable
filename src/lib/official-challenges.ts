import { comparisonKey } from './preset-codec'
import { staggeredReversalVersion } from './board-layout'
import { defaultDirection, defaultSpeed, defaultWaveDirection, directions, layoutCodes, motionStyleFor, officialPresets, type Layout, type Preset } from './preset-config'

export const topTenAchievementMinimum = 15
export const difficultyNames = { easy:'簡單', hard:'困難', expert:'超難' } as const
const tierSuffix = { easy:'初階', hard:'中階', expert:'高階' } as const
const stageNames = { g:'經典方格', r:'同心圓環', h:'蜂巢', p:'多邊形', s:'隨機漫遊' } as const
export type Difficulty = keyof typeof difficultyNames
export const homeCategories = { ...difficultyNames,custom:'自訂' } as const
export type HomeCategory = keyof typeof homeCategories
type Challenge = { key: string; preset: Preset; difficulty: Difficulty; title: string; feature?: string }
type BoardCode = keyof typeof layoutCodes
type Mode = { title?: string; feature: string; previousTitle?: string }

function challenge(code: BoardCode, kind: Difficulty | 'variant', settings: Partial<Preset> = {}, mode?: Mode, tier?: Difficulty, version = 1): Challenge {
  const base = officialPresets[code]
  const difficulty = kind === 'variant' ? tier ?? 'hard' : kind
  return {
    key:`${code}-${kind}@${version}`, difficulty, title:mode?.title ?? stageNames[code]+tierSuffix[difficulty], feature:mode?.feature,
    // Retain the stored preset name used by existing settings links and local records.
    preset: kind === 'easy' ? base : {
      ...base, ...settings, id:`${code}-${kind}`, name:`${base.name}・${mode?.previousTitle ?? mode?.title ?? difficultyNames[difficulty]}`
    }
  }
}

export const officialChallenges = [
  challenge('g','easy'),
  challenge('g','hard',{count:36}),
  challenge('g','expert',{count:49}),
  challenge('g','variant',{motion:true,motionStyle:'wave',waveDirection:'turning',speed:2},{title:'波浪方格',feature:'轉向波浪'},'easy'),
  challenge('r','easy'),
  challenge('r','hard',{count:37},{previousTitle:'反向巡圈',feature:directions.alternating}),
  challenge('r','variant',{count:37,direction:'differential'},{title:'差速圓環',previousTitle:'同向追環',feature:directions.differential},'hard'),
  challenge('r','expert',{count:37,direction:'reversing'},{title:'換向圓環',previousTitle:'變向追環',feature:directions.reversing},'expert',2),
  challenge('h','easy'),
  challenge('h','hard',{count:37}),
  challenge('h','expert',{count:37,motion:true,speed:2},{title:'蜂巢飛輪',feature:'整盤旋轉'}),
  challenge('p','easy'),
  challenge('p','hard',{count:36}),
  challenge('p','expert',{count:42}),
  challenge('p','variant',{outline:'circle',motion:true,speed:2},{title:'多邊形轉盤',previousTitle:'圓盤拼圖',feature:'圓形外框旋轉'},'expert'),
  challenge('s','easy',{}, {feature:'漂移'}),
  challenge('s','hard',{count:36},{previousTitle:'隨機漫遊進階',feature:'漂移'}),
  challenge('s','expert',{count:36,motionStyle:'shift',speed:5},{title:'借過一下',feature:'間歇移位'},'expert',3)
]

export const officialRankedPresets = officialChallenges.map(({ preset }) => preset)
export const officialByPresetId = new Map(officialChallenges.map(entry => [entry.preset.id,entry]))

export function challengesFor(layout: Layout) {
  return officialChallenges.filter(challenge => challenge.preset.layout === layout)
}

function challengeDistance(current: Preset, official: Preset) {
  const size = Math.abs(current.count - official.count) / Math.max(current.count,official.count)
  const outline = Number((current.outline ?? 'square') !== (official.outline ?? 'square')) * .4
  const currentStyle = current.motion ? motionStyleFor(current) : undefined
  const officialStyle = official.motion ? motionStyleFor(official) : undefined
  if (currentStyle !== officialStyle) return size + outline + .35
  if (currentStyle === undefined) return size + outline
  const speed = Math.abs((current.speed ?? defaultSpeed) - (official.speed ?? defaultSpeed)) * .035
  const direction = currentStyle === 'rotate' && (current.direction ?? defaultDirection) !== (official.direction ?? defaultDirection)
    || currentStyle === 'wave' && (current.waveDirection ?? defaultWaveDirection) !== (official.waveDirection ?? defaultWaveDirection)
  return size + outline + speed + (direction ? .12 : 0)
}

export function similarChallenge(preset: Preset) {
  return challengesFor(preset.layout)
    .map(challenge => ({challenge,distance:challengeDistance(preset,challenge.preset)}))
    .sort((a,b) => a.distance - b.distance)[0]?.challenge
}

export function homePresets(difficulty: Difficulty) {
  return officialChallenges.filter(challenge => challenge.difficulty === difficulty).map(challenge => challenge.preset)
}

function rankingKey(preset: Preset) {
  return comparisonKey({...preset,showTarget:false,flashErrors:false,countdown:false})
}

const byRules = new Map(officialChallenges.map(challenge => [rankingKey(challenge.preset),challenge]))
const previousReversal = {
  ...officialChallenges.find(entry => entry.preset.id === 'r-expert')!,
  key:'r-expert@1', title:'換向圓環（舊版）', feature:'各圈同步換向'
}

export function rankedChallenge(preset: Preset, layoutVersion?: number) {
  const match = byRules.get(rankingKey(preset))
  if (match?.preset.id === 's-expert' && layoutVersion !== undefined && layoutVersion < 7) return undefined
  if (match?.preset.id === 'r-expert' && layoutVersion !== undefined && layoutVersion < staggeredReversalVersion) return previousReversal
  return match
}

export const rankedBoards = new Map(officialChallenges.map(challenge => [challenge.key,challenge]))

export function rankedBoardForKey(key: string) {
  return key === previousReversal.key ? previousReversal : rankedBoards.get(key)
}

export function presetDisplayName(preset: Preset, layoutVersion?: number) {
  const official = rankedChallenge(preset)
  if (!official || (official.preset.name !== preset.name && official.title !== preset.name)) return preset.name
  return rankedChallenge(preset,layoutVersion)?.title ?? official.title
}

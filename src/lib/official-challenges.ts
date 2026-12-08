import { comparisonKey } from './preset-codec'
import { layoutCodes, officialPresets, type Layout, type Preset } from './preset-config'

export const rankedSampleMinimum = 30
export const difficultyNames = { easy:'簡單', hard:'困難', expert:'超難' } as const
const tierSuffix = { easy:'初階', hard:'中階', expert:'高階' } as const
export type Difficulty = keyof typeof difficultyNames
export const homeCategories = { ...difficultyNames,custom:'自訂' } as const
export type HomeCategory = keyof typeof homeCategories
type Challenge = { key: string; preset: Preset; difficulty: Difficulty; title: string; feature?: string }
type BoardCode = keyof typeof layoutCodes
type Mode = { title: string; feature: string }

function challenge(code: BoardCode, kind: Difficulty | 'variant', settings: Partial<Preset> = {}, mode?: Mode, tier?: Difficulty, version = 1): Challenge {
  const base = officialPresets[code]
  const difficulty = kind === 'variant' ? tier ?? 'hard' : kind
  const name = code === 'p' ? '多邊形' : base.name
  return {
    key:`${code}-${kind}@${version}`, difficulty, title:mode?.title ?? name+tierSuffix[difficulty], feature:mode?.feature,
    preset: kind === 'easy' ? base : {
      ...base, ...settings, id:`${code}-${kind}`, name:`${base.name}・${mode?.title ?? difficultyNames[difficulty]}`
    }
  }
}

export const officialChallenges = [
  challenge('g','easy'),
  challenge('g','hard',{count:36}),
  challenge('g','expert',{count:49}),
  challenge('g','variant',{motion:true,motionStyle:'wave',waveDirection:'turning',speed:2},{title:'波浪方格',feature:'轉向波浪'},'hard'),
  challenge('r','easy'),
  challenge('r','hard',{count:37},{title:'反向巡圈',feature:'相鄰圈反向'}),
  challenge('r','variant',{count:37,direction:'differential'},{title:'同向追環',feature:'同向差速'},'hard'),
  challenge('r','expert',{count:37,direction:'reversing'},{title:'變向追環',feature:'不定時換向'}),
  challenge('h','easy'),
  challenge('h','hard',{count:37}),
  challenge('h','expert',{count:37,motion:true,speed:2},{title:'蜂巢飛輪',feature:'整盤旋轉'}),
  challenge('p','easy'),
  challenge('p','hard',{count:36}),
  challenge('p','expert',{count:42}),
  challenge('p','variant',{outline:'circle',motion:true,speed:2},{title:'圓盤拼圖',feature:'圓形外框旋轉'},'expert'),
  challenge('s','easy',{}, {title:'隨機漫遊初階',feature:'漂移'}),
  challenge('s','hard',{count:36},{title:'隨機漫遊進階',feature:'漂移'}),
  challenge('s','expert',{count:36,motionStyle:'shift',speed:5},{title:'借過一下',feature:'間歇移位'},'expert',2)
]

export const officialRankedPresets = officialChallenges.map(({ preset }) => preset)
export const officialByPresetId = new Map(officialChallenges.map(entry => [entry.preset.id,entry]))

export function challengesFor(layout: Layout) {
  return officialChallenges.filter(challenge => challenge.preset.layout === layout)
}

export function homePresets(difficulty: Difficulty) {
  return officialChallenges.filter(challenge => challenge.difficulty === difficulty).map(challenge => challenge.preset)
}

function rankingKey(preset: Preset) {
  return comparisonKey({...preset,showTarget:false,flashErrors:false,countdown:false})
}

const byRules = new Map(officialChallenges.map(challenge => [rankingKey(challenge.preset),challenge]))
export function rankedChallenge(preset: Preset, layoutVersion?: number) {
  const match = byRules.get(rankingKey(preset))
  return match?.preset.id === legacyShift.preset.id && layoutVersion !== undefined && layoutVersion < 6 ? legacyShift : match
}

export const rankedBoards = new Map(officialChallenges.map(challenge => [challenge.key,challenge]))
const legacyShift = challenge('s','expert',{count:36,motionStyle:'shift',speed:5},{title:'借過一下（舊版）',feature:'間歇移位舊版'})
export const rankedBoardForKey = (key: string) => rankedBoards.get(key) ?? (key === legacyShift.key ? legacyShift : undefined)

export function leaderboardChallengesFor(layout: Layout) {
  const entries = challengesFor(layout)
  return layout === layoutCodes.s ? [...entries,legacyShift] : entries
}

export function presetDisplayName(preset: Preset) {
  const official = rankedChallenge(preset)
  return official?.preset.name === preset.name ? official.title : preset.name
}

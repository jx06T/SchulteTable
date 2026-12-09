import { decodePreset, encodePreset, recoverSharedPreset } from './preset-codec'
import { defaultDirection, defaultSpeed, defaultWaveDirection, motionStyleFor, validPlaySettings, type Preset } from './preset-config'
import type { RoundBoard, RoundPreview } from './round'
import { isLayoutVersion } from './board-layout'
import { ratingFor, ratingsFor, suggestedRatingsV1, validRatings } from './ratings'
import { presetDisplayName } from './official-challenges'
import { localizedPresetName } from './localized-game'
import { localizedPath, type Locale } from './locale'

export type SharedResult = {
  game: Preset; status: 'c' | 'a' | 't'; tenths: number; found: number; nickname?: string
  elapsed?: number; errors?: number; board?: RoundBoard; title?: string
}
export const storedShareId = /^r-[0-9a-f]{32}$/

export function publicNickname(value: string) {
  return value.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,24)
}

export function sharedResultFromRound(result: RoundPreview): SharedResult | null {
  const status = result.record ? 'c' : result.abandoned ? 'a' : result.expired ? 't' : null
  const tenths = Math.floor(result.elapsed/100)
  if (!status || !Number.isSafeInteger(tenths) || tenths < 0) return null
  const found = status === 'c' ? result.game.count : result.found ?? 0
  const board = result.record ?? result.board
  const game = {...result.game,name:presetDisplayName(result.game,board?.layoutVersion)}
  return { game, status, tenths, found, elapsed:result.elapsed, errors:result.errors ?? 0, board }
}

type FrozenPreset = Omit<Preset,'id'>
type StoredScore = Omit<SharedResult,'game'|'tenths'> & ({ version:1; settings:string } | {version:2;settings:FrozenPreset})

// These are the settings the five v1 D1 short codes referred to at release.
const legacyGrid: Preset = {
  id:'shared',name:'經典方格',layout:'經典方格',count:25,limit:60,seconds:5,
  speed:3,direction:'cw',motionStyle:'rotate',waveDirection:'vertical',outline:'square',
  letters:false,reverse:false,mark:false,motion:false,memory:false,showTarget:false,showErrors:false,flashErrors:true,countdown:false
}
const legacyPresets = {
  g:legacyGrid,
  r:{...legacyGrid,name:'旋轉圓環',layout:'同心圓環',motion:true,speed:2,direction:'alternating'},
  h:{...legacyGrid,name:'蜂巢排列',layout:'蜂巢',count:19},
  p:{...legacyGrid,name:'不規則多邊形',layout:'不規則多邊形'},
  s:{...legacyGrid,name:'隨機散佈',layout:'隨機散佈',motion:true,motionStyle:'drift'}
} satisfies Record<string,Preset>

function legacySettings(source: string) {
  const params = new URLSearchParams(source)
  const code = params.get('p')
  const preset = params.get('v') === '2' && code && Object.hasOwn(legacyPresets,code)
    ? legacyPresets[code as keyof typeof legacyPresets] : decodePreset(params)
  return preset && {...preset,ratings:preset.ratings ?? suggestedRatingsV1(preset)}
}

function snapshot(game: Preset): FrozenPreset {
  return {
    name:game.name,layout:game.layout,count:game.count,limit:game.limit,seconds:game.seconds,
    letters:game.letters,reverse:game.reverse,mark:game.mark,motion:game.motion,memory:game.memory,
    showTarget:game.showTarget,showErrors:game.showErrors,flashErrors:game.flashErrors,countdown:game.countdown,
    speed:game.speed ?? defaultSpeed,direction:game.direction ?? defaultDirection,motionStyle:motionStyleFor(game),
    waveDirection:game.waveDirection ?? defaultWaveDirection,outline:game.outline ?? 'square',
    ratings:ratingsFor(game)
  }
}

export function shareRating(score: SharedResult) {
  return score.title ?? (score.status === 'a' ? '下次再戰'
    : score.status === 't' ? '時間到' : ratingFor(score.elapsed ?? score.tenths*100,ratingsFor(score.game)))
}

export function sharePayload(score: SharedResult): StoredScore {
  const { board } = score
  return {
    version:2, settings:snapshot(score.game), status:score.status, elapsed:score.elapsed ?? score.tenths*100,
    found:score.found, nickname:publicNickname(score.nickname ?? ''), errors:score.errors, title:shareRating(score),
    ...(board && { board:{seed:board.seed,layoutVersion:board.layoutVersion ?? 1,values:board.values} })
  }
}

export function readSharePayload(value: unknown): SharedResult | null {
  if (!value || typeof value !== 'object') return null
  const {version,settings,status,elapsed,found,nickname,errors,board,title} = value as StoredScore
  if (typeof nickname !== 'string'
    || (status !== 'c' && status !== 't' && status !== 'a') || typeof elapsed !== 'number' || elapsed < 0
    || !Number.isSafeInteger(Math.floor(elapsed)) || !Number.isSafeInteger(errors) || (errors ?? -1) < 0) return null
  let game: Preset | null = null
  if (version === 1 && typeof settings === 'string' && settings.length <= 2048) game = legacySettings(settings)
  if (version === 2 && settings && typeof settings === 'object' && typeof settings.name === 'string'
    && !!settings.name.trim() && settings.name.length <= 32 && validRatings(settings.ratings)) {
    const preset: Preset = {...settings,id:'shared'}
    if (validPlaySettings(preset)) game = preset
  }
  if (!game || !Number.isInteger(found) || found < 0 || found > game.count || (status === 'c') !== (found === game.count)) return null
  if (version === 2 && (!board || typeof title !== 'string' || !title.trim() || title.length > 16
    || !validShareTiming(game,status,elapsed))) return null
  if (board !== undefined && (!board || typeof board !== 'object' || !Number.isInteger(board.seed) || board.seed < 0 || board.seed > 0xffffffff || !isLayoutVersion(board.layoutVersion)
    || !Array.isArray(board.values) || board.values.length !== game.count || new Set(board.values).size !== game.count
    || !board.values.every(n => Number.isInteger(n) && n >= 1 && n <= game.count))) return null
  return { game,status,elapsed,tenths:Math.floor(elapsed/100),found,nickname:publicNickname(nickname),errors,board,
    title:version === 2 ? title : undefined }
}

export function validShareTiming(game: Preset, status: SharedResult['status'], elapsed: number) {
  if (status === 't') return game.countdown && elapsed === game.limit*1000
  return !game.countdown || elapsed <= game.limit*1000
}

export function parseSharePayload(payload: string) {
  try { return readSharePayload(JSON.parse(payload)) } catch { return null }
}

export function sharedResultUrl(result: SharedResult, origin: string, locale: Locale = 'zh-Hant') {
  const progress = result.status === 'c' ? '' : '-'+result.found.toString(36)
  const url = new URL(localizedPath(`/share/${result.status}${result.tenths.toString(36)}${progress}`,locale),origin)
  url.search = encodePreset(result.game).toString()
  if (result.nickname) url.searchParams.set('by',publicNickname(result.nickname))
  return url.href
}

function readScore(path: string): { status: SharedResult['status']; tenths: number; found?: number } | null {
  const parts = /^\/share\/([cat])([0-9a-z]{1,11})(?:-([0-9a-z]{1,2}))?$/.exec(path)
  if (!parts) return null
  const [,status,time,progress] = parts
  const tenths = Number.parseInt(time,36)
  if (!Number.isSafeInteger(tenths)) return null
  if (status === 'c') return progress === undefined ? { status, tenths } : null
  const found = Number.parseInt(progress ?? '',36)
  if ((status !== 'a' && status !== 't') || !Number.isInteger(found)) return null
  return { status, tenths, found }
}

export function readSharedResult(url: URL): { result: SharedResult } | { settings: URLSearchParams; preset: Preset | null; recovered: boolean } | null {
  if (!/^\/share\/[A-Za-z0-9-]{1,32}$/.test(url.pathname)) return null
  const score = readScore(url.pathname)
  const settings = url.search.length <= 2048 ? url.searchParams : new URLSearchParams()
  const game = decodePreset(settings)
  if (score && game && (score.found === undefined || score.found < game.count)) {
    return { result:{ ...score, game, found:score.found ?? game.count, nickname:publicNickname(settings.get('by') ?? '') } }
  }
  const fallback = game ?? recoverSharedPreset(settings)
  if (score || fallback) return { settings, preset:fallback, recovered:!game }
  return null
}

export function sharedResultTitle(result: SharedResult, locale: Locale = 'zh-Hant') {
  if (locale === 'en') {
    const time = result.status === 'c' ? `${(result.tenths/10).toFixed(1)} s` : `${result.found}/${result.game.count} found`
    return [result.nickname,localizedPresetName(result.game,locale,result.board?.layoutVersion),time,'Schulte Table'].filter(Boolean).join(' · ')
  }
  const score = result.status === 'c' ? `${(result.tenths/10).toFixed(1)} 秒` : `找到 ${result.found}／${result.game.count} 格`
  return [result.nickname,result.game.name,score,'Schulte Table'].filter(Boolean).join(' · ')
}

export function sharedResultText(result: SharedResult, locale: Locale = 'zh-Hant') {
  if (locale === 'en') {
    const board = localizedPresetName(result.game,locale,result.board?.layoutVersion)
    const player = result.nickname || 'I'
    const seconds = (result.tenths/10).toFixed(1)
    if (result.status === 'c') return `${player} finished ${board} on Schulte Table in ${seconds} seconds!`
    return `${player} found ${result.found} of ${result.game.count} cells on ${board} in ${seconds} seconds.`
  }
  const challenge = `Schulte Table 的「${result.game.name}」挑戰`
  const seconds = (result.tenths/10).toFixed(1)
  const player = result.nickname || '我'
  if (result.status === 'c') return `${player}在 ${challenge}中，以 ${seconds} 秒完成 ${result.game.count} 格！`
  const progress = `${result.found}／${result.game.count} 格`
  if (result.status === 't') return `${player}在 ${challenge}中，於 ${seconds} 秒內找到 ${progress}。`
  return `${player}在 ${challenge}中，玩了 ${seconds} 秒，找到 ${progress}。`
}

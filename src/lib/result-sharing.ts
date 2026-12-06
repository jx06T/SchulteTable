import { decodePreset, encodePreset, recoverSharedPreset } from './preset-codec'
import type { Preset } from './preset-config'
import type { RoundPreview } from './round'

type SharedResult = { game: Preset; status: 'c' | 'a' | 't'; tenths: number; found: number }

export function sharedResultFromRound(result: RoundPreview): SharedResult | null {
  const status = result.record ? 'c' : result.abandoned ? 'a' : result.expired ? 't' : null
  const tenths = Math.floor(result.elapsed/100)
  if (!status || !Number.isSafeInteger(tenths) || tenths < 0) return null
  const found = status === 'c' ? result.game.count : result.found ?? 0
  return { game:result.game, status, tenths, found }
}

export function sharedResultUrl(result: SharedResult, origin: string) {
  const progress = result.status === 'c' ? '' : '-'+result.found.toString(36)
  const url = new URL(`/share/${result.status}${result.tenths.toString(36)}${progress}`,origin)
  url.search = encodePreset(result.game).toString()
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
    return { result:{ ...score, game, found:score.found ?? game.count } }
  }
  const fallback = game ?? recoverSharedPreset(settings)
  if (score || fallback) return { settings, preset:fallback, recovered:!game }
  return null
}

export function sharedResultTitle(result: SharedResult) {
  const score = result.status === 'c' ? `${(result.tenths/10).toFixed(1)} 秒` : `找到 ${result.found}／${result.game.count} 格`
  return `${result.game.name} · ${score} · Schulte Table`
}

export function sharedResultText(result: SharedResult) {
  const challenge = `Schulte Table 的「${result.game.name}」挑戰`
  const seconds = (result.tenths/10).toFixed(1)
  if (result.status === 'c') return `我在 ${challenge}中，以 ${seconds} 秒完成 ${result.game.count} 格！`
  const progress = `${result.found}／${result.game.count} 格`
  if (result.status === 't') return `我在 ${challenge}中，於 ${seconds} 秒內找到 ${progress}。`
  return `我在 ${challenge}中，玩了 ${seconds} 秒，找到 ${progress}。`
}

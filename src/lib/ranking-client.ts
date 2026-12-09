import type { ActiveRound } from './active-round'
import { isLayoutVersion } from './board-layout'
import { rankedChallenge } from './official-challenges'
import { encodePreset } from './preset-codec'
import type { Preset } from './preset-config'
import { maxRankedDuration, maxRankedPicks, rankedRoundId, type LeaderboardBests, type Ranking, type RankingSummary, type RankStatus, type RankSubmission } from './ranking'
import type { CompletedRound } from './round'

const outboxPrefix = 'schulte:ranking:outbox:'
export const receiptPrefix = 'schulte:ranking:receipt:'
type PendingRound = { id: string; expiresAt: number; submission: RankSubmission }
type Receipt = { id: string; status: RankStatus }
const queue = new Map<string,PendingRound>()
const receipts = new Map<string,Receipt>()
let flushing: Promise<void> | undefined

function post(path: string, body: unknown, signal: AbortSignal) {
  return fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal})
}

export async function getRankedTicket(run: ActiveRound, game: Preset, nickname: string) {
  const board = rankedChallenge(game)
  if (!board || !navigator.onLine) return undefined
  try {
    const signal = AbortSignal.timeout(2500)
    const request = async () => {
      const response = await post('/api/ranked-rounds',{settings:encodePreset(game).toString(),requestKey:run.id,nickname},signal)
      if (!response.ok) return undefined
      const ticket = await response.json()
      if (typeof ticket?.id !== 'string' || !rankedRoundId.test(ticket.id)
        || !Number.isInteger(ticket.seed) || ticket.seed < 0 || ticket.seed > 0xffffffff
        || !isLayoutVersion(ticket.layoutVersion) || !Number.isSafeInteger(ticket.expiresAt)) return undefined
      const issuedBoard = rankedChallenge(game,ticket.layoutVersion)
      if (!issuedBoard || ticket.boardKey !== issuedBoard.key) return undefined
      return {id:ticket.id,boardKey:issuedBoard.key,seed:ticket.seed,layoutVersion:ticket.layoutVersion,expiresAt:ticket.expiresAt}
    }
    // Serialize initial cookie issuance across new tabs on the same origin.
    return navigator.locks ? await navigator.locks.request('schulte-ranked-open',{signal},request) : await request()
  } catch { return undefined }
}

function writeReceipt(localId: string, id: string, status: RankStatus) {
  const receipt = {id,status}
  receipts.set(localId,receipt)
  try { localStorage.setItem(receiptPrefix+localId,JSON.stringify(receipt)) } catch { /* Keep the tab receipt. */ }
}

export function readRankReceipt(localId: string): Receipt | undefined {
  try {
    const receipt = JSON.parse(localStorage.getItem(receiptPrefix+localId) ?? 'null') as Receipt | null
    if (receipt && rankedRoundId.test(receipt.id)) return receipt
  } catch { /* Use the tab receipt. */ }
  return receipts.get(localId)
}

export function queueRankedRound(round: CompletedRound, ticket: NonNullable<ActiveRound['ranked']>) {
  const id = round.id
  if (round.picks.length > maxRankedPicks || round.elapsed > maxRankedDuration || round.picks.some(pick => pick.index === undefined)) {
    writeReceipt(id,ticket.id,'rejected')
    return
  }
  const item: PendingRound = {id:ticket.id,expiresAt:ticket.expiresAt,submission:{
    elapsed:Math.floor(round.elapsed),picks:round.picks.map(pick => [pick.index!,Math.floor(pick.ms)])
  }}
  queue.set(id,item)
  try { localStorage.setItem(outboxPrefix+id,JSON.stringify(item)) } catch { /* Retry while the tab is open. */ }
  writeReceipt(id,ticket.id,'pending')
}

function pendingRounds() {
  const pending = new Map(queue)
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(outboxPrefix)) continue
      try {
        const item = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingRound | null
        if (item && rankedRoundId.test(item.id) && Number.isSafeInteger(item.expiresAt) && Array.isArray(item.submission?.picks)) {
          pending.set(key.slice(outboxPrefix.length),item)
        }
      } catch { /* Ignore damaged entries independently. */ }
    }
  } catch { /* Use the tab queue. */ }
  return pending
}

export function flushRankedRounds(onUpdate: () => void) {
  if (flushing) return flushing
  async function flush() {
    for (const [localId,item] of pendingRounds()) {
      let status: RankStatus
      try {
        if (!navigator.onLine) {
          if (Date.now() <= item.expiresAt) continue
          status = 'expired'
        } else {
          const response = await post('/api/ranked-rounds/'+item.id+'/finish',item.submission,AbortSignal.timeout(8000))
          if (response.ok) {
            const data = await response.json()
            if (!['accepted','review','rejected'].includes(data.status)) continue
            status = data.status
          } else if (response.status === 410) status = 'expired'
          else if (response.status === 404 && Date.now() > item.expiresAt) status = 'expired'
          else if ([400,404,409,422].includes(response.status)) status = 'rejected'
          else break
        }
      } catch { break }
      writeReceipt(localId,item.id,status)
      queue.delete(localId)
      try { localStorage.removeItem(outboxPrefix+localId) } catch { /* An identical retry is safe. */ }
      onUpdate()
    }
  }
  async function drain() {
    if (navigator.locks) await navigator.locks.request('schulte-ranked-outbox',flush)
    else await flush()
  }
  flushing = drain().finally(() => { flushing = undefined })
  return flushing
}

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path,{signal})
  if (!response.ok) throw new Error('Ranking request failed')
  return response.json()
}

export const readRanking = (key: string, signal: AbortSignal) => read<Ranking>('/api/leaderboards/'+key,signal)
export const readRankingSummary = (signal: AbortSignal) => read<RankingSummary>('/api/leaderboards',signal)
export const readLeaderboardBests = (signal: AbortSignal, board?: string) =>
  read<LeaderboardBests>('/api/leaderboards/best'+(board ? '?'+new URLSearchParams({board}) : ''),signal)
export const readRankStatus = (id: string, signal: AbortSignal) => read<{ status: RankStatus }>('/api/ranked-rounds/'+id,signal)

export async function syncRankingNickname(nickname: string) {
  try {
    return (await post('/api/ranked-player',{nickname},AbortSignal.timeout(5000))).ok
  } catch { return false }
}

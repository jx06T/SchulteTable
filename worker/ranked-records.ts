import { rankedBoardForKey, rankedBoards, rankedChallenge, topTenAchievementMinimum } from '../src/lib/official-challenges'
import { currentLayoutVersion, randomSeed, shuffledValues } from '../src/lib/board-layout'
import { decodePreset } from '../src/lib/preset-codec'
import { publicNickname } from '../src/lib/result-sharing'
import {
  maxRankedDuration, maxRankedPicks, openingDuration, rankWindowMs, timeToPassCutoff,
  type PersonalStanding, type RankStatus, type RankTicket, type Standing
} from '../src/lib/ranking'
import { allowWrite, isJson, methodNotAllowed, privateJson, randomId, readJson, sameOrigin, sha256 } from './http'

type Player = { id: string; nickname: string; top_ten_at: number | null }
type Round = {
  id: string; board_key: string; seed: number; layout_version: RankTicket['layoutVersion']
  time_limit_ms: number; opened_at: number; expires_at: number
  status: 'open' | 'accepted' | 'review' | 'revoked'; submission_hash: string | null
}
type PersonalRow = { board_key: string; score_ds: number; round_id: string; count: number; rank: number; slower: number; cutoff: number | null }
type LeaderRow = Standing & { is_personal: number }

const loopback = (url: URL) => ['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.protocol === 'http:'
const cookieName = (url: URL) => loopback(url) ? 'schulte-dev-player' : '__Host-schulte-player'
const tokenPattern = /^[0-9a-f]{64}$/

async function readPlayer(request: Request, url: URL, db: D1Database) {
  const prefix = cookieName(url)+'='
  const token = request.headers.get('Cookie')?.split(';').map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(prefix))?.slice(prefix.length)
  if (!token || !tokenPattern.test(token)) return null
  return db.prepare('SELECT id,nickname,top_ten_at FROM players WHERE token_hash = ?').bind(await sha256(token)).first<Player>()
}

async function openRound(request: Request, url: URL, db: D1Database, body: Record<string,unknown>) {
  const { settings, requestKey, nickname } = body
  if (typeof settings !== 'string' || settings.length > 2048 || typeof requestKey !== 'string'
    || !/^[a-zA-Z0-9-]{16,64}$/.test(requestKey)) return privateJson({error:'invalid_settings'},400)
  const preset = decodePreset(new URLSearchParams(settings))
  const board = preset && rankedChallenge(preset)
  if (!preset || !board) return privateJson({error:'unranked_settings'},422)

  const player = await readPlayer(request,url,db)
  const playerId = player?.id ?? randomId()
  const now = Date.now()
  const ops: D1PreparedStatement[] = []
  let cookie: Record<string,string> = {}
  if (!player) {
    const token = randomId()+randomId()
    ops.push(db.prepare('INSERT INTO players(id,token_hash,nickname,created_at) VALUES (?,?,?,?)')
      .bind(playerId,await sha256(token),typeof nickname === 'string' ? publicNickname(nickname) : '',now))
    cookie = {'Set-Cookie':`${cookieName(url)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${loopback(url) ? '' : '; Secure'}`}
  }
  const limit = preset.countdown ? preset.limit * 1000 : 0
  ops.push(
    db.prepare(`INSERT INTO ranked_rounds(id,player_id,request_key,board_key,seed,layout_version,time_limit_ms,opened_at,expires_at)
      VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(player_id,request_key) DO NOTHING`)
      .bind(randomId(),playerId,requestKey,board.key,randomSeed(),currentLayoutVersion,limit,now,now+rankWindowMs),
    db.prepare('SELECT * FROM ranked_rounds WHERE player_id = ? AND request_key = ?').bind(playerId,requestKey)
  )
  const row = (await db.batch<Round>(ops)).at(-1)?.results[0]
  if (!row || row.board_key !== rankedChallenge(preset,row.layout_version)?.key || row.time_limit_ms !== limit || row.status !== 'open') {
    return privateJson({error:'round_conflict'},409,cookie)
  }
  if (row.expires_at <= now) return privateJson({error:'expired'},410,cookie)
  const ticket: RankTicket = {id:row.id,boardKey:row.board_key,seed:row.seed,layoutVersion:row.layout_version,expiresAt:row.expires_at}
  return privateJson(ticket,200,cookie)
}

function validatePicks(round: Round, body: Record<string,unknown>, now: number) {
  const board = rankedBoardForKey(round.board_key)
  const { elapsed, picks } = body
  if (!board || typeof elapsed !== 'number' || !Number.isSafeInteger(elapsed)
    || elapsed < 0 || elapsed > maxRankedDuration
    || (round.time_limit_ms > 0 && elapsed >= round.time_limit_ms)
    || !Array.isArray(picks) || picks.length < board.preset.count || picks.length > maxRankedPicks) return null
  const values = shuffledValues(board.preset.count,round.seed)
  let last = 0, found = 0
  for (const pick of picks) {
    if (!Array.isArray(pick) || pick.length !== 2) return null
    const [index, ms] = pick
    if (!Number.isInteger(index) || index < 0 || index >= values.length
      || !Number.isSafeInteger(ms) || ms < last || ms > elapsed || found === values.length) return null
    const expected = board.preset.reverse ? values.length - found : found + 1
    if (values[index] === expected) found++
    last = ms
  }
  if (found !== values.length || last !== elapsed) return null
  const preview = board.preset.memory ? board.preset.seconds * 1000 : 0
  if (openingDuration + preview + elapsed > now - round.opened_at + 750) return null
  const status = elapsed < values.length * 85 ? 'review' : 'accepted'
  return {elapsed,picks,errors:picks.length-found,status}
}

async function finishRound(db: D1Database, player: Player, id: string, body: Record<string,unknown>) {
  const round = await db.prepare('SELECT * FROM ranked_rounds WHERE id = ? AND player_id = ?').bind(id,player.id).first<Round>()
  if (!round) return privateJson({error:'unknown_round'},404)
  const now = Date.now()
  if (round.status === 'open' && round.expires_at <= now) return privateJson({error:'expired'},410)
  const validated = validatePicks(round,body,now)
  if (!validated) return privateJson({error:'invalid_picks'},422)
  const {elapsed,picks,errors,status} = validated
  const hash = await sha256(JSON.stringify([elapsed,picks]))
  if (round.status !== 'open') return submissionResponse(round,hash)
  const [,,,finished] = await db.batch<Round>([
    db.prepare(`UPDATE ranked_rounds SET status = ?, finished_at = ?, elapsed_ms = ?, score_ds = ?, errors = ?, submission_hash = ?
      WHERE id = ? AND player_id = ? AND status = 'open' AND expires_at > ?`)
      .bind(status,now,elapsed,Math.floor(elapsed/100),errors,hash,id,player.id,now),
    db.prepare(`INSERT INTO player_bests(board_key,player_id,round_id,score_ds)
      SELECT board_key,player_id,id,score_ds FROM ranked_rounds
      WHERE id = ? AND player_id = ? AND submission_hash = ? AND status = 'accepted'
      ON CONFLICT(board_key,player_id) DO UPDATE SET round_id = excluded.round_id, score_ds = excluded.score_ds
      WHERE excluded.score_ds < player_bests.score_ds`).bind(id,player.id,hash),
    unlockTopTen(db,round.board_key,now),
    db.prepare('SELECT * FROM ranked_rounds WHERE id = ? AND player_id = ?').bind(id,player.id)
  ])
  const saved = finished.results[0]
  if (!saved || saved.status === 'open') return privateJson({error:'expired'},410)
  return submissionResponse(saved,hash)
}

function submissionResponse(round: Round, hash: string) {
  if (round.submission_hash !== hash) return privateJson({error:'round_conflict'},409)
  const status: RankStatus = round.status === 'revoked' ? 'rejected' : round.status === 'accepted' ? 'accepted' : 'review'
  return privateJson({status})
}

function unlockTopTen(db: D1Database, key: string, now: number) {
  return db.prepare(`WITH sample AS (SELECT COUNT(*) AS n FROM player_bests WHERE board_key = ?1),
    cutoff AS (SELECT score_ds FROM player_bests WHERE board_key = ?1 ORDER BY score_ds,player_id
      LIMIT 1 OFFSET (SELECT MAX(0,n/10-1) FROM sample))
    UPDATE players SET top_ten_board = ?1, top_ten_at = ?2
    WHERE changes() > 0 AND top_ten_at IS NULL AND (SELECT n FROM sample) >= ?3
      AND id IN (SELECT player_id FROM player_bests WHERE board_key = ?1 AND score_ds <= (SELECT score_ds FROM cutoff))`)
    .bind(key,now,topTenAchievementMinimum)
}

const personalQuery = `SELECT best.board_key, best.score_ds, best.round_id,
  (SELECT COUNT(*) FROM player_bests WHERE board_key = best.board_key) AS count,
  (SELECT 1 + COUNT(*) FROM player_bests WHERE board_key = best.board_key AND score_ds < best.score_ds) AS rank,
  (SELECT COUNT(*) FROM player_bests WHERE board_key = best.board_key AND score_ds > best.score_ds) AS slower,
  (SELECT CASE WHEN (best.score_ds,best.player_id) > (score_ds,player_id) THEN score_ds END
    FROM player_bests WHERE board_key = best.board_key ORDER BY score_ds,player_id LIMIT 1 OFFSET 9) AS cutoff
  FROM player_bests AS best WHERE best.player_id = ?`

function personal(row: PersonalRow): PersonalStanding {
  return {boardKey:row.board_key,count:row.count,elapsed:row.score_ds*100,rank:row.rank,
    percentile:row.count > 1 ? Math.round(1000*row.slower/(row.count-1))/10 : null,
    topTenGap:row.cutoff !== null ? timeToPassCutoff(row.score_ds*100,row.cutoff*100) : null}
}

async function readRanking(db: D1Database, player: Player | null, key: string) {
  if (!rankedBoardForKey(key)) return privateJson({error:'unknown_board'},404)
  const [sample,own,leaders] = await db.batch<{count:number} | PersonalRow | LeaderRow>([
    db.prepare('SELECT COUNT(*) AS count FROM player_bests WHERE board_key = ?').bind(key),
    db.prepare(personalQuery+' AND best.board_key = ?').bind(player?.id ?? '',key),
    db.prepare(`SELECT
      (SELECT 1 + COUNT(*) FROM player_bests WHERE board_key = ?1 AND score_ds < leaders.score_ds) AS rank,
      COALESCE(NULLIF(players.nickname,''),'匿名玩家') AS name, leaders.score_ds * 100 AS elapsed,
      leaders.player_id = ?2 AS is_personal
      FROM (SELECT player_id,score_ds FROM player_bests WHERE board_key = ?1 ORDER BY score_ds,player_id LIMIT 10) AS leaders
      JOIN players ON players.id = leaders.player_id
      ORDER BY leaders.score_ds, leaders.player_id`).bind(key,player?.id ?? '')
  ])
  const row = own.results[0] as PersonalRow | undefined
  const standings = leaders.results as LeaderRow[]
  return privateJson({
    count:(sample.results[0] as {count:number}).count,
    personal:row && player ? {...personal(row),bestRoundId:row.round_id,listed:standings.some(entry => entry.is_personal),nickname:player.nickname} : null,
    leaders:standings.map(({rank,name,elapsed}) => ({rank,name,elapsed}))
  })
}

async function readLeaderboardBests(db: D1Database, key: string | null) {
  if (key !== null && !rankedBoardForKey(key)) return privateJson({error:'unknown_board'},404)
  const keys = key === null ? [...rankedBoards.keys()] : [key]
  const placeholders = keys.map(() => '(?)').join(',')
  const { results } = await db.prepare(`WITH boards(board_key) AS (VALUES ${placeholders})
    SELECT board_key, (
      SELECT score_ds * 100 FROM player_bests
      WHERE board_key = boards.board_key ORDER BY score_ds LIMIT 1
    ) AS elapsed FROM boards`).bind(...keys).all<{board_key:string; elapsed:number|null}>()
  return privateJson(Object.fromEntries(results.map(row => [row.board_key,row.elapsed])))
}

export async function rankedRecordsApi(request: Request, url: URL, env: Env) {
  const path = url.pathname
  if (path === '/api/leaderboards' || path.startsWith('/api/leaderboards/')) {
    if (request.method !== 'GET') return methodNotAllowed('GET')
    if (path === '/api/leaderboards/best') return readLeaderboardBests(env.DB,url.searchParams.get('board'))
    const player = await readPlayer(request,url,env.DB)
    if (path !== '/api/leaderboards') return readRanking(env.DB,player,path.slice('/api/leaderboards/'.length))
    const rows = player ? (await env.DB.prepare(personalQuery).bind(player.id).all<PersonalRow>()).results
      .filter(row => rankedBoards.has(row.board_key)) : []
    return privateJson({personal:rows.map(personal),topTenUnlocked:!!player?.top_ten_at ||
      rows.some(row => row.count >= topTenAchievementMinimum && row.rank*10 <= row.count)})
  }

  const id = /^\/api\/ranked-rounds\/([0-9a-f]{32})\/finish$/.exec(path)?.[1]
  const receipt = /^\/api\/ranked-rounds\/([0-9a-f]{32})$/.exec(path)?.[1]
  if (receipt) {
    if (request.method !== 'GET') return methodNotAllowed('GET')
    const player = await readPlayer(request,url,env.DB)
    const round = player && await env.DB.prepare('SELECT status,expires_at,board_key FROM ranked_rounds WHERE id = ? AND player_id = ?')
      .bind(receipt,player.id).first<Pick<Round,'status'|'expires_at'|'board_key'>>()
    if (!round || !rankedBoardForKey(round.board_key)) return privateJson({error:'unknown_round'},404)
    return privateJson({status:round.status === 'revoked' ? 'rejected'
      : round.status === 'open' ? (round.expires_at <= Date.now() ? 'expired' : 'pending') : round.status})
  }
  const opening = path === '/api/ranked-rounds'
  const nickname = path === '/api/ranked-player'
  if (!opening && !id && !nickname) return privateJson({error:'not_found'},404)
  if (request.method !== 'POST') return methodNotAllowed('POST')
  if (!sameOrigin(request,url)) return privateJson({error:'invalid_origin'},403)
  if (!isJson(request)) return privateJson({error:'unsupported_content_type'},415)
  if (opening && String(env.RANKED_SUBMISSIONS) === 'paused') return privateJson({error:'ranking_paused'},503)
  const action = opening ? 'rank-open' : nickname ? 'rank-name' : 'rank-finish'
  if (!await allowWrite(request,env,action)) return privateJson({error:'rate_limited'},429,{'Retry-After':'60'})
  const body = await readJson(request,id ? 65536 : 4096)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return privateJson({error:'invalid_body'},400)
  const fields = body as Record<string,unknown>
  if (opening) return openRound(request,url,env.DB,fields)

  const player = await readPlayer(request,url,env.DB)
  if (id) return player ? finishRound(env.DB,player,id,fields) : privateJson({error:'unknown_round'},404)
  if (typeof fields.nickname !== 'string') return privateJson({error:'invalid_nickname'},400)
  if (player) await env.DB.prepare('UPDATE players SET nickname = ? WHERE id = ?').bind(publicNickname(fields.nickname),player.id).run()
  return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}})
}

export async function clearExpiredRounds(db: D1Database) {
  await db.prepare(`DELETE FROM ranked_rounds WHERE id IN
    (SELECT id FROM ranked_rounds WHERE status = 'open' AND expires_at <= ? ORDER BY expires_at LIMIT 1000)`)
    .bind(Date.now()).run()
}

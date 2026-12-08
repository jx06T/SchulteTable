import { parseSharePayload, readSharePayload, sharePayload, storedShareId, validShareTiming } from '../src/lib/result-sharing'
import { allowWrite, isJson, methodNotAllowed, privateJson, randomId, readJson, sameOrigin } from './http'

export async function readResult(db: D1Database, id: string): Promise<string | null> {
  return db.prepare('SELECT payload FROM shared_results WHERE id = ?').bind(id).first<string>('payload')
}

export async function sharedResultsApi(request: Request, url: URL, env: Env) {
  if (url.pathname === '/api/shared-results') {
    if (request.method !== 'POST') return methodNotAllowed('POST')
    if (!sameOrigin(request,url)) return privateJson({error:'invalid_origin'},403)
    if (!isJson(request)) return privateJson({error:'unsupported_content_type'},415)
    if (!await allowWrite(request,env,'share')) return privateJson({error:'rate_limited'},429,{'Retry-After':'60'})
    const score = readSharePayload(await readJson(request,4096))
    if (!score?.board || !validShareTiming(score.game,score.status,score.elapsed ?? score.tenths*100)) {
      return privateJson({error:'invalid_result'},400)
    }
    const payload = JSON.stringify(sharePayload(score))
    const id = 'r-'+randomId()
    const [,lookup] = await env.DB.batch<{id:string}>([
      env.DB.prepare('INSERT INTO shared_results (id,payload) VALUES (?,?) ON CONFLICT(payload) DO NOTHING').bind(id,payload),
      env.DB.prepare('SELECT id FROM shared_results WHERE payload = ?').bind(payload)
    ])
    return privateJson({id:lookup.results[0].id})
  }
  const id = url.pathname.slice('/api/shared-results/'.length)
  if (!storedShareId.test(id)) return privateJson({error:'not_found'},404)
  if (request.method !== 'GET') return methodNotAllowed('GET')
  const payload = await readResult(env.DB,id)
  if (!payload) return privateJson({error:'not_found'},404)
  if (!parseSharePayload(payload)) return privateJson({error:'unreadable_result'},503)
  return new Response(payload,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
}

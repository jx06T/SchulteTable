export function privateJson(data: unknown, status = 200, headers: Record<string,string> = {}) {
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store',...headers}})
}

export function methodNotAllowed(method: string) {
  return privateJson({error:'method_not_allowed'},405,{Allow:method})
}

export function isJson(request: Request) {
  return request.headers.get('Content-Type')?.split(';',1)[0].trim().toLowerCase() === 'application/json'
}

export function sameOrigin(request: Request, url: URL) {
  const origin = request.headers.get('Origin')
  return (!origin || origin === url.origin) && request.headers.get('Sec-Fetch-Site') !== 'cross-site'
}

export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder('utf-8',{fatal:true})
  let body = '', length = 0
  try {
    while (true) {
      const {value,done} = await reader.read()
      if (done) return JSON.parse(body+decoder.decode())
      length += value.byteLength
      if (length > maxBytes) {
        await reader.cancel()
        return null
      }
      body += decoder.decode(value,{stream:true})
    }
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('')
}

export const randomId = () => crypto.randomUUID().replaceAll('-','')

export async function allowWrite(request: Request, env: Env, action: string) {
  const ip = request.headers.get('CF-Connecting-IP')
  return !ip || (await env.WRITE_RATE.limit({key:`schulte:${action}:${ip}`})).success
}

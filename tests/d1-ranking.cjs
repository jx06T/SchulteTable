const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { randomUUID } = require('node:crypto')
const { buildSync } = require('esbuild')
const { Miniflare, convertV4MiniflareOptions } = require('miniflare')

const bundle = (contents, format) => buildSync({
  stdin:{contents,resolveDir:process.cwd()},bundle:true,format,write:false
}).outputFiles[0].text
const script = bundle('export {default} from "./worker/index.ts"', 'esm')

async function test() {
  const helpers = bundle(`export {currentLayoutVersion,shuffledValues} from "./src/lib/board-layout.ts"
    export {encodePreset} from "./src/lib/preset-codec.ts"
    export {rankedBoards,rankedChallenge} from "./src/lib/official-challenges.ts"`,'esm')
  const {currentLayoutVersion,shuffledValues,encodePreset,rankedBoards,rankedChallenge} = await import('data:text/javascript;base64,'+Buffer.from(helpers).toString('base64'))
  assert.equal(rankedBoards.size,18)
  assert.equal(new Set([...rankedBoards.values()].map(board => board.title)).size,18)
  for (const [key,board] of rankedBoards) assert.equal(rankedChallenge(board.preset)?.key,key)
  const mf = new Miniflare(convertV4MiniflareOptions({workers:[{
    name:'app',modules:true,script,compatibilityDate:'2026-12-06',d1Databases:['DB'],
    ratelimits:{WRITE_RATE:{namespace_id:'80640831',simple:{limit:60,period:60}}},
    serviceBindings:{ASSETS:request => new Response('<html><head><title>Schulte</title></head></html>',{
      status:['/','/en'].includes(new URL(request.url).pathname) ? 200 : 404,headers:{'Content-Type':'text/html'}
    })}
  }]}))
  try {
    const db = await mf.getD1Database('DB')
    for (const migration of readdirSync('migrations').filter(name => name.endsWith('.sql')).sort()) {
      await db.exec(readFileSync('migrations/'+migration,'utf8').replace(/^--.*$/gm,'').replace(/\s*\n\s*/g,' ').trim())
    }
    const origin = 'https://ranking.test'
    const api = '/api/ranked-rounds'
    const leaderboard = '/api/leaderboards/g-easy@1'
    const bestsPath = '/api/leaderboards/best'
    const get = (path, cookie = '') => mf.dispatchFetch(origin+path,{headers:{Cookie:cookie}})
    const post = (path, body, cookie = '', requestOrigin = origin) => mf.dispatchFetch(origin+path,{
      method:'POST',headers:{'Content-Type':'application/json',Origin:requestOrigin,Cookie:cookie},body:JSON.stringify(body)
    })
    const settings = 'v=2&p=g'
    const httpAlias = await mf.dispatchFetch('http://schulte.jx06t.com/about/?utm_source=example',{redirect:'manual'})
    assert.equal(httpAlias.status,308)
    assert.equal(httpAlias.headers.get('Location'),'https://schulte.jx06t.com/about?utm_source=example')
    const httpsAlias = await mf.dispatchFetch('https://schulte.jx06t.com/boards/classic/index.html?v=2&l=g',{redirect:'manual'})
    assert.equal(httpsAlias.status,301)
    assert.equal(httpsAlias.headers.get('Location'),'https://schulte.jx06t.com/boards/classic?v=2&l=g')
    const guideAlias = await mf.dispatchFetch('https://schulte.jx06t.com/guide/variants/?utm_source=guide',{redirect:'manual'})
    assert.equal(guideAlias.status,301)
    assert.equal(guideAlias.headers.get('Location'),'https://schulte.jx06t.com/guide/variants?utm_source=guide')
    const englishGuideAlias = await mf.dispatchFetch('https://schulte.jx06t.com/en/guide/variants/?utm_source=guide',{redirect:'manual'})
    assert.equal(englishGuideAlias.status,301)
    assert.equal(englishGuideAlias.headers.get('Location'),'https://schulte.jx06t.com/en/guide/variants?utm_source=guide')
    const preview = await get('/')
    assert.equal(preview.status,200)
    assert.equal(preview.headers.get('X-Robots-Tag'),'noindex, follow')
    assert.equal((await mf.dispatchFetch('https://schulte.jx06t.com/')).headers.get('X-Robots-Tag'),null)
    const noScores = await (await get(bestsPath)).json()
    assert.deepEqual(Object.keys(noScores).sort(),[...rankedBoards.keys()].sort())
    assert.ok(Object.values(noScores).every(value => value === null))
    assert.equal((await get(bestsPath+'?board=s-expert@1')).status,404)
    assert.equal((await get(bestsPath+'?board=s-expert@2')).status,404)
    async function open(cookie = '', requestKey = randomUUID(), config = settings) {
      const response = await post(api,{settings:config,requestKey,nickname:'星星'},cookie)
      assert.equal(response.status,200,await response.clone().text())
      const setCookie = response.headers.get('Set-Cookie')
      if (!cookie) assert.match(setCookie,/^__Host-schulte-player=\w+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
      return {ticket:await response.json(),cookie:cookie || setCookie.split(';')[0]}
    }
    function submission(ticket, elapsed, count = 25) {
      const board = shuffledValues(count,ticket.seed)
      return {elapsed,picks:Array.from({length:count},(_,i) => [board.indexOf(i+1),Math.round(elapsed*(i+1)/count)])}
    }
    const finish = (round, elapsed) => post(api+'/'+round.ticket.id+'/finish',submission(round.ticket,elapsed),round.cookie)
    const makeReady = id => db.prepare('UPDATE ranked_rounds SET opened_at = opened_at - 60000 WHERE id = ?').bind(id)
    assert.equal((await post(api,{settings,requestKey:randomUUID()},'','https://other.test')).status,403)
    assert.equal((await post(api,{settings:'v=2&l=g&c=p&f=3o',requestKey:randomUUID()})).status,422)
    const openingKey = randomUUID()
    const first = await open('',openingKey)
    assert.deepEqual((await open(first.cookie,openingKey)).ticket,first.ticket)
    const other = await open()
    assert.equal((await get(api+'/'+first.ticket.id,other.cookie)).status,404)
    assert.equal((await post(api+'/'+first.ticket.id+'/finish',submission(first.ticket,11700),other.cookie)).status,404)
    assert.equal((await finish(first,11700)).status,422)
    await db.batch([makeReady(first.ticket.id),makeReady(other.ticket.id)])
    const invalidOrder = submission(first.ticket,11700)
    invalidOrder.picks[0][0] = invalidOrder.picks[1][0]
    assert.equal((await post(api+'/'+first.ticket.id+'/finish',invalidOrder,first.cookie)).status,422)
    const accepted = await Promise.all([finish(first,11700),finish(first,11700)])
    for (const response of accepted) assert.deepEqual(await response.json(),{status:'accepted'})
    const one = await (await get(leaderboard,first.cookie)).json()
    assert.equal(one.count,1)
    assert.equal(one.personal.rank,1)
    assert.equal(one.personal.percentile,null)
    assert.equal(one.personal.listed,true)
    assert.deepEqual(one.leaders.map(entry => entry.rank),[1])
    assert.equal((await (await get('/api/leaderboards',first.cookie)).json()).topTenUnlocked,false)
    assert.deepEqual(await (await get(bestsPath+'?board=g-easy@1')).json(),{'g-easy@1':11700})
    assert.equal((await finish(first,12000)).status,409)
    assert.deepEqual(await (await finish(other,11742)).json(),{status:'accepted'})
    const review = await open(first.cookie)
    await makeReady(review.ticket.id).run()
    assert.deepEqual(await (await finish(review,100)).json(),{status:'review'})
    const expired = await open(first.cookie)
    await db.prepare('UPDATE ranked_rounds SET expires_at = 1 WHERE id = ?').bind(expired.ticket.id).run()
    assert.equal((await finish(expired,10000)).status,410)
    const limited = await open(first.cookie,randomUUID(),'v=2&l=g&c=p&f=ao&t=5')
    assert.equal(limited.ticket.boardKey,'g-easy@1')
    await makeReady(limited.ticket.id).run()
    assert.equal((await finish(limited,5000)).status,422)
    const shiftConfig = 'v=2&l=s&c=10&f=3s&a=i&m=5'
    const latestShift = await open(first.cookie,randomUUID(),shiftConfig)
    const oldShift = await open(first.cookie,randomUUID(),shiftConfig)
    assert.equal(latestShift.ticket.boardKey,'s-expert@3')
    assert.equal(latestShift.ticket.layoutVersion,currentLayoutVersion)
    await db.prepare("UPDATE ranked_rounds SET board_key = 's-expert@2', layout_version = 6 WHERE id = ?")
      .bind(oldShift.ticket.id).run()
    await db.batch([makeReady(latestShift.ticket.id),makeReady(oldShift.ticket.id)])
    const finishShift = round => post(api+'/'+round.ticket.id+'/finish',submission(round.ticket,18600,36),round.cookie)
    assert.deepEqual(await (await finishShift(latestShift)).json(),{status:'accepted'})
    assert.equal((await finishShift(oldShift)).status,422)
    await db.batch([
      db.prepare("UPDATE ranked_rounds SET status = 'accepted', finished_at = ?, elapsed_ms = 10000, score_ds = 100, errors = 0, submission_hash = 'legacy' WHERE id = ?")
        .bind(Date.now(),oldShift.ticket.id),
      db.prepare('INSERT INTO player_bests(board_key,player_id,round_id,score_ds) SELECT board_key,player_id,id,score_ds FROM ranked_rounds WHERE id = ?')
        .bind(oldShift.ticket.id)
    ])
    assert.equal((await get('/api/leaderboards/s-expert@2',first.cookie)).status,404)
    assert.equal((await get(api+'/'+oldShift.ticket.id,first.cookie)).status,404)
    const shiftScores = await (await get('/api/leaderboards/s-expert@3',first.cookie)).json()
    assert.equal(shiftScores.count,1)
    assert.equal(shiftScores.personal.elapsed,18600)
    const summary = await (await get('/api/leaderboards',first.cookie)).json()
    assert.ok(summary.personal.some(entry => entry.boardKey === 's-expert@3'))
    assert.ok(summary.personal.every(entry => entry.boardKey !== 's-expert@1' && entry.boardKey !== 's-expert@2'))

    const ringConfig = encodePreset(rankedBoards.get('r-expert@2').preset).toString()
    const oldRingRequest = randomUUID()
    const oldRing = await open(first.cookie,oldRingRequest,ringConfig)
    const latestRing = await open(first.cookie,randomUUID(),ringConfig)
    assert.equal(latestRing.ticket.boardKey,'r-expert@2')
    assert.equal(latestRing.ticket.layoutVersion,currentLayoutVersion)
    await db.prepare("UPDATE ranked_rounds SET board_key = 'r-expert@1', layout_version = 7 WHERE id = ?")
      .bind(oldRing.ticket.id).run()
    assert.deepEqual((await open(first.cookie,oldRingRequest,ringConfig)).ticket,
      {...oldRing.ticket,boardKey:'r-expert@1',layoutVersion:7})
    await db.batch([makeReady(oldRing.ticket.id),makeReady(latestRing.ticket.id)])
    for (const [round,elapsed] of [[oldRing,17000],[latestRing,19200]]) {
      const response = await post(api+'/'+round.ticket.id+'/finish',submission(round.ticket,elapsed,37),round.cookie)
      assert.deepEqual(await response.json(),{status:'accepted'})
    }
    const ringBests = await (await get(bestsPath)).json()
    assert.equal(ringBests['r-expert@2'],19200)
    assert.ok(!Object.hasOwn(ringBests,'r-expert@1'))
    const oldRingScores = await (await get('/api/leaderboards/r-expert@1',first.cookie)).json()
    assert.equal(oldRingScores.count,1)
    assert.equal(oldRingScores.personal.elapsed,17000)
    assert.deepEqual(await (await get(api+'/'+oldRing.ticket.id,first.cookie)).json(),{status:'accepted'})

    const differential = encodePreset(rankedBoards.get('r-variant@1').preset).toString()
    const previousSpeed = await open(first.cookie,randomUUID(),differential)
    const widerSpeed = await open(first.cookie,randomUUID(),differential)
    for (const round of [previousSpeed,widerSpeed]) assert.equal(round.ticket.boardKey,'r-variant@1')
    await db.prepare('UPDATE ranked_rounds SET layout_version = 8 WHERE id = ?').bind(previousSpeed.ticket.id).run()
    await db.batch([makeReady(previousSpeed.ticket.id),makeReady(widerSpeed.ticket.id)])
    for (const [round,elapsed] of [[previousSpeed,17000],[widerSpeed,19200]]) {
      const response = await post(api+'/'+round.ticket.id+'/finish',submission(round.ticket,elapsed,37),round.cookie)
      assert.deepEqual(await response.json(),{status:'accepted'})
    }
    const differentialScores = await (await get('/api/leaderboards/r-variant@1',first.cookie)).json()
    assert.equal(differentialScores.count,1)
    assert.equal(differentialScores.personal.elapsed,17000)

    const participants = []
    for (let i = 0; i < 28; i++) participants.push(await open())
    await db.batch(participants.map(round => makeReady(round.ticket.id)))
    for (let i = 0; i < 27; i++) {
      assert.equal((await finish(participants[i],12000+(i === 8 ? 7 : i)*100)).status,200)
      if (i === 11 || i === 12) {
        const ranking = await (await get(leaderboard,first.cookie)).json()
        assert.equal(ranking.count,i+3)
        assert.equal(ranking.leaders.length,10)
        assert.equal((await (await get('/api/leaderboards',first.cookie)).json()).topTenUnlocked,i === 12)
      }
    }
    assert.equal((await (await get(bestsPath)).json())['g-easy@1'],11700)
    assert.equal((await finish(participants[27],16000)).status,200)
    const publicResult = await get(leaderboard,first.cookie)
    assert.equal(publicResult.headers.get('Cache-Control'),'private, no-store')
    const after = await publicResult.json()
    assert.equal(after.count,30)
    assert.equal(after.leaders.length,10)
    assert.deepEqual(after.leaders.slice(0,3).map(row => row.rank),[1,1,3])
    assert.deepEqual(after.personal,{boardKey:'g-easy@1',count:30,rank:1,elapsed:11700,percentile:96.6,topTenGap:null,
      bestRoundId:first.ticket.id,listed:true,nickname:'星星'})
    const chasing = await (await get('/api/leaderboards',participants[27].cookie)).json()
    assert.equal(chasing.personal[0].topTenGap,3400)
    assert.deepEqual(Object.keys(after.leaders[0]).sort(),['elapsed','name','rank'])
    const tied = await Promise.all([7,8].map(async i => (await (await get(leaderboard,participants[i].cookie)).json()).personal))
    assert.deepEqual(tied.map(entry => entry.rank),[10,10])
    assert.equal(tied.filter(entry => entry.listed).length,1)
    assert.equal(tied.find(entry => !entry.listed).topTenGap,100)
    assert.equal((await (await get('/api/leaderboards',first.cookie)).json()).topTenUnlocked,true)
    assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM players WHERE top_ten_at IS NOT NULL').first('n'),3)
    assert.equal((await post('/api/ranked-player',{nickname:'同名'},first.cookie)).status,204)
    assert.ok((await (await get(leaderboard)).json()).leaders.some(row => row.name === '同名'))
    assert.equal((await (await get(leaderboard,first.cookie)).json()).personal.nickname,'同名')

    const faster = await open(first.cookie)
    const slower = await open(first.cookie)
    await db.batch([makeReady(faster.ticket.id),makeReady(slower.ticket.id)])
    for (const response of await Promise.all([finish(faster,8500),finish(slower,17000)])) assert.equal(response.status,200)
    const personal = async () => (await (await get(leaderboard,first.cookie)).json()).personal
    assert.equal((await personal()).elapsed,8500)
    assert.equal((await (await get(bestsPath)).json())['g-easy@1'],8500)
    await db.prepare("UPDATE ranked_rounds SET status = 'revoked' WHERE id = ?").bind(faster.ticket.id).run()
    assert.equal((await personal()).elapsed,11700)
    assert.equal((await (await get(bestsPath)).json())['g-easy@1'],11700)
    assert.deepEqual(await (await get(api+'/'+faster.ticket.id,first.cookie)).json(),{status:'rejected'})

    const legacy = {version:1,settings,status:'c',elapsed:11700,found:25,nickname:'舊成績',errors:0,
      board:{seed:first.ticket.seed,layoutVersion:5,values:shuffledValues(25,first.ticket.seed)}}
    const oldId = 'r-'+'2'.repeat(32)
    await db.prepare('INSERT INTO shared_results(id,payload) VALUES (?,?)').bind(oldId,JSON.stringify(legacy)).run()
    assert.equal((await get('/share/'+oldId)).status,200)
    const englishShare = await get('/en/share/'+oldId)
    assert.equal(englishShare.status,200)
    assert.match(await englishShare.text(),/Classic Grid I · 11\.7 s · Schulte Table/)
    const shares = await Promise.all([post('/api/shared-results',legacy),post('/api/shared-results',legacy)])
    const [share1,share2] = await Promise.all(shares.map(response => response.json()))
    assert.deepEqual(share1,share2)
    const stored = await (await get('/api/shared-results/'+share1.id)).json()
    assert.equal(stored.version,2)
    assert.equal(stored.settings.count,25)
    assert.equal(stored.title,'毫無延遲')
    const renamed = await post('/api/shared-results',{...legacy,nickname:'新名字'})
    assert.notEqual((await renamed.json()).id,share1.id)
    assert.equal((await (await get(leaderboard)).json()).count,30)
    const corruptId = 'r-'+'3'.repeat(32)
    await db.prepare('INSERT INTO shared_results(id,payload) VALUES (?,?)').bind(corruptId,'{invalid').run()
    assert.equal((await get('/share/'+corruptId)).status,503)
    await (await mf.getWorker()).scheduled()
    assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM ranked_rounds WHERE id = ?').bind(expired.ticket.id).first('n'),0)
    console.log('D1 ranking: eligibility, identity, replay, concurrent finish, review, expiry, publication, ties, achievement, revocation and share compatibility passed.')
  } finally { await mf.dispose() }
}

test().catch(error => { console.error(error); process.exitCode = 1 })

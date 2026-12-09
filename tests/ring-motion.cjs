const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')

const bundle = buildSync({
  stdin:{contents:`export {boardCells,cellPose,currentLayoutVersion,shuffledValues} from './src/lib/board-layout'
    export {rankedBoards,rankedChallenge} from './src/lib/official-challenges'
    export {roundComparisonKey} from './src/lib/round'
    export {readSharePayload,sharePayload,sharedResultFromRound} from './src/lib/result-sharing'`,resolveDir:process.cwd()},
  bundle:true, platform:'node', format:'esm', write:false
}).outputFiles[0].text

function rings(cells) {
  return cells.filter((cell,index) => cell.ring !== undefined && cell.ring !== cells[index-1].ring)
}

function switchTimes(cellPose, preset, cells, duration) {
  return cells.map((cell,index) => {
    const times = []
    let last = 0, direction = 0
    for (let ms = 10; ms <= duration; ms += 10) {
      const angle = cellPose(preset,cell,index,ms).angle
      assert.ok(Math.abs(angle-last) <= .181,'angles must remain continuous at reversals')
      const next = Math.sign(angle-last)
      if (next && direction && next !== direction) times.push(ms-10)
      direction = next || direction
      last = angle
    }
    return times
  })
}

async function test() {
  const {boardCells,cellPose,currentLayoutVersion,shuffledValues,rankedBoards,rankedChallenge,roundComparisonKey,readSharePayload,sharePayload,sharedResultFromRound} =
    await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'))
  const preset = rankedBoards.get('r-expert@2').preset
  for (const count of [13,25,37,49,61]) {
    const game = {...preset,count}
    for (const seed of [1,9,0xffffffff]) {
      const legacy = rings(boardCells(game,seed,7))
      const old = switchTimes(cellPose,game,legacy,80000)
      assert.ok(old.slice(1).every(times => times.join() === old[0].join()))
      const current = boardCells(game,seed,8)
      const rotating = rings(current)
      const times = switchTimes(cellPose,game,rotating,80000)
      const events = times.flat().sort((a,b) => a-b)
      assert.ok(events.every((time,i) => i === 0 || time-events[i-1] >= 590))
      const intervals = times.flatMap(ring => ring.slice(1).map((time,i) => time-ring[i]))
      assert.ok(intervals.every(interval => interval >= 2590 && interval <= 8200))
      assert.ok(intervals.reduce((total,time) => total+time,0)/intervals.length < 5600)
      assert.equal(cellPose(game,current[0],0,14000).angle,0,'the center stays still')
      const angles = cells => cells.map((cell,i) => cellPose(game,cell,i,1200000).angle)
      assert.deepEqual(angles(rotating),angles(rings(boardCells(game,seed,8))))
    }
  }
  assert.notEqual(roundComparisonKey(preset,7),roundComparisonKey(preset,8))
  const differential = rankedBoards.get('r-variant@1').preset
  const ringAngles = version => rings(boardCells(differential,1,version))
    .map((cell,index) => Math.round(cellPose(differential,cell,index,1000).angle * 100) / 100)
  assert.deepEqual(ringAngles(8),[14.4,18,21.6])
  assert.deepEqual(ringAngles(currentLayoutVersion),[12.6,18,23.4])
  assert.equal(roundComparisonKey(differential,8),roundComparisonKey(differential,currentLayoutVersion))
  assert.equal(rankedChallenge(differential,currentLayoutVersion).key,rankedChallenge(differential,8).key)
  assert.equal(rankedBoards.size,18)
  for (const version of [7,8]) {
    const state = {game:preset,elapsed:18000,expired:false,image:'',
      record:{seed:9,layoutVersion:version,values:shuffledValues(37,9)}}
    const score = readSharePayload(sharePayload(sharedResultFromRound(state)))
    assert.equal(score.board.layoutVersion,version)
    assert.equal(score.game.name,version === 7 ? '換向圓環（舊版）' : '換向圓環')
  }
  console.log('Ring motion: staggered and repeatable reversals, stable angles, isolated history, and versioned share snapshots passed.')
}

test().catch(error => { console.error(error); process.exitCode = 1 })

const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')

const bundle = buildSync({
  entryPoints:['src/lib/board-layout.ts'], bundle:true, platform:'node', format:'esm', write:false
}).outputFiles[0].text

async function test() {
  const { boardCells, currentLayoutVersion } = await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'))
  let oldIdle = 0, newIdle = 0, yieldedAndReturned = 0
  for (const count of [9,16,25,36,49]) {
    const preset = {layout:'隨機散佈',count,motion:true,motionStyle:'shift',speed:5}
    for (const seed of [1,2,5,9]) {
      const old = boardCells(preset,seed,6)
      const current = boardCells(preset,seed,currentLayoutVersion)
      const radius = current[0].radius
      const frame = (cells,time) => cells.map(cell => cell.positionAt(time))
      const centerDistance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1])
      let last = frame(current,0), lastOld = frame(old,0)
      const original = last
      const displaced = new Set()
      const returned = new Set()
      for (let elapsed = 30; elapsed <= 16_000; elapsed += 30) {
        const positions = frame(current,elapsed), oldPositions = frame(old,elapsed)
        const steps = positions.map((point,index) => centerDistance(point,last[index]))
        for (const [i, point] of positions.entries()) {
          assert.ok(point.every(value => value >= radius && value <= 256-radius),'circle stays inside the board')
          for (let j = 0; j < i; j++) {
            assert.ok(centerDistance(point,positions[j]) >= radius*2,'moving circles must not overlap')
          }
        }
        if (count === 36) {
          if (!steps.some(step => step > .04)) newIdle++
          if (!oldPositions.some((point,index) => centerDistance(point,lastOld[index]) > .04)) oldIdle++
          for (const [index,point] of positions.entries()) {
            const travel = centerDistance(point,original[index])
            if (travel > radius*.3) displaced.add(index)
            if (travel < .001 && displaced.has(index)) returned.add(index)
          }
        }
        last = positions
        lastOld = oldPositions
      }
      yieldedAndReturned += returned.size
      assert.deepEqual(frame(current,3500),frame(boardCells(preset,seed,currentLayoutVersion),3500))
    }
  }
  assert.ok(newIdle < oldIdle*.5,'official scatter has less idle time')
  assert.ok(yieldedAndReturned > 4,'circles visibly yield and return after a passage')
  console.log('Scatter shift: checked bounds, non-overlap, repeatability, idle time and yielding.')
}

test().catch(error => { console.error(error); process.exitCode = 1 })

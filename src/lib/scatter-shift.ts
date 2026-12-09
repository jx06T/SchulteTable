type Point = [number, number]
type Track = { index: number; points: [Point, Point, Point, Point] }
type Bounds = { left: number; right: number; top: number; bottom: number }
type Move = { start: number; end: number; tracks: Track[]; bounds: Bounds }

const lerp = (a: Point, b: Point, t: number): Point => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]
const length = (x: number, y: number) => Math.hypot(x,y)
const distance = (a: Point, b: Point) => length(a[0]-b[0],a[1]-b[1])

function closestDistance(a: Point, b: Point, c: Point, d: Point) {
  const x = a[0]-c[0], y = a[1]-c[1], vx = b[0]-d[0]-x, vy = b[1]-d[1]-y
  const speedSquared = vx*vx+vy*vy
  const t = speedSquared ? Math.max(0,Math.min(1,-(x*vx+y*vy)/speedSquared)) : 0
  return length(x+vx*t,y+vy*t)
}

function planTracks(positions: Point[], index: number, end: Point, gap: number, inset: number, size: number, freeTargets = false, widerYield = false) {
  const start = positions[index]
  const span = distance(start,end)
  const x = (end[0]-start[0])/span, y = (end[1]-start[1])/span
  const tracks: Track[] = [{ index, points:[start,start,end,end] }]
  const clearance = gap+(freeTargets ? 2 : 4)
  for (const [other, point] of positions.entries()) {
    if (other === index) continue
    const dx = point[0]-start[0], dy = point[1]-start[1]
    const along = dx*x+dy*y, side = dx*-y+dy*x
    if (along <= 0 || along >= span || Math.abs(side) >= clearance) continue
    const shift = (clearance-Math.abs(side)+(widerYield ? .25 : 1))*(freeTargets && !side ? 1 : Math.sign(side))
    if (!shift || Math.abs(shift) > gap*(widerYield ? 1.05 : freeTargets ? .72 : .43)) return
    const yieldPoint: Point = [point[0]-y*shift,point[1]+x*shift]
    if (yieldPoint.some(value => value < inset || value > size-inset)) return
    tracks.push({ index:other, points:[point,yieldPoint,yieldPoint,point] })
  }

  const moving = new Map(tracks.map(track => [track.index,track.points]))
  for (const { index: movingIndex, points } of tracks) {
    for (const [other, point] of positions.entries()) {
      if (other === movingIndex) continue
      const otherTrack = moving.get(other)
      for (let phase=0;phase<3;phase++) {
        if (closestDistance(points[phase],points[phase+1],otherTrack?.[phase] ?? point,otherTrack?.[phase+1] ?? point) < gap) return
      }
    }
  }
  return tracks
}

type TimedTrack = Track & Pick<Move,'start' | 'end'>

function sweptPathsConflict(a: Move, b: Move, gap: number) {
  if (!touches(a.bounds,b.bounds)) return false
  const side = (p: Point, q: Point, r: Point) => (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  return a.tracks.some(first => b.tracks.some(second => {
    if (first.index === second.index) return true
    return first.points.slice(0,3).some((p,i) => second.points.slice(0,3).some((r,j) => {
      const q = first.points[i+1], s = second.points[j+1]
      if (side(p,q,r)*side(p,q,s) < 0 && side(r,s,p)*side(r,s,q) < 0) return true
      return Math.min(closestDistance(p,q,r,r),closestDistance(p,q,s,s),
        closestDistance(r,s,p,p),closestDistance(r,s,q,q)) < gap
    }))
  }))
}

export function freeScatterShift(centers: Point[], radius: number, size: number, speed: number, random: () => number, lively = false) {
  const gap = radius*2+.6
  const inset = radius+2
  const positions = [...centers]
  const timelines: TimedTrack[][] = centers.map(() => [])
  const duration = lively ? 2480-speed*140 : 2650-speed*190
  const scheduleLength = 720_000
  const interval = () => lively ? 240+random()*590 : 420+random()*1180
  let next = lively ? 360+random()*470 : 650+random()*850
  let active: Move[] = []

  function plan(start: number) {
    let openPath: Move | undefined
    for (let attempt = 0; attempt < (lively ? 144 : 64); attempt++) {
      const index = Math.floor(random()*positions.length)
      const angle = random()*2*Math.PI
      const span = gap*((lively ? (positions.length <= 16 && attempt >= 96 ? 1.1 : 1.75) : 1.2)+random()*1.5)
      const origin = positions[index]
      const end: Point = [origin[0]+Math.cos(angle)*span,origin[1]+Math.sin(angle)*span]
      if (end.some(value => value < inset || value > size-inset)
        || positions.some((point,other) => other !== index && distance(end,point) < gap)) continue
      const tracks = planTracks(positions,index,end,gap,inset,size,true,lively)
      if (!tracks) continue
      const bounds = moveBounds(tracks,gap/2)
      const move = {start,end:start+duration,tracks,bounds}
      // Disjoint swept paths can run together even when their bounding rectangles overlap.
      if (active.some(other => lively ? sweptPathsConflict(move,other,gap) : touches(bounds,other.bounds))) continue
      if (tracks.slice(1).some(track => distance(track.points[0],track.points[1]) >= gap*(lively ? .19 : .15))) return move
      openPath ??= move
    }
    return openPath
  }

  function extend(until: number) {
    while (next <= until && next <= scheduleLength-duration) {
      const start = next
      next += interval()
      active = active.filter(move => move.end > start)
      if (active.length >= 3) continue
      const move = plan(start)
      if (!move) continue
      for (const track of move.tracks) {
        positions[track.index] = track.points[3]
        timelines[track.index].push({...track,start:move.start,end:move.end})
      }
      active.push(move)
    }
  }

  const phases = [0,.20,.81,1]
  function positionAt(index: number, elapsed: number) {
    const cycle = Math.max(0,elapsed)%(2*scheduleLength)
    const time = Math.min(cycle,2*scheduleLength-cycle)
    extend(time)
    const timeline = timelines[index]
    let low = 0, high = timeline.length
    while (low < high) {
      const middle = (low+high) >>> 1
      if (timeline[middle].start <= time) low = middle+1
      else high = middle
    }
    const track = timeline[low-1]
    if (!track) return centers[index]
    const progress = Math.min(1,(time-track.start)/(track.end-track.start))
    const phase = progress < phases[1] ? 0 : progress < phases[2] ? 1 : 2
    const t = (progress-phases[phase])/(phases[phase+1]-phases[phase])
    return lerp(track.points[phase],track.points[phase+1],t*t*(3-2*t))
  }

  return positionAt
}

function moveBounds(tracks: Track[], inset: number): Bounds {
  const points = tracks.flatMap(track => track.points)
  return {
    left: Math.min(...points.map(point => point[0]))-inset,
    right: Math.max(...points.map(point => point[0]))+inset,
    top: Math.min(...points.map(point => point[1]))-inset,
    bottom: Math.max(...points.map(point => point[1]))+inset
  }
}

function touches(a: Bounds, b: Bounds) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

export function scatterShift(count: number, radius: number, size: number, speed: number, random: () => number, layoutVersion = 5) {
  const varied = layoutVersion >= 4
  const gap = 2*radius+.6
  const inset = radius+2
  const columns = Math.ceil(Math.sqrt(count+6)), rows = Math.ceil((count+6)/columns)
  const stepX = (size-2*inset-5)/(columns-1), stepY = (size-2*inset-5)/(rows-1)
  const jitter = Math.min(3,(Math.min(stepX,stepY)-gap)/3)
  const slots: Point[] = Array.from({length:columns*rows},(_,index) => [
    inset+2.5+(index%columns)*stepX+(random()-.5)*jitter,
    inset+2.5+Math.floor(index/columns)*stepY+(random()-.5)*jitter
  ])
  for (let i=slots.length-1;i>0;i--) {
    const j = Math.floor(random()*(i+1))
    ;[slots[i],slots[j]] = [slots[j],slots[i]]
  }
  if (varied) {
    // Mix occupied and spare positions together so every landing spot has clearance.
    const spacing = gap+1
    for (let attempt=0;attempt<slots.length*120;attempt++) {
      const index = Math.floor(random()*slots.length)
      const [x,y] = slots[index]
      const point: Point = attempt%4 === 0
        ? [inset+random()*(size-2*inset),inset+random()*(size-2*inset)]
        : [x+(random()-.5)*stepX,y+(random()-.5)*stepY]
      if (point.some(value => value < inset || value > size-inset)) continue
      if (slots.every((other,i) => i === index || distance(point,other) >= spacing)) slots[index] = point
    }
  }
  const centers = slots.slice(0,count)
  const positions = [...centers]
  const available = slots.slice(count)
  const moves: Move[] = []

  function planMove(start: number, duration: number, reserved: Move[], used?: Set<number>): Move | undefined {
    const candidates = positions.flatMap((position,index) => {
      if (used?.has(index)) return []
      return available.flatMap((slot, destination) => {
        const span = distance(position,slot)
        return span >= gap*1.12 && span <= gap*2.15 ? [{ index, destination }] : []
      })
    })
    while (candidates.length) {
      const [{ index,destination }] = candidates.splice(Math.floor(random()*candidates.length),1)
      const end = available[destination]
      const tracks = planTracks(positions,index,end,gap,inset,size)
      if (!tracks || tracks.length === 1) continue
      const bounds = moveBounds(tracks,inset)
      const conflicts = reserved.filter(move => move.end > start && touches(bounds,move.bounds))
      // Current rounds try a different path while another circle has this area reserved.
      if (layoutVersion >= 5 && conflicts.length) continue
      const begin = Math.max(start,...conflicts.map(move => move.end))
      used?.add(index)
      available[destination] = positions[index]
      positions[index] = end
      return { start:begin, end:begin+duration, tracks, bounds }
    }
  }

  let turnAt: number
  if (layoutVersion >= 5) {
    const duration = 2400-speed*200
    const interval = () => 500+random()*1450
    let start = 800+random()*1200
    let active: Move[] = []
    while (start < 120_000) {
      active = active.filter(move => move.end > start)
      if (active.length === 3) {
        start = active[0].end+interval()*.25
        continue
      }
      const move = planMove(start,duration,active)
      if (move) {
        moves.push(move)
        active.push(move)
      }
      start += interval()
    }
    turnAt = (moves.at(-1)?.end ?? start)+interval()/2
  } else {
    const duration = varied ? 790-speed*72 : 1120-speed*82
    let nextWave = varied ? 2500+random()*2100 : 1600+random()*1700
    for (let wave=0;wave<9;wave++) {
      const waveMoves: Move[] = []
      const used = new Set<number>()
      const amount = 1+Math.floor(random()*3)
      for (let n=0;n<amount;n++) {
        const start = waveMoves.length ? waveMoves.at(-1)!.start+duration*.69 : nextWave
        const move = planMove(start,duration,waveMoves,used)
        if (move) waveMoves.push(move)
      }
      moves.push(...waveMoves)
      nextWave = (waveMoves.at(-1)?.end ?? nextWave)+(varied ? 3000+random()*2700 : 1600+random()*1500)
    }
    turnAt = nextWave
  }

  const loop = 2*turnAt
  let lastTime = -1
  let frame = centers

  function positionAt(index: number, elapsed: number) {
    const time = Math.max(0,elapsed)%loop
    const phaseTime = time <= turnAt ? time : loop-time
    if (phaseTime !== lastTime) {
      lastTime = phaseTime
      frame = [...centers]
      for (const move of moves) {
        if (move.start > phaseTime) break
        const progress = Math.min(1,(phaseTime-move.start)/(move.end-move.start))
        const part = progress < .22 ? 0 : progress < .76 ? 1 : 2
        const limits = [0,.22,.76,1]
        const t = (progress-limits[part])/(limits[part+1]-limits[part])
        const ease = t*t*(3-2*t)
        for (const track of move.tracks) frame[track.index] = lerp(track.points[part],track.points[part+1],ease)
      }
    }
    return frame[index]
  }

  return { centers, positionAt }
}

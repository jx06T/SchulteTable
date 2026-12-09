import { defaultDirection, defaultSpeed, motionStyleFor, type Preset } from './preset-config'
import { freeScatterShift, scatterShift } from './scatter-shift'
import { staggeredReversals } from './ring-reversals'

export const boardSize = 256
const middle = boardSize / 2
type Point = [number, number]
export type Cell = { path: string; center: Point; fontSize: number; ring?: number; ringSpeedFactor?: number; travel?: number; radius?: number; rotationScale?: number; spacingCenter?: Point; positionAt?: (elapsed: number) => Point; reversalAt?: (seconds: number) => number }
type BoardSettings = Pick<Preset, 'layout' | 'count' | 'outline' | 'motionStyle' | 'speed' | 'direction'> & Partial<Pick<Preset, 'motion'>>
export type LayoutVersion = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
export const staggeredReversalVersion = 8
const widerDifferentialVersion = 9
export const currentLayoutVersion: LayoutVersion = widerDifferentialVersion
export function isLayoutVersion(value: unknown): value is LayoutVersion {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= currentLayoutVersion
}
export type Pose = { angle: number; dx: number; dy: number; scaleX: number; scaleY: number }
export const still: Pose = { angle: 0, dx: 0, dy: 0, scaleX: 1, scaleY: 1 }

function fitRotation(radius: number, version: LayoutVersion) {
  return version < 3 ? .69 : Math.min(1,(middle-2)/radius)
}

function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const polygon = (points: Point[]) => 'M' + points.join('L') + 'Z'
function circle([x,y]: Point, radius: number) {
  return `M${x-radius},${y}a${radius},${radius} 0 1 0 ${radius*2},0a${radius},${radius} 0 1 0 ${-radius*2},0Z`
}

function squareCells(count: number, version: LayoutVersion): Cell[] {
  const side = Math.sqrt(count), size = boardSize / side
  const rotationScale = fitRotation(middle*Math.SQRT2,version)
  return Array.from({ length: count }, (_, index) => {
    const x = index % side * size, y = Math.floor(index / side) * size
    return {
      path: polygon([[x,y],[x+size,y],[x+size,y+size],[x,y+size]]),
      center: [x+size/2,y+size/2], fontSize: Math.min(25,size*.39), rotationScale
    }
  })
}

const ringSizes: Record<number, number[]> = {
  13: [4,8], 25: [8,16], 37: [6,12,18], 49: [8,16,24], 61: [6,12,18,24]
}
function reversalSchedule(seed: number) {
  const random = randomFrom(seed)
  const legs = Array.from({length:64},(_,index) => ({ duration:2.8+random()*5.6, sign:index%2 ? -1 : 1 }))
  const period = legs.reduce((sum,leg) => sum+leg.duration,0)
  const displacement = legs.reduce((sum,leg) => sum+leg.sign*(leg.duration-.7),0)
  return (seconds: number) => {
    let time = seconds%period
    let position = Math.floor(seconds/period)*displacement
    for (const {duration,sign} of legs) {
      if (time >= duration) {
        position += sign*(duration-.7)
        time -= duration
        continue
      }
      const coast = Math.max(0,time-.7)
      const distance = time < .7 ? time*time/1.4 : .35+coast-Math.max(0,time-duration+.7)**2/1.4
      return position+sign*distance
    }
    return position
  }
}
function ringCells(count: number, version: LayoutVersion, reversals?: readonly Cell['reversalAt'][]): Cell[] {
  const rings = ringSizes[count], step = 118 / (rings.length + .6)
  let inner = step * .6
  const cells: Cell[] = [{ center: [middle,middle], path: circle([middle,middle],inner), fontSize: step*.54 }]
  const polar = (angle: number, radius: number): Point => [middle+radius*Math.cos(angle),middle+radius*Math.sin(angle)]
  rings.forEach((amount, ring) => {
    const outer = inner + step
    const ringSpeedFactor = version >= widerDifferentialVersion ? .7+ring*.3 : .8+ring*.2
    for (let index = 0; index < amount; index++) {
      const a = index * 2*Math.PI/amount - Math.PI/2, b = a + 2*Math.PI/amount
      cells.push({
        path: `M${polar(a,inner)}L${polar(a,outer)}A${outer},${outer} 0 0 1 ${polar(b,outer)}L${polar(b,inner)}A${inner},${inner} 0 0 0 ${polar(a,inner)}Z`,
        center: polar((a+b)/2,(inner+outer)/2), fontSize: step*.48, ring, ringSpeedFactor, reversalAt:reversals?.[ring]
      })
    }
    inner = outer
  })
  return cells
}

function honeycombCells(count: number, version: LayoutVersion): Cell[] {
  const radius = Math.round((Math.sqrt(12*count-3)-3)/6)
  const size = 236 / (Math.sqrt(3)*(2*radius+1))
  const cells: Cell[] = []
  let extent = 0
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius,-q-radius); r <= Math.min(radius,-q+radius); r++) {
      const x = middle + size*Math.sqrt(3)*(q+r/2), y = middle + size*1.5*r
      const points: Point[] = Array.from({length:6}, (_,i) => [
        x+size*Math.cos((i-.5)*Math.PI/3), y+size*Math.sin((i-.5)*Math.PI/3)
      ])
      for (const [px,py] of points) extent = Math.max(extent,Math.hypot(px-middle,py-middle))
      cells.push({ path: polygon(points), center: [x,y], fontSize: size*.68 })
    }
  }
  const rotationScale = fitRotation(extent,version)
  return cells.map(cell => ({ ...cell, rotationScale }))
}

function clipToNearest(vertices: Point[], center: Point, other: Point): Point[] {
  const dx = other[0] - center[0], dy = other[1] - center[1]
  const c = (other[0]+center[0])*dx/2 + (other[1]+center[1])*dy/2
  const distance = ([x,y]: Point) => x*dx + y*dy - c
  const result: Point[] = []
  let previous = vertices[vertices.length-1]
  let last = distance(previous)
  for (const vertex of vertices) {
    const next = distance(vertex)
    if ((next <= 0) !== (last <= 0)) {
      const t = last/(last-next)
      result.push([previous[0]+t*(vertex[0]-previous[0]),previous[1]+t*(vertex[1]-previous[1])])
    }
    if (next <= 0) result.push(vertex)
    previous = vertex
    last = next
  }
  return result
}

function voronoiPolygon(centers: Point[], center: Point, boundary: Point[]) {
  let vertices = boundary
  for (const other of centers) if (other !== center) vertices = clipToNearest(vertices,center,other)
  return vertices
}

function irregularCells(count: number, seed: number, version: LayoutVersion): Cell[] {
  const random = randomFrom(seed), rows = Math.round(Math.sqrt(count)), rowHeight = 236/rows
  const centers: Point[] = []
  for (let row = 0; row < rows; row++) {
    const columns = Math.floor(count/rows) + Number(row < count % rows)
    for (let column = 0; column < columns; column++) {
      centers.push([10+(column+.5+(random()-.5)*.48)*236/columns,10+(row+.5+(random()-.5)*.48)*rowHeight])
    }
  }
  const boundary: Point[] = [[10,10],[246,10],[246,246],[10,246]]
  const rotationScale = fitRotation(118*Math.SQRT2,version)
  return centers.map(center => ({
    path: polygon(voronoiPolygon(centers,center,boundary)), center, fontSize: rowHeight*.34, rotationScale
  }))
}

function centroid(vertices: Point[]): Point {
  let area = 0, x = 0, y = 0
  let [a,b] = vertices[vertices.length-1]
  for (const [c,d] of vertices) {
    const cross = a*d-b*c
    area += cross
    x += (a+c)*cross
    y += (b+d)*cross
    a = c
    b = d
  }
  return [x/(3*area),y/(3*area)]
}

function circularIrregularCells(count: number, seed: number): Cell[] {
  const radius = 118, spacing = radius/Math.sqrt(count), random = randomFrom(seed)
  const phase = random()*2*Math.PI
  const goldenAngle = Math.PI*(3-Math.sqrt(5))
  const centers: Point[] = Array.from({ length: count }, (_, index) => {
    const angle = phase+index*goldenAngle+(random()-.5)*.26
    const distance = Math.min(radius-spacing*.24,spacing*(Math.sqrt(index+.5)+(random()-.5)*.38))
    return [middle+Math.cos(angle)*distance,middle+Math.sin(angle)*distance]
  })
  // A finely sampled shared rim keeps the cells joined without visible facets.
  const boundary: Point[] = Array.from({ length: 192 }, (_, index) => {
    const angle = index*2*Math.PI/192
    return [middle+Math.cos(angle)*radius,middle+Math.sin(angle)*radius]
  })
  return centers.map(center => {
    const vertices = voronoiPolygon(centers,center,boundary)
    const [x,y] = centroid(vertices)
    let clearance = Infinity
    let [a,b] = vertices[vertices.length-1]
    for (const [c,d] of vertices) {
      const length = Math.hypot(c-a,d-b)
      if (length > 1e-8) clearance = Math.min(clearance,Math.abs((c-a)*(y-b)-(d-b)*(x-a))/length)
      a = c
      b = d
    }
    return { path: polygon(vertices), center: [x,y], spacingCenter: center, fontSize: Math.min(spacing*.70,clearance*1.55) }
  })
}

function scatterCells(count: number, seed: number, version: LayoutVersion): Cell[] {
  const random = randomFrom(seed), columns = Math.ceil(Math.sqrt(count)), step = 236/columns
  const radius = 78/columns, travel = Math.min(3.5,radius*.25), padding = radius+travel+1
  const minimum = (2*padding)**2
  const position = () => padding+random()*(boardSize-2*padding)
  const centers: Point[] = []
  const fits = (x: number,y: number,skip = -1) => centers.every(([a,b],i) => i === skip || (x-a)**2+(y-b)**2 >= minimum)

  // Older saved rounds must consume the original random sequence.
  if (version === 1) {
    for (let attempt = 0; attempt < 1600 && centers.length < count; attempt++) {
      const x = position(), y = position()
      if (fits(x,y)) centers.push([x,y])
    }
  }
  if (centers.length < count) {
    const jitter = (step - 2*padding) / 3
    centers.length = 0
    for (let index = 0; index < count; index++) {
      centers.push([
        10+(index%columns+.5)*step+(random()-.5)*jitter,
        10+(Math.floor(index/columns)+.5)*step+(random()-.5)*jitter
      ])
    }
  }
  if (version >= 2) {
    // From a valid placement, mix short moves with jumps into open areas.
    // The reserved space includes each circle's full drift range.
    for (let attempt = 0; attempt < count*160; attempt++) {
      const index = Math.floor(random()*count)
      const [a,b] = centers[index]
      const jump = attempt % 4 === 0
      const x = jump ? position() : a+(random()-.5)*step
      const y = jump ? position() : b+(random()-.5)*step
      if (x >= padding && y >= padding && x <= boardSize-padding && y <= boardSize-padding && fits(x,y,index)) {
        centers[index] = [x,y]
      }
    }
  }
  return centers.map(center => ({ center, path: circle(center,radius), fontSize: radius*.94, travel, radius }))
}

export function boardCells({ layout, count, outline, motion, motionStyle, speed, direction }: BoardSettings, seed: number, version: LayoutVersion = currentLayoutVersion): Cell[] {
  if (layout === '經典方格') return squareCells(count,version)
  if (layout === '同心圓環') {
    const rings = ringSizes[count].length
    const reversals = direction !== 'reversing' || version < 4 ? undefined
      : version >= staggeredReversalVersion ? staggeredReversals(rings,randomFrom(seed))
      : Array<Cell['reversalAt']>(rings).fill(reversalSchedule(seed))
    return ringCells(count,version,reversals)
  }
  if (layout === '蜂巢') return honeycombCells(count,version)
  if (layout === '隨機散佈') {
    if (motion && motionStyle === 'shift') {
      const radius = 78/Math.ceil(Math.sqrt(count))
      if (version >= 6) {
        const cells = scatterCells(count,seed,version)
        const positionAt = freeScatterShift(cells.map(cell => cell.center),radius,boardSize,speed ?? defaultSpeed,
          randomFrom(seed ^ 0x7f4a7c15),version >= 7)
        return cells.map((cell,index) => ({...cell,positionAt:elapsed => positionAt(index,elapsed)}))
      }
      const { centers, positionAt } = scatterShift(count,radius,boardSize,speed ?? defaultSpeed,randomFrom(seed),version)
      return centers.map((center,index) => ({
        center, path:circle(center,radius), radius, fontSize:radius*.94, positionAt:elapsed => positionAt(index,elapsed)
      }))
    }
    return scatterCells(count,seed,version)
  }
  return outline === 'circle' ? circularIrregularCells(count,seed) : irregularCells(count,seed,version)
}

export function cellPose(preset: Preset, cell: Cell, index: number, elapsed: number): Pose {
  if (!preset.motion) return still
  const speed = preset.speed ?? defaultSpeed
  const style = motionStyleFor(preset)
  const time = elapsed/1000 * (.65 + speed*.35)
  if (style === 'shift' && cell.positionAt) {
    const [x,y] = cell.positionAt(elapsed)
    return { ...still, dx:x-cell.center[0], dy:y-cell.center[1] }
  }
  if (style === 'drift') {
    const phase = index*2.39996, travel = cell.travel ?? 0
    return { ...still, dx: Math.sin(time+phase)*travel, dy: Math.cos(time+phase)*travel }
  }
  if (style === 'scale') {
    const size = .82
    const spreadX = .92 + .08*Math.cos(time)
    const spreadY = .94 + .06*Math.cos(time*1.35 + Math.PI)
    const [x,y] = cell.spacingCenter ?? cell.center
    return { ...still, scaleX: size, scaleY: size, dx: (x-middle)*(spreadX-size), dy: (y-middle)*(spreadY-size) }
  }
  if (style === 'wave') {
    const amplitude = 6
    const turn = 2*Math.PI
    const direction = preset.waveDirection === 'turning' ? elapsed/30000*turn : preset.waveDirection === 'horizontal' ? Math.PI/2 : 0
    const x = Math.sin(direction), y = Math.cos(direction)
    const across = (cell.center[0]-middle)*y - (cell.center[1]-middle)*x
    const phase = (across/boardSize+.5)*turn
    const offset = amplitude*Math.sin(time-phase)
    const size = (middle-amplitude-1)/middle
    return { ...still, scaleX: size, scaleY: size, dx: offset*x, dy: offset*y }
  }
  if (preset.layout === '同心圓環' && cell.ring === undefined) return still
  const mode = preset.direction ?? defaultDirection
  const ring = cell.ring ?? 0
  const reverse = mode === 'ccw' || ((mode === 'alternating' || mode === 'reversing') && ring%2 === 1)
  const seconds = elapsed/1000
  let angle = seconds*(6+speed*6)
  if (mode === 'differential') angle *= cell.ringSpeedFactor ?? (.8+ring*.2)
  if (mode === 'reversing') {
    const halfCycle = 5
    angle = (6+speed*6)*(cell.reversalAt?.(seconds) ?? halfCycle/Math.PI*Math.sin(seconds*Math.PI/halfCycle))
  }
  const scale = cell.rotationScale ?? 1
  return { ...still, angle: (reverse ? -1 : 1)*angle, scaleX: scale, scaleY: scale }
}

export function poseTransform(pose: Pose) {
  return `translate(${pose.dx} ${pose.dy}) translate(${middle} ${middle}) rotate(${pose.angle}) scale(${pose.scaleX} ${pose.scaleY}) translate(${-middle} ${-middle})`
}

export function posedCenter([x,y]: Point, pose: Pose): Point {
  const rad = pose.angle * Math.PI / 180
  const a = (x-middle)*pose.scaleX, b = (y-middle)*pose.scaleY
  return [middle+pose.dx+a*Math.cos(rad)-b*Math.sin(rad),middle+pose.dy+a*Math.sin(rad)+b*Math.cos(rad)]
}

export function shuffledValues(count: number, seed: number) {
  const random = randomFrom(seed)
  const values = Array.from({length:count}, (_,i)=>i+1)
  for (let i=count-1; i>0; i--) {
    const j = Math.floor(random()*(i+1))
    ;[values[i],values[j]] = [values[j],values[i]]
  }
  return values
}
export function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}
export function sampleBoard(settings: BoardSettings, seed?: number) {
  const values = shuffledValues(settings.count,seed ?? 391+settings.count)
  return boardCells(settings,seed ?? 479+settings.count).map((cell,i)=>({...cell,value:values[i]}))
}

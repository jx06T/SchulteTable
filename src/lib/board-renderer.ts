import paper from 'paper'
import { boardCells, boardSize, cellPose, type Cell, type LayoutVersion } from './board-layout'
import { symbol, type Preset } from './presets'

export function drawBoard(canvas: HTMLCanvasElement, cells: Cell[], preset: Preset) {
  const scope = new paper.PaperScope()
  const resolution = 640
  canvas.setAttribute('data-paper-hidpi','off')
  canvas.width = canvas.height = resolution
  scope.setup(canvas)
  scope.view.viewSize = new scope.Size(resolution,resolution)
  scope.view.zoom = resolution / boardSize
  const middle = boardSize / 2
  scope.view.center = new scope.Point(middle,middle)
  const theme = getComputedStyle(document.documentElement)
  const color = (name: string) => theme.getPropertyValue('--color-' + name).trim()
  const ink = color('ink'), background = color('paper'), green = color('active'), pink = color('accent')
  const marked = new scope.Color(background).multiply(.86).add(new scope.Color(ink).multiply(.14))
  const paths = cells.map(cell => new scope.Path({ pathData:cell.path, applyMatrix:false, strokeColor:ink, strokeWidth:.85 }))
  const labels = cells.map(cell => new scope.PointText({
    point: cell.center, justification:'center', fontFamily:'Arial, sans-serif',
    fontWeight:'bold', fontSize:cell.fontSize, fillColor:ink
  }))
  return {
    hit(x: number, y: number) {
      const point = new scope.Point(x,y)
      for (let index = paths.length - 1; index >= 0; index--) {
        if (paths[index].contains(point)) return index
      }
      return -1
    },
    update(values: number[], elapsed = 0, {
      found, good = 0, bad = 0, hidden = false, result = false
    }: {found?: ReadonlySet<number>;good?: number;bad?: number;hidden?: boolean;result?: boolean} = {}) {
      cells.forEach((cell,index) => {
        const value = values[index] ?? 0
        const pose = cellPose(preset,cell,index,elapsed)
        const transform = new scope.Matrix().translate(pose.dx+middle,pose.dy+middle)
          .rotate(pose.angle,0,0).scale(pose.scaleX,pose.scaleY).translate(-middle,-middle)
        const path = paths[index], label = labels[index]
        path.matrix.set(transform)
        const muted = preset.mark && found?.has(value) && !result && good !== value
        path.fillColor =
          value && (value === bad || (result && value === (preset.reverse ? 1 : preset.count))) ? pink :
          value && (value === good || (result && value === (preset.reverse ? preset.count : 1))) ? green :
          muted ? marked : background
        label.content = hidden ? '' : symbol(value,preset.letters)
        label.fontSize = cell.fontSize*Math.min(pose.scaleX,pose.scaleY)
        label.point = transform.transform(new scope.Point(cell.center)).add([0,label.fontSize*.34])
        label.opacity = muted ? .6 : 1
      })
      scope.view.update()
    },
    dispose: () => scope.project.remove()
  }
}

export function recordImage(game: Preset, seed: number, values: number[], elapsed: number, version: LayoutVersion) {
  const canvas = document.createElement('canvas')
  const board = drawBoard(canvas,boardCells(game,seed,version),game)
  try {
    board.update(values,elapsed,{ result:true })
    return canvas.toDataURL('image/png')
  } finally {
    board.dispose()
  }
}

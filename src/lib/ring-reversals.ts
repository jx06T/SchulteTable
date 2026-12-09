const ease = .7
const switchGap = .6

function travel(elapsed: number, duration: number) {
  const braking = Math.max(0,elapsed-duration+ease)
  const distance = elapsed < ease ? elapsed*elapsed/(2*ease) : elapsed-ease/2
  return distance - braking*braking/(2*ease)
}

function ringTimeline(switches: number[], period: number) {
  const first = switches[0]
  let position = 0
  const legs = switches.map((start,index) => {
    const duration = (switches[index+1] ?? first+period) - start
    const sign = index%2 ? 1 : -1
    const leg = {start:start-first,duration,sign,position}
    position += sign*(duration-ease)
    return leg
  })
  const changesSignEachCycle = legs.length%2 === 1

  return (seconds: number) => {
    if (seconds < first) return travel(seconds,first)
    const elapsed = seconds-first
    const cycles = Math.floor(elapsed/period)
    const phase = elapsed%period
    let low = 0, high = legs.length
    while (high-low > 1) {
      const mid = (low+high) >>> 1
      if (legs[mid].start <= phase) low = mid
      else high = mid
    }
    const leg = legs[low]
    const inverted = changesSignEachCycle && cycles%2 === 1
    const previous = changesSignEachCycle ? (inverted ? position : 0) : cycles*position
    const offset = leg.position + leg.sign*travel(phase-leg.start,leg.duration)
    return first-ease + previous + (inverted ? -offset : offset)
  }
}

export function staggeredReversals(rings: number, random: () => number) {
  const interval = () => 2.6 + random()*4.4
  const pending = Array.from({length:rings},interval)
  const switches = pending.map(() => [] as number[])
  let latest = 0
  // Reuse a long timeline so rendering cost remains bounded even after a long break.
  for (let event = 0; event < rings*128; event++) {
    const ring = pending.indexOf(Math.min(...pending))
    latest = Math.max(pending[ring],latest+switchGap)
    switches[ring].push(latest)
    pending[ring] = latest+interval()
  }
  return switches.map(times => ringTimeline(times,latest+switchGap))
}

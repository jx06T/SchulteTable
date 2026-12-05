<script lang="ts">
  import type { Preset } from './presets'
  import { cellPose, posedCenter, poseTransform, sampleBoard, still } from './board-layout'
  import { symbol } from './presets'
  let { preset, seed, flash = false, animate = false }: { preset: Preset; seed?: number; flash?: boolean; animate?: boolean } = $props()
  let cells = $derived(sampleBoard(preset, seed))
  let time = $state(0)
  $effect(() => {
    if (!animate || !preset.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const started = performance.now()
    let frame: number
    function draw(now: number) { time = now-started; frame = requestAnimationFrame(draw) }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  })
</script>

<svg viewBox="0 0 256 256" role="img" aria-label={preset.layout + '預覽'}>
  {#each cells as cell, i}
    {@const pose = animate ? cellPose(preset,cell,i,time) : still}
    {@const [x,y] = posedCenter(cell.center,pose)}
    <path d={cell.path} transform={poseTransform(pose)} fill={flash && i === 0 ? 'var(--color-accent)' : 'var(--color-paper)'} stroke="var(--color-ink)" stroke-width="1"/>
    <text {x} {y} text-anchor="middle" dominant-baseline="central" fill="var(--color-ink)" font-size={cell.fontSize*Math.min(pose.scaleX,pose.scaleY)}>{preset.letters && cell.value > 26 ? '—' : symbol(cell.value,preset.letters)}</text>
  {/each}
</svg>

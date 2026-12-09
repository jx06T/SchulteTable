<script lang="ts">
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import type { Preset } from './presets'
  import { cellPose, posedCenter, poseTransform, sampleBoard, still } from './board-layout'
  import { symbol } from './presets'
  let { preset, seed, good = 0, bad = 0, onpick, animate = false }: {
    preset: Preset; seed?: number; good?: number; bad?: number; onpick?: (value:number) => void; animate?: boolean
  } = $props()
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

<svg viewBox="0 0 256 256" role={onpick ? 'group' : 'img'} aria-label={localLabel(preset.layout,locale()) +(locale() === 'en' ? ' ' : '')+t('preview')}>
  {#each cells as cell, i}
    {@const pose = animate ? cellPose(preset,cell,i,time) : still}
    {@const [x,y] = posedCenter(cell.center,pose)}
    {#if onpick}
      <path role="button" tabindex="0" class:cell-feedback={cell.value === good || cell.value === bad} aria-label={symbol(cell.value,preset.letters)} onclick={() => onpick?.(cell.value)}
        onkeydown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onpick?.(cell.value) } }}
        d={cell.path} transform={poseTransform(pose)} fill={cell.value === good ? 'var(--color-active)' : cell.value === bad ? 'var(--color-accent)' : 'var(--color-paper)'} stroke="var(--color-ink)"/>
    {:else}
      <path d={cell.path} transform={poseTransform(pose)} fill="var(--color-paper)" stroke="var(--color-ink)"/>
    {/if}
    <text pointer-events="none" {x} {y} text-anchor="middle" dominant-baseline="central" fill="var(--color-ink)" font-size={cell.fontSize*Math.min(pose.scaleX,pose.scaleY)}>{preset.letters && cell.value > 26 ? '—' : symbol(cell.value,preset.letters)}</text>
  {/each}
</svg>

<script lang="ts">
  import { onMount } from 'svelte'
  import { challengesFor, difficultyNames } from './official-challenges'
  import { comparisonKey } from './preset-codec'
  import { motionSummary, sizeLabel } from './preset-summary'
  import type { Preset } from './preset-config'

  let { preset, onapply }: { preset: Preset; onapply: (preset: Preset) => void } = $props()
  let entries = $derived(challengesFor(preset.layout))
  let applied = $derived(entries.findIndex(entry => comparisonKey(entry.preset) === comparisonKey(preset)))
  let current = $state(0)
  let start: { id:number; x:number; y:number } | undefined
  let entry = $derived(entries[current])
  onMount(() => {
    current = Math.max(0,applied)
  })
  function select(index: number) {
    current = (index + entries.length) % entries.length
    onapply(entries[current].preset)
  }

  function press(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (!event.isPrimary || event.button !== 0) return
    start = { id:event.pointerId,x:event.clientX,y:event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function release(event: PointerEvent) {
    if (event.pointerId !== start?.id) return
    const dx = event.clientX-start.x, dy = event.clientY-start.y
    start = undefined
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) select(current+(dx < 0 ? 1 : -1))
  }
</script>

<section class="official-picker" aria-labelledby="official-picker-title">
  <div class="official-picker-heading">
    <h2 id="official-picker-title" class="editor-subheading">官方預設</h2>
    <div class="official-picker-nav">
      <button class="secondary" type="button" aria-label="上一個預設" onclick={() => select(current-1)}>‹</button>
      <span aria-live="polite">{current+1}／{entries.length}</span>
      <button class="secondary" type="button" aria-label="下一個預設" onclick={() => select(current+1)}>›</button>
    </div>
  </div>
  <div class="official-gallery" role="group" aria-label="預設內容" onpointerdown={press} onpointerup={release} onpointercancel={() => start = undefined}>
      <article class="official-option">
        <div>
          <strong>{entry.title}</strong>
          <p>{difficultyNames[entry.difficulty]} · {sizeLabel(entry.preset)} · {motionSummary(entry.preset)}{entry.preset.outline === 'circle' ? ' · 圓形外框' : ''}</p>
        </div>
        {#if current === applied}
          <span class="preset-badge">已套用</span>
        {:else}
          <span class="preset-badge">已自訂</span>
        {/if}
      </article>
  </div>
  {#if current !== applied}<button class="text-button" type="button" onclick={() => select(current)}>套用目前顯示的預設</button>{/if}
</section>

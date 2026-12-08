<script lang="ts">
  import { onDestroy } from 'svelte'
  import { symbol, type Preset } from './presets'
  import BoardDiagram from './BoardDiagram.svelte'
  import { presetDisplayName } from './official-challenges'
  let { preset, seed, editable = true }: {preset: Preset; seed?: number; editable?: boolean} = $props()
  let invalid = $derived(preset.letters && preset.count > 26)
  let step = $state(0)
  let good = $state(0)
  let bad = $state(0)
  let expected = $derived(preset.reverse ? preset.count-step : step+1)
  $effect(() => {
    void [preset.layout,preset.count,preset.letters,preset.reverse,seed,preset.id]
    step = good = bad = 0
  })
  let clearFlash: ReturnType<typeof setTimeout>
  function pick(value: number) {
    good = bad = 0
    if (value === expected) {
      good = value
      step = (step+1) % preset.count
    } else if (preset.flashErrors) bad = value
    clearTimeout(clearFlash)
    clearFlash = setTimeout(() => { good = bad = 0 }, 280)
  }
  onDestroy(() => clearTimeout(clearFlash))
</script>
<aside class="settings-preview">
  <div class="preview-heading"><h2>{editable ? '即時預覽' : presetDisplayName(preset)}</h2><span>{preset.count} 格</span></div>
  <div class="preview-hud">
    {#if preset.showTarget && !invalid}<span class="target">找 {symbol(expected,preset.letters)}</span>{/if}
    <span>{preset.countdown ? '剩餘 ' + (preset.limit || '—') + ' 秒' : '正向計時'}</span>
  </div>
  <div class="sample-image">
    <BoardDiagram {preset} {seed} animate {good} bad={preset.flashErrors ? bad : 0} onpick={editable && !invalid ? pick : undefined}/>
  </div>
  <p class="summary">{preset.layout} · {preset.motion ? '動態' : '靜止'}{preset.memory ? ' · 記憶 ' + preset.seconds + ' 秒' : ''}</p>
  {#if editable && !invalid}<p class="note">可直接點選棋格試玩。</p>{/if}
</aside>

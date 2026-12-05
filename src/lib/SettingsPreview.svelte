<script lang="ts">
  import { onDestroy } from 'svelte'
  import { range, type Preset } from './presets'
  import BoardDiagram from './BoardDiagram.svelte'
  let { preset, seed, editable = true }: {preset: Preset; seed?: number; editable?: boolean} = $props()
  let invalid = $derived(preset.letters && preset.count > 26)
  let feedback = $state(false)
  let errors = $state(0)
  let clearFlash: ReturnType<typeof setTimeout>
  function example() {
    errors++
    feedback = true
    clearTimeout(clearFlash)
    clearFlash = setTimeout(() => feedback = false, 380)
  }
  onDestroy(() => clearTimeout(clearFlash))
</script>
<aside class="settings-preview">
  <div class="preview-heading"><h2>{editable ? '即時預覽' : preset.name}</h2><span>{preset.count} 格</span></div>
  <div class="preview-hud">
    {#if preset.showTarget && !invalid}<span class="target">找 {range(preset)[0]}</span>{/if}
    <span>{preset.countdown ? '剩餘 ' + (preset.limit || '—') + ' 秒' : '正向計時'}</span>
    {#if preset.showErrors}<span>誤點 {errors}</span>{/if}
  </div>
  <div class="sample-image">
    <BoardDiagram {preset} {seed} animate flash={feedback && preset.flashErrors}/>
  </div>
  <p class="summary">{preset.layout} · {preset.motion ? '動態' : '靜止'}{preset.memory ? ' · 記憶 ' + preset.seconds + ' 秒' : ''}</p>
  {#if editable}<button class="text-button" onclick={example}>試看誤點回饋</button>{/if}
</aside>

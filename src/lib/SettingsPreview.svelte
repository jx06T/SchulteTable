<script lang="ts">
  import { localLabel } from './messages'
  import { localizedPresetName } from './localized-game'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import { onDestroy } from 'svelte'
  import { symbol, type Preset } from './presets'
  import BoardDiagram from './BoardDiagram.svelte'
  let { preset, seed, editable = true }: {preset: Preset; seed?: number; editable?: boolean} = $props()
  let timing = $derived(preset.countdown ? t('gameTimedWithSpace') + (preset.limit || '—') + t('seconds2') : t('countUp'))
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
  <div class="preview-heading">
    {#if editable}
      <h2>{t('livePreview')}</h2>
      <span>{preset.count} {t('cells')}</span>
    {:else}
      <p class="ready-preset"><strong>{localizedPresetName(preset,locale())}</strong></p>
      <span class="ready-preview-meta">{preset.count}{t('cells2')} · {timing}</span>
    {/if}
  </div>
  {#if editable}
    <div class="preview-hud">
      {#if preset.showTarget && !invalid}<span class="target">{t('find')} {symbol(expected,preset.letters)}</span>{/if}
      <span>{timing}</span>
    </div>
  {/if}
  <div class="sample-image">
    <BoardDiagram {preset} {seed} animate {good} bad={preset.flashErrors ? bad : 0} onpick={editable && !invalid ? pick : undefined}/>
  </div>
  {#if editable}
    <p class="summary">{localLabel(preset.layout,locale())} · {preset.motion ? t('motion') : t('static')}{preset.memory ? t('gameMemoryInline') + preset.seconds + t('seconds2') : ''}</p>
    {#if !invalid}<p class="note">{t('tryCells')}</p>{/if}
  {/if}
</aside>

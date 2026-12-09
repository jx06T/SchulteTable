<script lang="ts">
  import { alternateLocale, localeFromPath, localizedPath } from './lib/locale'
  import { setLocale } from './lib/i18n-context'
  import { translate, type MessageKey } from './lib/messages'
  import { localizedPresetName } from './lib/localized-game'
  const locale = localeFromPath(location.pathname)
  setLocale(() => locale)
  const t = (key: MessageKey, ...values: (string | number)[]) => translate(locale,key,...values)
  import { onMount } from 'svelte'
  import BoardDiagram from './lib/BoardDiagram.svelte'
  import { randomSeed } from './lib/board-layout'
  import { download } from './lib/images'
  import { builtins, readPresets, rulesKey, type Preset } from './lib/presets'
  import { batchUrl, readSettings, recoverReadySettings } from './lib/share-settings'

  let presets = $state<Preset[]>(builtins)
  let current = $state(0)
  let pages = $state(5)
  let perPage = $state<1|2>(1)
  let working = $state(false)
  let progress = $state(0)
  let message = $state('')
  let preset = $derived(presets[current])
  $effect(() => {
    const link = document.querySelector<HTMLAnchorElement>('.language-switch')
    if (link && preset) link.href = localizedPath(batchUrl(preset),alternateLocale(locale))
  })
  let validPages = $derived(Number.isInteger(pages) && pages >= 1 && pages <= 20)
  onMount(() => {
    try { presets = [...builtins,...readPresets()] } catch { /* Built-in presets remain available. */ }
    const incoming = readSettings(location.hash) ?? recoverReadySettings(location.hash)
    if (!incoming) return
    const index = presets.findIndex(p=>p.name===incoming.name && rulesKey(p)===rulesKey(incoming))
    if (index >= 0) current = index
    else { presets = [...presets,incoming]; current = presets.length-1 }
  })
  async function generate() {
    if (working || !validPages) return
    working = true
    progress = 0
    message = ''
    try {
      const { worksheetPdf } = await import('./lib/worksheet-files')
      const seeds = new Set<number>()
      while (seeds.size < pages*perPage) seeds.add(randomSeed())
      download(await worksheetPdf(preset,[...seeds],perPage,page=>progress=page,locale))
      message = t('generatedPrefix')+pages+t('pagesWith')+seeds.size+t('boardsSuffix')
    } catch { message = t('failedPdf') }
    finally { working = false }
  }
</script>

<fieldset class="batch-options" disabled={working}>
  <label class="form-label">{t('boardSetup')}<select bind:value={current}>
    {#each presets as p,index}<option value={index}>{locale === 'en' ? localizedPresetName(p,locale) : p.name} · {p.count}{t('cells2')}</option>{/each}
  </select></label>
  <div class="field-pair">
    <label>{t('pages')}<input type="number" min="1" max="20" step="1" bind:value={pages}></label>
    <label>{t('pageLayout')}<select bind:value={perPage}>
      <option value={1}>{t('singlePerA4')}</option><option value={2}>{t('doublePerA4')}</option>
    </select></label>
  </div>
</fieldset>
<div class="sample-image worksheet-sample"><BoardDiagram {preset}/></div>
<div class="actions">
  <button class="primary start" disabled={!validPages || working} onclick={generate}>{working ? t('generating')+progress+' / '+pages+t('pageUnit') : t('makeAndDownloadPdf')}</button>
</div>
{#if message}<p class="note" role="status">{message}</p>{/if}

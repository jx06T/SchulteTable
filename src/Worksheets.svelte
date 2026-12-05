<script lang="ts">
  import { onMount } from 'svelte'
  import BoardDiagram from './lib/BoardDiagram.svelte'
  import SiteFooter from './lib/SiteFooter.svelte'
  import { randomSeed } from './lib/board-layout'
  import { download } from './lib/images'
  import { builtins, readPresets, rulesKey, type Preset } from './lib/presets'
  import { readSettings } from './lib/share-settings'
  import { worksheetPdf } from './lib/worksheet-files'

  let presets = $state<Preset[]>(builtins)
  let current = $state(0)
  let pages = $state(5)
  let perPage = $state<1|2>(1)
  let working = $state(false)
  let progress = $state(0)
  let message = $state('')
  let preset = $derived(presets[current])
  let validPages = $derived(Number.isInteger(pages) && pages >= 1 && pages <= 20)
  onMount(() => {
    try { presets = [...builtins,...readPresets()] } catch { /* Built-in presets remain available. */ }
    const incoming = readSettings(location.hash)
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
      const seeds = new Set<number>()
      while (seeds.size < pages*perPage) seeds.add(randomSeed())
      download(await worksheetPdf(preset,[...seeds],perPage,page=>progress=page))
      message = '已生成 '+pages+' 頁，共 '+seeds.size+' 張題目。'
    } catch { message = 'PDF 生成失敗，請再試一次。' }
    finally { working = false }
  }
</script>

<div class="shell">
  <header class="masthead"><a class="brand" href="/#home"><i aria-hidden="true"></i>Schulte Table</a><a class="text-button" href="/#home">回到首頁</a></header>
  <main>
    <section class="interior ready-page">
      <div class="section-heading"><h1>批量生成 PDF</h1></div>
      <p class="summary">用同一套玩法生成多張隨機題目，合成一份 A4 PDF。</p>
      <fieldset class="batch-options" disabled={working}>
        <label class="form-label">棋盤配置<select bind:value={current}>
          {#each presets as p,index}<option value={index}>{p.name} · {p.count} 格</option>{/each}
        </select></label>
        <div class="field-pair">
          <label>頁數<input type="number" min="1" max="20" step="1" bind:value={pages}></label>
          <label>每頁版式<select bind:value={perPage}>
            <option value={1}>A4 直式 · 一張</option><option value={2}>A4 橫式 · 兩張</option>
          </select></label>
        </div>
      </fieldset>
      <div class="sample-image home-sample"><BoardDiagram {preset}/></div>
      <div class="actions">
        <button class="primary start" disabled={!validPages || working} onclick={generate}>{working ? '生成中 '+progress+' / '+pages+' 頁' : '生成並下載 PDF'}</button>
      </div>
      {#if message}<p class="note" role="status">{message}</p>{/if}
    </section>
  </main>
  <SiteFooter/>
</div>

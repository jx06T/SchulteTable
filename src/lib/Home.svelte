<script lang="ts">
  import BoardDiagram from './BoardDiagram.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import Icon from './Icon.svelte'
  import { customPresetName, range, rulesKey, type Preset } from './presets'
  import { homeCategories, officialByPresetId, officialRankedPresets, presetDisplayName, type HomeCategory } from './official-challenges'
  import { motionSummary } from './preset-summary'
  import { homeGuide, homePoster } from './home-content'

  let { saved, homeOptions, category, oncategory, current, lastConfig, randomized, onchoose, onrandom, onedit, onconfirm, onadd, onremove }: {
    saved: Preset[]
    homeOptions: Preset[]
    category: HomeCategory
    oncategory: (category: HomeCategory) => void
    current: Preset | null
    lastConfig: Preset | null
    randomized: boolean
    onchoose: (preset: Preset) => void
    onrandom: () => void
    onedit: () => void
    onconfirm: (preset: Preset) => void
    onadd: (preset: Preset) => void
    onremove: (preset: Preset) => void
  } = $props()

  let presetName = $state('')
  let presetNameDialog = $state<HTMLDialogElement>()
  let pendingRemoval = $state<Preset | null>(null)
  let optionList = $state<HTMLDivElement>()
  const icons: Record<Preset['layout'], string> = { 經典方格: '▦', 同心圓環: '◎', 蜂巢: '⬡', 不規則多邊形: '⬠', 隨機散佈: '◌' }
  const categories = Object.keys(homeCategories) as HomeCategory[]

  $effect(() => {
    if (category !== 'custom' || !optionList) return
    const selected = optionList.querySelector('.preset[aria-pressed="true"]')
    if (!selected) return
    const hiddenHeight = selected.getBoundingClientRect().bottom - optionList.getBoundingClientRect().bottom
    if (hiddenHeight > 0) optionList.scrollTop += hiddenHeight
  })

  function openPresetName(previous: Preset) {
    presetName = previous.name === customPresetName ? '' : previous.name
    presetNameDialog?.showModal()
  }
  function savePreviousPreset(event: SubmitEvent, previous: Preset) {
    event.preventDefault()
    const name = presetName.trim()
    if (!name) return
    presetNameDialog?.close()
    onadd({ ...previous, name })
  }
  function confirmRemoval() {
    if (pendingRemoval) onremove(pendingRemoval)
    pendingRemoval = null
  }
</script>

{#snippet presetRow(preset: Preset)}
  {@const official = category === 'custom' ? undefined : officialByPresetId.get(preset.id)}
  <div class="preset-row" class:official-preset-row={!!official}>
    <button class="preset" aria-pressed={current?.id === preset.id} onclick={() => onchoose(preset)}>
      <span class="preset-badge">{official ? '官方' : '自訂'}</span>
      <span class="glyph" aria-hidden="true">{#if preset.layout === '隨機散佈'}<Icon name="scatter"/>{:else}{icons[preset.layout]}{/if}</span>
      {#if official}
        <span class="preset-name-with-note">
          <strong>{official.title}</strong>
          <small>{official.feature ?? motionSummary(preset)}</small>
        </span>
      {:else}
        <strong class="custom-preset-name">{preset.name}</strong>
      {/if}
      <span class="quantity">{preset.count} 格</span>
    </button>
    {#if !official}
      <button class="text-button preset-meta" aria-label={'移除預設「' + preset.name + '」'} onclick={() => pendingRemoval = preset}>移除</button>
    {/if}
  </div>
{/snippet}

{@html homePoster}
<div class="selection">
  <section class="preset-panel">
    <div class="section-heading"><h2>選擇棋盤</h2><button class="text-button" onclick={onedit}>＋ 自訂設定</button></div>
    <div class="home-categories" role="radiogroup" aria-label="棋盤分類">
      {#each categories as option (option)}
        <label>
          <input class="sr-only" type="radio" name="home-category" value={option} checked={category === option} onchange={() => oncategory(option)}>
          <span>{homeCategories[option]}</span>
        </label>
      {/each}
    </div>
    {#key category}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard focus lets players scroll a long preset list directly.) -->
      <div class="home-options" role="region" aria-label="棋盤列表" tabindex={homeOptions.length > 6 ? 0 : undefined} bind:this={optionList}>
        {#each homeOptions as preset (preset.id)}
          {@render presetRow(preset)}
        {:else}
          <p class="note home-options-empty">還沒有自訂預設。可從「自訂設定」建立一個棋盤。</p>
        {/each}
      </div>
    {/key}
    <div class="home-shortcuts" role="group" aria-label="快速選局">
      {#if lastConfig}
        {@const previous = lastConfig}
        {@const previousKey = rulesKey(previous)}
        {@const alreadySaved = [...officialRankedPresets, ...saved].some(preset => rulesKey(preset) === previousKey)}
        <div class="preset-row recent-row">
          <button class="preset" aria-pressed={current?.id === previous.id} onclick={() => onchoose(previous)}>
            <span class="glyph" aria-hidden="true"><Icon name="history"/></span>
            <span class="preset-name-with-note">
              <strong>上一輪配置</strong>
              <small>{presetDisplayName(previous)}</small>
            </span>
            <span class="quantity">{previous.count} 格</span>
          </button>
          {#if !alreadySaved}
            <button class="text-button preset-meta" aria-label="加入預設" aria-haspopup="dialog" onclick={() => openPresetName(previous)}>加入</button>
          {/if}
        </div>
        <dialog class="confirm-dialog preset-name-dialog" bind:this={presetNameDialog} aria-labelledby="preset-name-title">
          <h2 id="preset-name-title">加入預設</h2>
          <form onsubmit={event => savePreviousPreset(event, previous)}>
            <label class="form-label">預設名稱<input type="text" maxlength="32" required bind:value={presetName} placeholder="為這組設定命名"></label>
            <div class="actions">
              <button class="secondary" type="button" onclick={() => presetNameDialog?.close()}>取消</button>
              <button class="primary" type="submit" disabled={!presetName.trim()}>儲存預設</button>
            </div>
          </form>
        </dialog>
      {/if}
      <div class="preset-row random-row">
        <button class="preset" aria-pressed={randomized} onclick={onrandom}>
          <span class="glyph" aria-hidden="true"><Icon name="shuffle"/></span>
          <strong>隨機模式</strong><span class="quantity">{randomized ? '重抽' : '抽選'}</span>
        </button>
      </div>
    </div>
  </section>
  <section class="preview-panel">
    <div class="preview-heading"><h2>棋盤預覽</h2><span>{randomized ? '隨機模式' : current && presetDisplayName(current)}</span></div>
    {#if randomized}
      <div class="sample-image random-preview" role="img" aria-label="隨機棋盤尚未揭曉"><span aria-hidden="true">?</span></div>
    {:else if current}
      <div class="sample-image home-sample"><BoardDiagram preset={current}/></div>
      <p class="summary" aria-live="polite">{current.count} 格　·　{range(current).join(' → ')}　·　{current.motion ? '動態' : '靜止'}{current.countdown ? '　·　限時 ' + current.limit + ' 秒' : ''}{current.memory ? '　·　記憶 ' + current.seconds + ' 秒' : ''}</p>
    {:else}
      <div class="sample-image"><p class="note">選擇棋盤後即可預覽。</p></div>
    {/if}
    {#if current}<button class="primary start" onclick={() => current && onconfirm(current)}>確認棋盤 <Icon name="arrow"/></button>{/if}
  </section>
</div>
{@html homeGuide}
{#if pendingRemoval}
  <ConfirmDialog title="移除自訂預設？" confirmText="移除預設" onconfirm={confirmRemoval} oncancel={() => pendingRemoval = null}>將從這台裝置移除「{pendingRemoval.name}」。</ConfirmDialog>
{/if}

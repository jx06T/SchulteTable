<script lang="ts">
  import { localizedPresetName, localizedChallengeTitle } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import BoardDiagram from './BoardDiagram.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import Icon from './Icon.svelte'
  import { customPresetName, range, rulesKey, type Preset } from './presets'
  import { homeCategories, officialByPresetId, officialRankedPresets, type HomeCategory } from './official-challenges'
  import { homeMotionLabel } from './preset-summary'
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
      <span class="preset-badge">{official ? t('official') : t('custom')}</span>
      <span class="glyph" aria-hidden="true">{#if preset.layout === '隨機散佈'}<Icon name="scatter"/>{:else}{icons[preset.layout]}{/if}</span>
      {#if official}
        <span class="preset-name-with-note">
          <strong>{localizedChallengeTitle(official,locale())}</strong>
          <small>{homeMotionLabel(preset,official.feature,locale())}</small>
        </span>
      {:else}
        <strong class="custom-preset-name" title={preset.name}>{preset.name}</strong>
      {/if}
      <span class="quantity">{preset.count}{t('cells2')}</span>
    </button>
    {#if !official}
      <button class="text-button preset-meta" aria-label={t('removeNamed') + preset.name + (locale() === 'en' ? '”' : '」')} onclick={() => pendingRemoval = preset}>{t('remove')}</button>
    {/if}
  </div>
{/snippet}

{@html homePoster(locale())}
<div class="selection">
  <section class="preset-panel">
    <div class="section-heading"><h2>{t('selectBoard')}</h2><button class="text-button" onclick={onedit}>{t('customSettings')}</button></div>
    <div class="home-categories" role="radiogroup" aria-label="{t('boardCategories')}">
      {#each categories as option (option)}
        <label>
          <input class="sr-only" type="radio" name="home-category" value={option} checked={category === option} onchange={() => oncategory(option)}>
          <span>{localLabel(homeCategories[option],locale())}</span>
        </label>
      {/each}
    </div>
    {#key category}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard focus lets players scroll a long preset list directly.) -->
      <div class="home-options" role="region" aria-label="{t('boardList')}" tabindex={homeOptions.length > 6 ? 0 : undefined} bind:this={optionList}>
        {#each homeOptions as preset (preset.id)}
          {@render presetRow(preset)}
        {:else}
          <p class="note home-options-empty">{t('noPresets')}</p>
        {/each}
      </div>
    {/key}
    <div class="home-shortcuts" role="group" aria-label="{t('quickStart')}">
      {#if lastConfig}
        {@const previous = lastConfig}
        {@const previousKey = rulesKey(previous)}
        {@const alreadySaved = [...officialRankedPresets, ...saved].some(preset => rulesKey(preset) === previousKey)}
        <div class="preset-row recent-row">
          <button class="preset" aria-pressed={current?.id === previous.id} onclick={() => onchoose(previous)}>
            <span class="glyph" aria-hidden="true"><Icon name="history"/></span>
            <span class="preset-name-with-note">
              <strong>{t('lastSetup')}</strong>
              <small title={localizedPresetName(previous,locale())}>{localizedPresetName(previous,locale())}</small>
            </span>
            <span class="quantity">{previous.count}{t('cells2')}</span>
          </button>
          {#if !alreadySaved}
            <button class="text-button preset-meta" aria-label="{t('addPreset')}" aria-haspopup="dialog" onclick={() => openPresetName(previous)}>{t('add')}</button>
          {/if}
        </div>
        <dialog class="confirm-dialog preset-name-dialog" bind:this={presetNameDialog} aria-labelledby="preset-name-title">
          <h2 id="preset-name-title">{t('addPreset')}</h2>
          <form onsubmit={event => savePreviousPreset(event, previous)}>
            <label class="form-label">{t('presetName')}<input type="text" maxlength="32" required bind:value={presetName} placeholder="{t('nameThisSetup')}"></label>
            <div class="actions">
              <button class="secondary" type="button" onclick={() => presetNameDialog?.close()}>{t('cancel')}</button>
              <button class="primary" type="submit" disabled={!presetName.trim()}>{t('savePreset')}</button>
            </div>
          </form>
        </dialog>
      {/if}
      <div class="preset-row random-row">
        <button class="preset" aria-pressed={randomized} onclick={onrandom}>
          <span class="glyph" aria-hidden="true"><Icon name="shuffle"/></span>
          <strong>{t('randomMode')}</strong><span class="quantity">{randomized ? t('redraw') : t('draw')}</span>
        </button>
      </div>
    </div>
  </section>
  <section class="preview-panel">
    <div class="preview-heading"><h2>{t('boardPreview')}</h2><span>{randomized ? t('randomMode') : current && localizedPresetName(current,locale())}</span></div>
    {#if randomized}
      <div class="sample-image random-preview" role="img" aria-label="{t('randomHidden')}"><span aria-hidden="true">?</span></div>
    {:else if current}
      <div class="sample-image home-sample"><BoardDiagram preset={current}/></div>
      <p class="summary" aria-live="polite">{current.count}{t('cells2')}　·　{range(current).join(' → ')}　·　{current.motion ? t('motion') : t('static')}{current.countdown ? t('gameTimedWith') + current.limit + t('seconds2') : ''}{current.memory ? t('gameMemoryWith') + current.seconds + t('seconds2') : ''}</p>
    {:else}
      <div class="sample-image"><p class="note">{t('pickToPreview')}</p></div>
    {/if}
    {#if current}<button class="primary start" onclick={() => current && onconfirm(current)}>{t('confirmBoard')} <Icon name="arrow"/></button>{/if}
  </section>
</div>
{@html homeGuide(locale())}
{#if pendingRemoval}
  <ConfirmDialog title={t('removeCustomPreset')} confirmText={t('removePreset')} onconfirm={confirmRemoval} oncancel={() => pendingRemoval = null}>{t('removedFromDevice')}{pendingRemoval.name}{locale() === 'en' ? '”.' : '」。'}</ConfirmDialog>
{/if}

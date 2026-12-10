<script lang="ts">
  import { localizedPresetName, localizedBoardPage } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
  import { onDestroy } from 'svelte'
  import SettingsPreview from './SettingsPreview.svelte'
  import Icon from './Icon.svelte'
  import { rankedChallenge } from './official-challenges'
  import { defaultDirection, defaultSpeed, directions, range, type Preset } from './presets'
  import { defaultWaveDirection, motionLabels, motionStyleFor, outlineLabels, speedLabel, waveDirections } from './preset-config'
  import { batchUrl, gameUrl } from './share-settings'
  import { randomSeed } from './board-layout'
  import { download, imageDataUrl } from './images'
  import { readLeaderboardBests } from './ranking-client'
  import { clock } from './round'
  let { preset, added, rankingRevision, onadd, onstart, onback, onedit }: {
    preset: Preset; added: boolean; rankingRevision: number
    onadd: () => void; onstart: () => void; onback: () => void; onedit: () => void
  } = $props()
  let message = $state('')
  let manualUrl = $state('')
  let seed = $state(randomSeed())
  let file = $state<File>()
  let imageUrl = $state('')
  let canShareImage = $derived(!!file && !!navigator.canShare?.({files:[file]}))
  let disposed = false
  let exporting = $state(false)
  let boardPage = $derived(localizedBoardPage(preset.layout,locale()))
  let ranked = $derived(rankedChallenge(preset))
  let best = $state<{ key: string; elapsed: number | null }>()
  let bestLabel = $derived(best && best.key === ranked?.key && best.elapsed != null ? clock(best.elapsed) : undefined)
  $effect(() => {
    const key = ranked?.key
    rankingRevision
    if (!key) return
    const controller = new AbortController()
    void readLeaderboardBests(controller.signal,key).then(value => {
      if (controller.signal.aborted) return
      best = {key,elapsed:value[key] ?? null}
    },() => {})
    return () => controller.abort()
  })
  let motionStyle = $derived(motionStyleFor(preset))
  let feedbackOptions = $derived([
    { label: t('markFound'), enabled: preset.mark },
    { label: t('targetHint'), enabled: preset.showTarget },
    { label: t('flashErrorsShort'), enabled: preset.flashErrors }
  ])
  async function copy() {
    const url = gameUrl(preset,location.origin,locale())
    try { await navigator.clipboard.writeText(url); message = t('settingsCopied') }
    catch { manualUrl = url; message = t('selectToCopy') }
  }
  async function exportBoard(format: 'pdf' | 'png') {
    if (exporting) return
    const snapshot = preset, boardSeed = seed
    exporting = true
    try {
      const { worksheetImage, worksheetPdf } = await import('./worksheet-files')
      if (format === 'pdf') {
        const pdf = await worksheetPdf(snapshot,[boardSeed],1,undefined,locale())
        if (!disposed) download(pdf)
      } else {
        const image = await worksheetImage(snapshot,boardSeed,locale())
        const preview = await imageDataUrl(image)
        if (disposed) return
        file = image
        imageUrl = preview
        if (matchMedia('(pointer: fine)').matches) download(image)
      }
      message = format === 'pdf' ? t('worksheetExported') : t('boardImageReady')
    } catch {
      message = t('worksheetFailed')
    } finally {
      exporting = false
    }
  }
  async function shareImage() {
    if (!file) return
    try { await navigator.share({files:[file]}) }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) message = t('shareFailedUsePng') }
  }
  function clearImage() {
    imageUrl = ''
    file = undefined
  }
  function reroll() {
    seed = randomSeed()
    clearImage()
    message = t('worksheetRegenerated')
  }
  onDestroy(() => { disposed = true })
</script>

{#snippet newTabLink(href: string, label: string)}
  <a class="text-button" href={localPath(href)} target="_blank" rel="noopener">
    {label}<span class="ms-0.5 me-1 inline-flex align-middle"><Icon name="arrow" size={14}/></span><span class="sr-only">{t('newTab')}</span>
  </a>
{/snippet}

<section class="interior ready-page">
  <div class="section-heading"><h1>{localLabel(preset.layout,locale())}</h1><button class="text-button" onclick={onback}>{t('back')}</button></div>
  <SettingsPreview {preset} {seed} editable={false}/>
  <button class="primary start ready-start" type="button" onclick={onstart}>{t('navGame')} <Icon name="arrow"/></button>
  <div class="ranking-note ready-ranking">
    {#if ranked}
      <div class="ready-ranking-row">
        {@render newTabLink('/me?board='+ranked.key,t('leaderboard'))}
        {#if bestLabel}<span class="ready-best">{t('bestTime')} <strong>{bestLabel}</strong></span>{/if}
      </div>
      <p class="-mt-1">{t('submittedAutomatically')}</p>
    {:else}<p>{t('personalOnly')}</p>{/if}
  </div>
  <div class="ready-actions">
    <button class="text-button" onclick={onedit}>{t('editSetup')}</button>
    <button class="text-button" onclick={copy}>{t('copyLink')}</button>
    {#if added}<span>{t('presetSaved')}</span>
    {:else}<button class="text-button" onclick={onadd}>{t('addPreset')}</button>{/if}
  </div>
  <section class="ready-details"><h2>{t('playDetails')}</h2>
    {#if boardPage}
      <p class=" font-bold">{boardPage.english} · {boardPage.heading}</p>
      <p>{boardPage.detail}</p>
      <p>{@render newTabLink('/guide/variants',t('compareBoards'))}</p>
    {/if}
    <dl class="ready-rules">
      <div><dt>{t('sequence')}</dt><dd>{range(preset).join(' → ')}</dd></div>
      {#if preset.memory}<div><dt>{t('memory')}</dt><dd>{t('preview')} {preset.seconds} {t('seconds')}</dd></div>{/if}
      {#if preset.layout === '不規則多邊形'}<div><dt>{t('outline')}</dt><dd>{localLabel(outlineLabels[preset.outline ?? 'square'],locale())}</dd></div>{/if}
      {#if preset.motion}
        <div><dt>{t('motion')}</dt><dd>{localLabel(motionLabels[motionStyle],locale())}{#if motionStyle === 'rotate'} · {localLabel(directions[preset.direction ?? defaultDirection],locale())}{:else if motionStyle === 'wave'} · {localLabel(waveDirections[preset.waveDirection ?? defaultWaveDirection],locale())}{/if} · {locale() === 'en' ? localLabel(speedLabel(preset.speed ?? defaultSpeed),locale()) : speedLabel(preset.speed ?? defaultSpeed)+'速'}</dd></div>
      {/if}
      <div><dt>{t('enabled')}</dt><dd>{feedbackOptions.filter(option => option.enabled).map(option => option.label).join(locale() === 'en' ? ', ' : '、') || t('none')}</dd></div>
      <div><dt>{locale() === 'en' ? 'Disabled' : '關閉'}</dt><dd>{feedbackOptions.filter(option => !option.enabled).map(option => option.label).join(locale() === 'en' ? ', ' : '、') || t('none')}</dd></div>
    </dl>
  </section>
    <section class="ready-details"><h2>{t('exportBoard')}</h2>
      <div class="minor-tools export-actions" aria-busy={exporting}>
        <button class="secondary" disabled={exporting} onclick={reroll}>{t('regenerate')}</button>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('pdf')}>{t('downloadPdf')}</button>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('png')}>{t('downloadImage')}</button>
        <a class="text-button" href={localPath(batchUrl(preset))}>{t('batchPdf')}</a>
      </div>
      {#if file && imageUrl}
        <figure class="worksheet-inline">
          <img src={imageUrl} alt={locale() === 'en' ? localizedPresetName(preset,locale())+' worksheet' : preset.name+'的棋盤練習單'} width="1240" height="1754"/>
          <div class="minor-tools export-actions">
            {#if canShareImage}<button class="secondary" onclick={shareImage}>{t('shareImage')}</button>{/if}
            <button class="secondary" onclick={() => file && download(file)}>{t('savePng')}</button>
          </div>
          <figcaption class="note hold-to-save">{t('pressToSave')}</figcaption>
        </figure>
      {/if}
    </section>
    {#if message}<p role="status">{message}</p>{/if}
    {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="{t('setupLink')}" onfocus={e=>e.currentTarget.select()}/>{/if}
</section>

<script lang="ts">
  import { localizedPresetName, localizedChallengeTitle } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
  import { onMount } from 'svelte'
  import { slide } from 'svelte/transition'
  import SettingsPreview from './SettingsPreview.svelte'
  import Icon from './Icon.svelte'
  import { counts, customPresetName, defaultDirection, defaultLimit, defaultSpeed, directions, layouts, memorySeconds, rulesKey, type Preset } from './presets'
  import { defaultMotionStyle, defaultWaveDirection, motionLabels, motionStyleFor, motionStylesFor, outlineLabels, ringSpeed, rotationDirectionsFor, selectableSpeeds, speedLabel, waveDirections } from './preset-config'
  import { rankedChallenge, similarChallenge } from './official-challenges'
  import { ratingRows, resolveRatings, suggestedRatings, validRatings } from './ratings'
  import { batchUrl } from './share-settings'
  let { initial, draftName, fromReady, known, onsaveandstart, onsaveandbatch, onapply, onchallenge, oncancel }: {
    initial: Preset
    draftName?: string
    fromReady: boolean
    known: Preset[]
    onsaveandstart: (p: Preset) => void
    onsaveandbatch: (p: Preset) => void
    onapply: (p: Preset) => void
    onchallenge: (official: Preset, draft: Preset) => void
    oncancel: () => void
  } = $props()
  let draft = $state<Preset>()
  let name = $state('')
  let nameField = $state<HTMLInputElement>()
  let triedSaving = $state(false)
  let missingName = $derived(triedSaving && !name.trim())
  let expandMs = $state(180)
  function editorPreset(preset: Preset): Preset {
    const next = { ...preset, showErrors:false, speed:preset.speed ?? defaultSpeed,
      direction:preset.direction ?? defaultDirection, motionStyle:motionStyleFor(preset),
      waveDirection:preset.waveDirection ?? (preset.motion && motionStyleFor(preset) === 'wave' ? defaultWaveDirection : 'turning'),
      outline:preset.outline ?? 'square' } satisfies Preset
    if (preset.ratings) {
      const scale = resolveRatings(preset.ratings)
      next.ratings = {tiers:scale.tiers.map(tier=>({...tier})),fallback:scale.fallback}
    }
    return next
  }
  onMount(() => {
    draft = editorPreset(initial)
    expandMs = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180
    if (draftName !== undefined) name = draftName
    else if (initial.id === 'draft' || fromReady) name = initial.name === customPresetName ? '' : localizedPresetName(initial,locale())
  })
  export function captureLanguageDraft() {
    if (draft) return { preset:$state.snapshot(draft), name }
  }
  let invalid = $derived(draft && draft.letters && draft.count > 26)
  let invalidTime = $derived(draft?.countdown && (!Number.isInteger(draft.limit) || draft.limit < 1 || draft.limit > 3600))
  let invalidRatings = $derived(draft?.ratings && !validRatings(draft.ratings))
  let invalidSettings = $derived(invalid || invalidTime || invalidRatings)
  let speedChoices = $derived(selectableSpeeds.map(speed =>
    draft?.speed !== undefined && speedLabel(speed) === speedLabel(draft.speed) ? draft.speed : speed))
  let ranked = $derived(draft && !invalidSettings ? rankedChallenge(draft) : undefined)
  let recommendation = $derived(draft && !invalidSettings ? ranked ?? similarChallenge(draft) : undefined)
  let matchingPreset = $derived.by(() => {
    if (!draft || invalidSettings) return
    const key = rulesKey(draft)
    return known.find(preset => rulesKey(preset) === key)
  })

  function saveDraft(onSave: (preset: Preset) => void) {
    if (!draft || invalidSettings || matchingPreset) return
    const trimmedName = name.trim()
    if (!trimmedName) {
      triedSaving = true
      nameField?.focus()
      return
    }
    onSave({ ...draft, limit: draft.countdown ? draft.limit : defaultLimit, name: trimmedName })
  }

  function launchOfficial() {
    if (!draft || !recommendation) return
    onchallenge(recommendation.preset,{ ...$state.snapshot(draft), id:'draft', name:name.trim() || customPresetName })
  }

  function previewDraft() {
    if (!draft || invalidSettings) return
    onapply({
      ...draft, id:'draft', limit:draft.countdown ? draft.limit : defaultLimit,
      name:name.trim() || matchingPreset?.name || ranked?.preset.name || customPresetName
    })
  }

  function changeLayout(layout: Preset['layout']) {
    if (!draft || draft.layout === layout) return
    if (draft.speed === (draft.layout === '同心圓環' ? ringSpeed : defaultSpeed)) {
      draft.speed = layout === '同心圓環' ? ringSpeed : defaultSpeed
    }
    draft.layout = layout
    if (draft.motionStyle && !motionStylesFor(layout).includes(draft.motionStyle)) draft.motionStyle = defaultMotionStyle(layout)
    if (layout !== '不規則多邊形') draft.outline = 'square'
    if (draft.direction && !rotationDirectionsFor(layout).includes(draft.direction)) draft.direction = defaultDirection
    if (!counts[layout].includes(draft.count)) draft.count = counts[layout][0]
  }
</script>

{#if draft}
  <div class="editor">
    <div class="section-heading"><h1>{t('boardSettings')}</h1><button class="text-button" onclick={oncancel}>{fromReady ? t('backToReview') : t('backHome')}</button></div>
    <fieldset><legend>{t('boardType')}</legend><div class="choices">
      {#each layouts as layout}<button aria-pressed={draft.layout === layout} onclick={() => changeLayout(layout)}>{localLabel(layout,locale())}</button>{/each}
    </div></fieldset>
    <div class="editor-layout"><div class="editor-controls">
    <fieldset><legend>{t('cellCount')}</legend><div class="choices">
      {#each counts[draft.layout] as size}<button aria-pressed={draft.count === size} onclick={() => { if (draft) draft.count = size }}>{size}</button>{/each}
    </div></fieldset>
    {#if draft.layout === '不規則多邊形'}
      <label class="form-label">{t('boardOutline')}<select bind:value={draft.outline}>
        <option value="square">{outlineLabels.square}</option><option value="circle">{outlineLabels.circle}</option>
      </select></label>
    {/if}
    <div class="field-pair">
      <label>{t('symbols')}<select bind:value={draft.letters}><option value={false}>{t('numbers')}</option><option value={true}>{t('letters')}</option></select></label>
      <label>{t('sequence')}<select bind:value={draft.reverse}><option value={false}>{t('ascending')}</option><option value={true}>{t('descending')}</option></select></label>
    </div>
    {#if invalid}<p role="alert" class="note">{t('letterLimit')}</p>{/if}
    <div class="switch-list">
      <label>{t('markFound')}<input type="checkbox" bind:checked={draft.mark}></label>
      <div class="option-group">
        <label>{t('motion')}<input type="checkbox" aria-controls="motion-options" aria-expanded={draft.motion} bind:checked={draft.motion}></label>
        {#if draft.motion}<div id="motion-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>{t('motionType')}<select bind:value={draft.motionStyle}>
            {#each motionStylesFor(draft.layout) as style}<option value={style}>{localLabel(motionLabels[style],locale())}</option>{/each}
          </select></label>
          <label>{t('speed')}<select bind:value={draft.speed}>
            {#each speedChoices as speed}<option value={speed}>{localLabel(speedLabel(speed),locale())}</option>{/each}
          </select></label>
          {#if draft.motionStyle === 'rotate'}
            <label>{t('rotationDirection')}<select bind:value={draft.direction}>
              {#each rotationDirectionsFor(draft.layout) as direction}<option value={direction}>{localLabel(directions[direction],locale())}</option>{/each}
            </select></label>
          {:else if draft.motionStyle === 'wave'}
            {#if draft.waveDirection && draft.waveDirection !== 'turning'}
              <label>{t('waveDirection')}<select bind:value={draft.waveDirection}>
                <option value={draft.waveDirection}>{t('oldSetting')} {waveDirections[draft.waveDirection]}</option>
                <option value="turning">{waveDirections.turning}</option>
              </select></label>
            {/if}
          {/if}
        </div>{/if}
      </div>
      <label>{t('showTarget')}<input type="checkbox" bind:checked={draft.showTarget}></label>
      <label>{t('flashErrors')}<input type="checkbox" bind:checked={draft.flashErrors}></label>
      <div class="option-group">
        <label>{t('memoryPreview')}<input type="checkbox" aria-controls="memory-options" aria-expanded={draft.memory} bind:checked={draft.memory}></label>
        {#if draft.memory}<div id="memory-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>{t('memorySeconds')}<select bind:value={draft.seconds}>{#each memorySeconds as s}<option value={s}>{s} {t('seconds')}</option>{/each}</select></label>
        </div>{/if}
      </div>
      <div class="option-group">
        <label>{t('timeLimit')}<input type="checkbox" aria-controls="limit-options" aria-expanded={draft.countdown} bind:checked={draft.countdown}></label>
        {#if draft.countdown}<div id="limit-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>{t('limitSeconds')}<input type="number" min="1" max="3600" step="1" bind:value={draft.limit}></label>
          {#if invalidTime}<p class="note" role="alert">{t('invalidLimit')}</p>{/if}
        </div>{/if}
      </div>
    </div>
    <details class="rule-summary rating-settings">
      <summary>{t('timeRating')}</summary>
      <p>{t('ratingDefaults')}</p>
      {#if draft.ratings}
        {#each draft.ratings.tiers as tier, index}
          <div class="field-pair">
            <label>{t('threshold')} {index + 1}{t('secondsParen')}<input type="number" min="0.5" max="3600" step="0.5" bind:value={tier.seconds}></label>
            <label>{t('rating')} {index + 1}<input type="text" maxlength="16" bind:value={tier.title}></label>
          </div>
        {/each}
        <label class="form-label">{t('aboveLastThreshold')}<input type="text" maxlength="16" bind:value={draft.ratings.fallback}></label>
        <button class="text-button" onclick={() => { if (draft) draft.ratings = undefined }}>{t('resetThresholds')}</button>
      {:else}
        <dl class="rating-preview">{#each ratingRows(suggestedRatings(draft)) as row}<div><dt>{localLabel(row.title,locale())}</dt><dd>{row.time} {t('seconds')}</dd></div>{/each}</dl>
        <button class="text-button" onclick={() => { if (draft) draft.ratings = suggestedRatings(draft) }}>{t('customThresholds')}</button>
      {/if}
    </details>
    {#if invalidRatings}<p class="note" role="alert">{t('invalidThresholds')}</p>{/if}
    <label class="form-label">{t('presetName')}<input type="text" maxlength="32" bind:this={nameField} bind:value={name} placeholder="{t('nameThisSetup')}" aria-invalid={missingName} aria-describedby={missingName ? 'preset-name-error' : undefined}></label>
    {#if missingName}<p class="note" id="preset-name-error" role="alert">{t('enterPresetName')}</p>{/if}
    {#if recommendation}
      <div class="editor-recommendation">
        <div aria-live="polite">
          <p>{t('thisSetup')} {ranked ? t('matchesOfficial') : t('similarToOfficial')} <strong>{localizedChallengeTitle(recommendation,locale())}</strong>{locale() === 'en' ? '.' : '。'}</p>
          <p class="ranking-note">{ranked ? t('submittedAutomatically') : t('customWorldRanking')}</p>
        </div>
        <button class="text-button" type="button" aria-label={t('tryOfficialAria') + localizedChallengeTitle(recommendation,locale()) + '」'}
          onclick={launchOfficial}>{t('tryOfficial')} <Icon name="arrow"/></button>
      </div>
    {/if}
    <div class="editor-action-area">
      <div class="actions editor-actions">
        <button class="secondary" disabled={!!matchingPreset || invalidSettings} onclick={() => saveDraft(onsaveandstart)}>{matchingPreset ? t('presetExists') : t('saveAndStart')}</button>
        <button class="primary" disabled={invalidSettings} onclick={previewDraft}>{t('previewSetup')}</button>
        {#if matchingPreset}
          <a class="text-button editor-batch-action" href={localPath(batchUrl(matchingPreset))}>{t('goToWorksheets')}</a>
        {:else}
          <button class="text-button editor-batch-action" disabled={invalidSettings} onclick={() => saveDraft(onsaveandbatch)}>{t('saveAndGoToWorksheets')}</button>
        {/if}
      </div>
    </div>
    </div><SettingsPreview preset={draft}/></div>
  </div>
{/if}

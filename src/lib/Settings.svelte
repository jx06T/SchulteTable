<script lang="ts">
  import { onMount } from 'svelte'
  import { slide } from 'svelte/transition'
  import SettingsPreview from './SettingsPreview.svelte'
  import { counts, customPresetName, defaultDirection, defaultLimit, defaultSpeed, directions, layouts, memorySeconds, rulesKey, type Preset } from './presets'
  import { defaultMotionStyle, defaultWaveDirection, motionLabels, motionSpeeds, motionStyleFor, motionStylesFor, outlineLabels, ringSpeed, speedLabel, waveDirections } from './preset-config'
  import { ratingRows, resolveRatings, suggestedRatings, validRatings } from './ratings'
  import { batchUrl } from './share-settings'
  let { initial, fromReady, known, onsaveandstart, onsaveandbatch, onapply, oncancel }: {
    initial: Preset
    fromReady: boolean
    known: Preset[]
    onsaveandstart: (p: Preset) => void
    onsaveandbatch: (p: Preset) => void
    onapply: (p: Preset) => void
    oncancel: () => void
  } = $props()
  let draft = $state<Preset>()
  let name = $state('')
  let nameField = $state<HTMLInputElement>()
  let triedSaving = $state(false)
  let missingName = $derived(triedSaving && !name.trim())
  let expandMs = $state(180)
  onMount(() => {
    draft = { ...initial, speed:initial.speed ?? defaultSpeed, direction:initial.direction ?? defaultDirection,
      motionStyle:motionStyleFor(initial), waveDirection:initial.waveDirection ?? defaultWaveDirection, outline:initial.outline ?? 'square' }
    if (initial.ratings) {
      const scale = resolveRatings(initial.ratings)
      draft.ratings = {tiers:scale.tiers.map(tier=>({...tier})),fallback:scale.fallback}
    }
    expandMs = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180
    if (initial.id === 'draft' || fromReady) name = initial.name === customPresetName ? '' : initial.name
  })
  let invalid = $derived(draft && draft.letters && draft.count > 26)
  let invalidTime = $derived(draft?.countdown && (!Number.isInteger(draft.limit) || draft.limit < 1 || draft.limit > 3600))
  let invalidRatings = $derived(draft?.ratings && !validRatings(draft.ratings))
  let invalidSettings = $derived(invalid || invalidTime || invalidRatings)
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

  function changeLayout(layout: Preset['layout']) {
    if (!draft || draft.layout === layout) return
    if (draft.speed === (draft.layout === '同心圓環' ? ringSpeed : defaultSpeed)) {
      draft.speed = layout === '同心圓環' ? ringSpeed : defaultSpeed
    }
    draft.layout = layout
    if (draft.motionStyle && !motionStylesFor(layout).includes(draft.motionStyle)) draft.motionStyle = defaultMotionStyle(layout)
    if (layout !== '不規則多邊形') draft.outline = 'square'
    if (layout !== '同心圓環' && draft.direction === 'alternating') draft.direction = defaultDirection
    if (!counts[layout].includes(draft.count)) draft.count = counts[layout][0]
  }
</script>

{#if draft}
  <div class="editor">
    <div class="section-heading"><h2>自訂設定</h2><button class="text-button" onclick={oncancel}>{fromReady ? '返回開局確認' : '回到首頁'}</button></div>
    <div class="editor-layout"><div class="editor-controls">
    <fieldset><legend>棋盤版型</legend><div class="choices">
      {#each layouts as layout}<button aria-pressed={draft.layout === layout} onclick={() => changeLayout(layout)}>{layout}</button>{/each}
    </div></fieldset>
    <fieldset><legend>格數</legend><div class="choices">
      {#each counts[draft.layout] as size}<button aria-pressed={draft.count === size} onclick={() => { if (draft) draft.count = size }}>{size}</button>{/each}
    </div></fieldset>
    {#if draft.layout === '不規則多邊形'}
      <label class="form-label">棋盤外框<select bind:value={draft.outline}>
        <option value="square">{outlineLabels.square}</option><option value="circle">{outlineLabels.circle}</option>
      </select></label>
    {/if}
    <div class="field-pair">
      <label>符號<select bind:value={draft.letters}><option value={false}>數字</option><option value={true}>字母 A–Z</option></select></label>
      <label>順序<select bind:value={draft.reverse}><option value={false}>升序</option><option value={true}>降序</option></select></label>
    </div>
    {#if invalid}<p role="alert" class="note">字母模式最多 26 格，請調低格數或改用數字。</p>{/if}
    <div class="switch-list">
      <label>標記找到的<input type="checkbox" bind:checked={draft.mark}></label>
      <div class="option-group">
        <label>動態<input type="checkbox" aria-controls="motion-options" aria-expanded={draft.motion} bind:checked={draft.motion}></label>
        {#if draft.motion}<div id="motion-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>動態類型<select bind:value={draft.motionStyle}>
            {#each motionStylesFor(draft.layout) as style}<option value={style}>{motionLabels[style]}</option>{/each}
          </select></label>
          <label>速度<select bind:value={draft.speed}>{#each motionSpeeds as speed}<option value={speed}>{speedLabel(speed)}</option>{/each}</select></label>
          {#if draft.motionStyle === 'rotate'}
            <label>旋轉方向<select bind:value={draft.direction}>
              <option value="cw">{directions.cw}</option><option value="ccw">{directions.ccw}</option>
              {#if draft.layout === '同心圓環'}<option value="alternating">{directions.alternating}</option>{/if}
            </select></label>
          {:else if draft.motionStyle === 'wave'}
            <label>波浪方向<select bind:value={draft.waveDirection}>
              {#each Object.entries(waveDirections) as [direction, label]}<option value={direction}>{label}</option>{/each}
            </select></label>
          {/if}
        </div>{/if}
      </div>
      <label>顯示尋找目標<input type="checkbox" bind:checked={draft.showTarget}></label>
      <label>顯示誤點數量<input type="checkbox" bind:checked={draft.showErrors}></label>
      <label>誤點時變色<input type="checkbox" bind:checked={draft.flashErrors}></label>
      <div class="option-group">
        <label>記憶預覽<input type="checkbox" aria-controls="memory-options" aria-expanded={draft.memory} bind:checked={draft.memory}></label>
        {#if draft.memory}<div id="memory-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>記憶秒數<select bind:value={draft.seconds}>{#each memorySeconds as s}<option value={s}>{s} 秒</option>{/each}</select></label>
        </div>{/if}
      </div>
      <div class="option-group">
        <label>倒數限時<input type="checkbox" aria-controls="limit-options" aria-expanded={draft.countdown} bind:checked={draft.countdown}></label>
        {#if draft.countdown}<div id="limit-options" class="sub-option" transition:slide={{duration:expandMs}}>
          <label>限時秒數<input type="number" min="1" max="3600" step="1" bind:value={draft.limit}></label>
          {#if invalidTime}<p class="note" role="alert">請輸入 1 至 3600 的整數秒數。</p>{/if}
        </div>{/if}
      </div>
    </div>
    <details class="rule-summary rating-settings">
      <summary>用時評價</summary>
      <p>預設門檻會依格數、順序、符號與動態調整。</p>
      {#if draft.ratings}
        {#each draft.ratings.tiers as tier, index}
          <div class="field-pair">
            <label>門檻 {index + 1}（秒）<input type="number" min="0.5" max="3600" step="0.5" bind:value={tier.seconds}></label>
            <label>評價 {index + 1}<input type="text" maxlength="16" bind:value={tier.title}></label>
          </div>
        {/each}
        <label class="form-label">超過最後門檻<input type="text" maxlength="16" bind:value={draft.ratings.fallback}></label>
        <button class="text-button" onclick={() => { if (draft) draft.ratings = undefined }}>恢復預設門檻</button>
      {:else}
        <dl class="rating-preview">{#each ratingRows(suggestedRatings(draft)) as row}<div><dt>{row.title}</dt><dd>{row.time} 秒</dd></div>{/each}</dl>
        <button class="text-button" onclick={() => { if (draft) draft.ratings = suggestedRatings(draft) }}>自訂評價門檻</button>
      {/if}
    </details>
    {#if invalidRatings}<p class="note" role="alert">門檻須依序增加，每格以 0.5 秒為單位，並填寫各級評價。</p>{/if}
    <label class="form-label">預設名稱<input type="text" maxlength="32" bind:this={nameField} bind:value={name} placeholder="為這組設定命名" aria-invalid={missingName} aria-describedby={missingName ? 'preset-name-error' : undefined}></label>
    {#if missingName}<p class="note" id="preset-name-error" role="alert">請輸入預設名稱。</p>{/if}
    <div class="editor-action-area">
      <div class="actions editor-actions">
        <button class="secondary" disabled={!!matchingPreset || invalidSettings} onclick={() => saveDraft(onsaveandstart)}>{matchingPreset ? '已經是預設' : '儲存並開始'}</button>
        <button class="primary" disabled={invalidSettings} onclick={() => draft && onapply({ ...draft, limit: draft.countdown ? draft.limit : defaultLimit, id: 'draft', name: name.trim() || customPresetName })}>開始遊戲</button>
        {#if matchingPreset}
          <a class="text-button editor-batch-action" href={batchUrl(matchingPreset)}>前往批量生成</a>
        {:else}
          <button class="text-button editor-batch-action" disabled={invalidSettings} onclick={() => saveDraft(onsaveandbatch)}>儲存並前往批量生成</button>
        {/if}
      </div>
    </div>
    </div><SettingsPreview preset={draft}/></div>
  </div>
{/if}

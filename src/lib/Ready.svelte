<script lang="ts">
  import { onDestroy } from 'svelte'
  import SettingsPreview from './SettingsPreview.svelte'
  import Icon from './Icon.svelte'
  import { boardPageFor } from './board-pages'
  import { rankedChallenge } from './official-challenges'
  import { defaultDirection, defaultSpeed, directions, range, type Preset } from './presets'
  import { defaultWaveDirection, motionLabels, motionStyleFor, outlineLabels, speedLabel, waveDirections } from './preset-config'
  import { batchUrl, gameUrl } from './share-settings'
  import { randomSeed } from './board-layout'
  import { download, imageDataUrl } from './images'
  import { worksheetImage, worksheetPdf } from './worksheet-files'
  let { preset, added, onadd, onstart, onback, onedit }: {
    preset: Preset; added: boolean; onadd: () => void; onstart: () => void; onback: () => void; onedit: () => void
  } = $props()
  let message = $state('')
  let manualUrl = $state('')
  let seed = $state(randomSeed())
  let file = $state<File>()
  let imageUrl = $state('')
  let canShareImage = $derived(!!file && !!navigator.canShare?.({files:[file]}))
  let disposed = false
  let exporting = $state(false)
  let boardPage = $derived(boardPageFor(preset.layout))
  let ranked = $derived(rankedChallenge(preset))
  let motionStyle = $derived(motionStyleFor(preset))
  let feedbackOptions = $derived([
    { label: '標記找到的', enabled: preset.mark },
    { label: '目標提示', enabled: preset.showTarget },
    { label: '誤點變色', enabled: preset.flashErrors }
  ])
  async function copy() {
    const url = gameUrl(preset,location.origin)
    try { await navigator.clipboard.writeText(url); message = '已複製設定連結。' }
    catch { manualUrl = url; message = '可選取下方網址並複製。' }
  }
  async function exportBoard(format: 'pdf' | 'png') {
    if (exporting) return
    exporting = true
    try {
      if (format === 'pdf') {
        const pdf = await worksheetPdf(preset,[seed],1)
        if (!disposed) download(pdf)
      } else {
        const image = await worksheetImage(preset,seed)
        const preview = await imageDataUrl(image)
        if (disposed) return
        file = image
        imageUrl = preview
        if (matchMedia('(pointer: fine)').matches) download(image)
      }
      message = format === 'pdf' ? '已匯出棋盤練習單。' : '棋盤圖片已產生。'
    } catch {
      message = '無法匯出棋盤練習單，請再試一次。'
    } finally {
      exporting = false
    }
  }
  async function shareImage() {
    if (!file) return
    try { await navigator.share({files:[file]}) }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) message = '分享未完成，可以儲存 PNG。' }
  }
  function clearImage() {
    imageUrl = ''
    file = undefined
  }
  function reroll() {
    seed = randomSeed()
    clearImage()
    message = '已重新生成題目。'
  }
  onDestroy(() => { disposed = true })
</script>
<section class="interior ready-page">
  <div class="section-heading"><h1>開局確認</h1><button class="text-button" onclick={onback}>返回</button></div>
  <SettingsPreview {preset} {seed} editable={false}/>
  <p class="note ranking-note">
    {#if ranked}官方挑戰 · 完成後自動提交排名 · <a class="text-button" href={'/me?board='+ranked.key}>查看排行榜</a>
    {:else}只記錄個人成績{/if}
  </p>
  <button class="primary start" onclick={onstart}>開始遊戲 <Icon name="arrow"/></button>
  <div class="minor-tools">
    <button class="text-button" onclick={onedit}>修改設定</button>
    <button class="text-button" onclick={copy}>複製挑戰連結</button>
    <button class="text-button" disabled={added} onclick={onadd}>{added ? '已經是預設' : '加入預設'}</button>
  </div>
  <section class="rule-summary ready-details"><h2>玩法細節</h2>
    {#if boardPage}
      <p class="note">{boardPage.english} · {boardPage.heading}</p>
      <p>{boardPage.detail}</p>
    {/if}
    <dl class="ready-rules">
      <div><dt>順序</dt><dd>{range(preset).join(' → ')}</dd></div>
      {#if preset.layout === '不規則多邊形'}<div><dt>外框</dt><dd>{outlineLabels[preset.outline ?? 'square']}</dd></div>{/if}
      {#if preset.motion}
        <div><dt>動態</dt><dd>{motionLabels[motionStyle]}{#if motionStyle === 'rotate'} · {directions[preset.direction ?? defaultDirection]}{:else if motionStyle === 'wave'} · {waveDirections[preset.waveDirection ?? defaultWaveDirection]}{/if} · 速度 {speedLabel(preset.speed ?? defaultSpeed)}</dd></div>
      {/if}
      <div><dt>啟用</dt><dd>{feedbackOptions.filter(option => option.enabled).map(option => option.label).join('、') || '無'}</dd></div>
      <div><dt>關閉</dt><dd>{feedbackOptions.filter(option => !option.enabled).map(option => option.label).join('、') || '無'}</dd></div>
    </dl>
  </section>
    <section class="rule-summary ready-details"><h2>匯出棋盤</h2>
      <div class="minor-tools export-actions" aria-busy={exporting}>
        <button class="secondary" disabled={exporting} onclick={reroll}>重新生成</button>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('pdf')}>下載 PDF</button>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('png')}>下載圖片</button>
        <a class="text-button" href={batchUrl(preset)}>批量生成 PDF</a>
      </div>
      {#if file && imageUrl}
        <figure class="worksheet-inline">
          <img src={imageUrl} alt={preset.name+'的棋盤練習單'} width="1240" height="1754"/>
          <div class="minor-tools export-actions">
            {#if canShareImage}<button class="secondary" onclick={shareImage}>分享圖片</button>{/if}
            <button class="secondary" onclick={() => file && download(file)}>儲存 PNG</button>
          </div>
          <figcaption class="note hold-to-save">在手機上長按圖片即可儲存。</figcaption>
        </figure>
      {/if}
    </section>
    {#if message}<p role="status">{message}</p>{/if}
    {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="設定連結" onfocus={e=>e.currentTarget.select()}/>{/if}
</section>

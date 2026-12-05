<script lang="ts">
  import { tick } from 'svelte'
  import SettingsPreview from './SettingsPreview.svelte'
  import BoardWorksheet from './BoardWorksheet.svelte'
  import { defaultDirection, defaultSpeed, directions, range, type Preset } from './presets'
  import { speedLabel } from './preset-config'
  import { gameUrl } from './share-settings'
  import { exportWorksheet } from './worksheet-export'
  let { preset, added, onadd, onstart, onback }: {preset: Preset; added:boolean; onadd:()=>void; onstart:()=>void; onback:()=>void} = $props()
  let message = $state('')
  let manualUrl = $state('')
  let worksheet = $state<HTMLElement>()
  let qr = $state('')
  let exporting = $state(false)
  let feedbackOptions = $derived([
    { label: '完成標記', enabled: preset.mark },
    { label: '目標提示', enabled: preset.showTarget },
    { label: '顯示誤點數量', enabled: preset.showErrors },
    { label: '誤點變色', enabled: preset.flashErrors }
  ])
  async function copy() {
    const url = gameUrl(preset)
    try { await navigator.clipboard.writeText(url); message = '已複製設定連結。' }
    catch { manualUrl = url; message = '可選取下方網址並複製。' }
  }
  async function exportBoard(format: 'pdf' | 'png') {
    if (exporting || !worksheet) return
    exporting = true
    try {
      const { toDataURL } = await import('qrcode')
      qr = await toDataURL(gameUrl(preset), { scale: 6, margin: 4 })
      await tick()
      await exportWorksheet(worksheet, format)
      message = '已匯出棋盤練習單。'
    } catch {
      message = '無法匯出棋盤練習單，請再試一次。'
    } finally {
      exporting = false
    }
  }
</script>
<section class="interior ready-page">
  <div class="section-heading"><h1>開局確認</h1><button class="text-button" onclick={onback}>返回</button></div>
  <SettingsPreview {preset} editable={false}/>
  <button class="primary start" onclick={onstart}>開始遊戲 <span aria-hidden="true">↗</span></button>
  <details class="rule-summary"><summary>玩法細節</summary>
    <dl class="ready-rules">
      <div><dt>順序</dt><dd>{range(preset).join(' → ')}</dd></div>
      {#if preset.motion}<div><dt>動態</dt><dd>{preset.layout === '隨機散佈' ? '漂移' : directions[preset.direction ?? defaultDirection]} · 速度 {speedLabel(preset.speed ?? defaultSpeed)}</dd></div>{/if}
      <div><dt>啟用</dt><dd>{feedbackOptions.filter(option => option.enabled).map(option => option.label).join('、') || '無'}</dd></div>
      <div><dt>關閉</dt><dd>{feedbackOptions.filter(option => !option.enabled).map(option => option.label).join('、') || '無'}</dd></div>
    </dl>
  </details>
    <div class="minor-tools"><button class="text-button" onclick={copy}>複製設定連結</button><button class="text-button" disabled={added} onclick={onadd}>{added ? '已經是預設' : '加入預設'}</button></div>
    <details class="rule-summary"><summary>匯出棋盤</summary>
      <div class="minor-tools export-actions" aria-busy={exporting}>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('pdf')}>下載 PDF</button>
        <button class="secondary" disabled={exporting} onclick={() => exportBoard('png')}>下載圖片</button>
      </div>
    </details>
    <BoardWorksheet {preset} {qr} bind:element={worksheet}/>
    {#if message}<p role="status">{message}</p>{/if}
    {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="設定連結" onfocus={e=>e.currentTarget.select()}/>{/if}
</section>

<script lang="ts">
  import { onMount } from 'svelte'
  import { clock, type RoundPreview } from './round'
  import { range } from './presets'
  import { pngFile, download } from './images'
  import { gameUrl } from './share-settings'
  import { ratingFor } from './ratings'
  let { result, onhome, onrestart, onhistory }: { result: RoundPreview; onhome: () => void; onrestart: () => void; onhistory: () => void } = $props()
  let card: HTMLElement
  let file = $state<File>()
  let message = $state('')
  let canShare = $state(false)
  let manualUrl = $state('')
  let title = $derived(result.abandoned ? '下次再戰' : result.record ? ratingFor(result.elapsed,result.game.ratings) : result.expired ? '時間到' : '結果預覽')
  onMount(() => {
    async function prepare() {
      try {
        await card.querySelector('img')?.decode()
        file = await pngFile(card,'Schulte-本局結果')
        canShare = !!navigator.canShare?.({files:[file]})
      } catch { message = '此瀏覽器無法產生分享圖。' }
    }
    void prepare()
  })
  async function share() {
    if (!file) return
    try { await navigator.share({files:[file], title:'Schulte Table · 本局結果'}) }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) message = '分享未完成，可以下載分享圖。' }
  }
  async function shareGame() {
    const url = gameUrl(result.game)
    try {
      await navigator.clipboard.writeText(url)
      manualUrl = ''
      message = '已複製含本局設定的遊戲連結。'
    } catch {
      manualUrl = url
      message = '可選取下方遊戲連結並複製。'
    }
  }
</script>
<section class="interior result-page">
  <article class="share-card" bind:this={card}>
    <header><strong>Schulte Table</strong><span>{result.abandoned ? '已放棄' : result.record ? '已完成' : '未完成'}</span></header>
    <div class="card-body">
      <div class="board-photo">{#if result.image}<img src={result.image} alt="本局結束時的棋盤"/>{:else}<small>棋盤擷取失敗</small>{/if}</div>
      <div class="card-score">
        <h1>{title}</h1>
        <small>本局用時</small><b>{clock(result.elapsed)}</b>
        {#if result.game.showErrors}<span>誤點 {result.errors ?? 0} 次</span>{/if}
      </div>
    </div>
    <footer><strong>{result.game.name} · {result.game.count} 格</strong>
      <span>順序 {range(result.game).join(' → ')}　·　{result.game.motion ? '動態' : '靜止'}　·　{result.game.countdown ? '限時 '+result.game.limit+' 秒' : '正向計時'}{result.game.memory ? '　·　記憶 '+result.game.seconds+' 秒' : ''}</span>
      {#if !result.record && result.found !== undefined}<span>完成 {result.found} / {result.game.count} 格</span>{/if}
    </footer>
  </article>
  <div class="result-actions">
    {#if canShare}<button class="primary" onclick={share}>分享結果</button>{/if}
    <button class="secondary" disabled={!file} onclick={() => file && download(file)}>下載分享圖</button>
    <button class="secondary" onclick={shareGame}>分享遊戲</button>
  </div>
  <div class="result-actions">
    <button class="secondary" onclick={onhistory}>歷史紀錄</button>
    <button class="secondary" onclick={onhome}>回到首頁</button>
    <button class="primary" onclick={onrestart}>重新開始</button>
  </div>
  {#if message}<p role="status">{message}</p>{/if}
  {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="遊戲連結" onfocus={event => event.currentTarget.select()}/>{/if}
  {#if !result.record}<p class="note">{result.abandoned ? '放棄的對局不會列入歷史紀錄。' : '限時內未完成的對局不會列入歷史紀錄。'}</p>{/if}
</section>

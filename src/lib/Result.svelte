<script lang="ts">
  import { onMount } from 'svelte'
  import { clock, compareRoundTimes, type CompletedRound, type RoundPreview } from './round'
  import { range } from './presets'
  import { download, imageDataUrl } from './images'
  import { resultImage } from './result-image'
  import { sharedResultFromRound, sharedResultText, sharedResultTitle, sharedResultUrl } from './result-sharing'
  import { gameUrl } from './share-settings'
  import { ratingFor } from './ratings'
  let { result, rounds, onhome, onrestart, onhistory }: {
    result: RoundPreview; rounds: readonly CompletedRound[]; onhome: () => void; onrestart: () => void; onhistory: () => void
  } = $props()
  let file = $state<File>()
  let imageUrl = $state('')
  let message = $state('')
  let manualUrl = $state('')
  let title = $derived(result.abandoned ? '下次再戰' : result.record ? ratingFor(result.elapsed,result.game.ratings) : result.expired ? '時間到' : '結果預覽')
  let sharedResult = $derived(sharedResultFromRound(result))
  let shareData = $derived(file && {
    files:[file],
    url:import.meta.env.MODE === 'worker' && sharedResult ? sharedResultUrl(sharedResult,location.origin) : gameUrl(result.game,location.origin),
    title:sharedResult ? sharedResultTitle(sharedResult) : 'Schulte Table · 本局結果',
    text:sharedResult ? sharedResultText(sharedResult) : `來試試 Schulte Table 的「${result.game.name}」挑戰！`
  })
  let canShare = $derived(!!shareData && typeof navigator.share === 'function' && !!navigator.canShare?.(shareData))
  let { previous, best } = $derived(compareRoundTimes(result,rounds))
  onMount(() => {
    let disposed = false
    async function prepare() {
      try {
        const output = await resultImage(result,title)
        if (disposed) return
        file = output
        const preview = await imageDataUrl(output)
        if (!disposed) imageUrl = preview
      } catch { message = '此瀏覽器無法產生分享圖。' }
    }
    void prepare()
    return () => { disposed = true }
  })
  async function share() {
    if (!shareData) return
    try { await navigator.share(shareData) }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) message = '分享未完成，可以下載分享圖。' }
  }
  async function shareGame() {
    const url = gameUrl(result.game,location.origin)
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
  {#if imageUrl}
    <article>
      <h1 class="sr-only">{title}</h1>
      <img class="share-image" src={imageUrl} alt={'Schulte Table · '+title+' · '+clock(result.elapsed)} width="900" height="1200">
    </article>
    <p class="note hold-to-save">長按圖片即可儲存或分享。</p>
  {:else}
  <article class="share-card">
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
  {/if}
  <div class="result-actions">
    {#if canShare}<button class="primary" onclick={share}>分享結果</button>{/if}
    <button class="secondary" disabled={!file} onclick={() => file && download(file)}>下載分享圖</button>
    <button class="secondary" onclick={shareGame}>分享遊戲</button>
  </div>
  <div class="result-actions">
    <button class="secondary" onclick={onhistory}>查看歷史紀錄</button>
    <button class="secondary" onclick={onhome}>回到首頁</button>
    <button class="primary" onclick={onrestart}>重新開始</button>
  </div>
  {#if best}
    <section class="round-comparison">
      <h2>同設定成績</h2>
      <dl>
        <div>
          <dt>上一局</dt>
          <dd>{#if previous}<strong>{clock(previous.elapsed)}</strong>{:else}尚無紀錄{/if}</dd>
        </div>
        <div>
          <dt>最佳成績{#if best.id === result.record?.id}（本局）{/if}</dt>
          <dd><strong>{clock(best.elapsed)}</strong></dd>
        </div>
      </dl>
    </section>
  {/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="遊戲連結" onfocus={event => event.currentTarget.select()}/>{/if}
  {#if !result.record}<p class="note">{result.abandoned ? '放棄的對局不會列入歷史紀錄。' : '限時內未完成的對局不會列入歷史紀錄。'}</p>{/if}
</section>

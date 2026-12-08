<script lang="ts">
  import { clock, compareRoundTimes, type CompletedRound, type RoundPreview } from './round'
  import { rankedChallenge, challengesFor, difficultyNames } from './official-challenges'
  import { range } from './presets'
  import { download, imageDataUrl } from './images'
  import { resultImage } from './result-image'
  import { publicNickname, sharedResultFromRound } from './result-sharing'
  import { readNickname } from './player-local'
  import { boardPath } from './share-settings'
  import { sizeLabel } from './preset-summary'
  import ScoreShare from './ScoreShare.svelte'
  import Rankings from './Rankings.svelte'
  import LeaderboardNickname from './LeaderboardNickname.svelte'
  import { readRankReceipt, readRankStatus } from './ranking-client'
  import type { BoardStanding, RankStatus } from './ranking'
  import { ratingFor } from './ratings'
  let { result, rounds, rankingRevision, fromHistory, onhome, onrestart, onhistory }: {
    result: RoundPreview; rounds: readonly CompletedRound[]; rankingRevision: number; fromHistory: boolean
    onhome: () => void; onrestart: () => void; onhistory: () => void
  } = $props()
  let file = $state<File>()
  let imageUrl = $state('')
  let message = $state('')
  let nickname = $state(readNickname())
  let title = $derived(result.abandoned ? '下次再戰' : result.record ? ratingFor(result.elapsed,result.game.ratings) : result.expired ? '時間到' : '結果預覽')
  let sharedResult = $derived(sharedResultFromRound(result))
  let { previous, previousBest, best } = $derived(compareRoundTimes(result,rounds))
  let latest = $derived(!!result.record && !rounds.some(round => round.completedAt > result.record!.completedAt))
  let improvement = $derived(latest && previousBest ? previousBest.elapsed-result.elapsed : 0)
  let official = $derived(rankedChallenge(result.game,result.record && (result.record.layoutVersion ?? 1)))
  let rankStatus = $state<RankStatus>()
  let ownStanding = $state<BoardStanding | null>(null)
  let nicknameRevision = $state(0)
  let receiptId = $state('')
  let showNickname = $derived(!!ownStanding?.listed && ownStanding.boardKey === official?.key &&
    !ownStanding.nickname && !publicNickname(nickname))
  const rankMessages: Record<RankStatus,string> = {
    pending:'排名成績等待上傳，連線後會自動重試。',
    accepted:'本局已計入官方榜。',
    review:'本局用時正在審核。',
    expired:'排名提交期限已過，本局已保留為個人成績。',
    rejected:'本局已保留為個人成績。'
  }
  $effect(() => {
    const record = result.record
    rankingRevision
    const receipt = record && readRankReceipt(record.id)
    rankStatus = receipt?.status
    receiptId = receipt?.id ?? ''
    if (!receipt || receipt.status === 'pending' || receipt.status === 'expired') return
    const controller = new AbortController()
    void readRankStatus(receipt.id,controller.signal).then(({status}) => {
      if (!controller.signal.aborted) rankStatus = status
    },() => {})
    return () => controller.abort()
  })
  let suggestion = $derived.by(() => {
    const options = challengesFor(result.game.layout)
    if (official) {
      const index = options.findIndex(option => option.preset.id === official.preset.id)
      return options[index+1] ?? options.find(option => option !== official && option.difficulty === 'hard')
    }
    return [...options].sort((a,b) => Math.abs(a.preset.count-result.game.count)-Math.abs(b.preset.count-result.game.count))[0]
  })
  $effect(() => {
    const snapshot = result, heading = title, signature = nickname
    file = undefined
    let disposed = false
    async function prepare() {
      try {
        const output = await resultImage(snapshot,heading,signature)
        if (disposed) return
        file = output
        const preview = await imageDataUrl(output)
        if (!disposed) imageUrl = preview
      } catch { if (!disposed) message = '此瀏覽器無法產生分享圖。' }
    }
    void prepare()
    return () => { disposed = true }
  })
</script>
<section class="interior result-page">
  {#if imageUrl}
    <article>
      <h1 class="sr-only">{title}</h1>
      <img class="share-image" src={imageUrl} alt={[nickname,'Schulte Table',title,clock(result.elapsed),'誤點 '+(result.errors ?? 0)+' 次'].filter(Boolean).join(' · ')} width="900" height="1200">
    </article>
    <p class="note hold-to-save">在手機上長按圖片即可儲存。</p>
  {:else}
  <article class="share-card">
    <header><strong>Schulte Table</strong><span>{result.abandoned ? '已放棄' : result.record ? '已完成' : '未完成'}</span></header>
    <div class="card-body">
      <div class="board-photo">{#if result.image}<img src={result.image} alt="本局結束時的棋盤"/>{:else}<small>棋盤擷取失敗</small>{/if}</div>
      <div class="card-score">
        <h1>{title}</h1>
        <small>本局用時</small><b>{clock(result.elapsed)}</b>
        <span>誤點 {result.errors ?? 0} 次</span>
      </div>
    </div>
    <footer><strong>{result.game.name} · {result.game.count} 格</strong>
      <span>順序 {range(result.game).join(' → ')}　·　{result.game.motion ? '動態' : '靜止'}　·　{result.game.countdown ? '限時 '+result.game.limit+' 秒' : '正向計時'}{result.game.memory ? '　·　記憶 '+result.game.seconds+' 秒' : ''}</span>
      {#if !result.record && result.found !== undefined}<span>完成 {result.found} / {result.game.count} 格</span>{/if}
    </footer>
  </article>
  {/if}
  <div class="result-actions">
    {#if sharedResult}<ScoreShare score={sharedResult} {nickname} onname={name => nickname = name}/>{/if}
    <button class="secondary" disabled={!file} onclick={() => file && download(file)}>下載分享圖</button>
  </div>
  <div class="result-actions">
    <button class="secondary" onclick={onhistory}>我的成績</button>
    <button class="secondary" onclick={onhome}>回到首頁</button>
    <button class="primary" onclick={onrestart}>再玩同設定</button>
  </div>
  {#if best}
    <section class="round-comparison">
      <h2>同設定成績</h2>
      {#if improvement > 0}<p class="note">刷新個人最佳{#if improvement >= 100} · 快了 {(improvement/1000).toFixed(1)} 秒{/if}</p>{/if}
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
  {#if result.record && official}
    <section class="round-comparison">
      <h2>官方排行榜</h2>
      <p class="note" role="status">{rankStatus ? rankMessages[rankStatus] : '本局已保留為個人成績。'}</p>
      {#if rankStatus === 'accepted'}
        <Rankings boardKey={official.key} revision={rankingRevision+nicknameRevision} onloaded={ranking => ownStanding = ranking.personal}/>
        {#if showNickname && ownStanding}
          <LeaderboardNickname standing={ownStanding} autoPrompt={!fromHistory && ownStanding.bestRoundId === receiptId}
            onsave={name => { nickname = name; nicknameRevision++ }}/>
        {/if}
      {/if}
      <a class="text-button" href={'/me?board='+official.key}>查看這組排行榜</a>
    </section>
  {/if}
  {#if result.record && suggestion}
    <section class="round-comparison">
      <h2>下一局要玩什麼？</h2>
      <p class="note">{official ? '試試同一種棋盤的另一個官方玩法。' : '想和其他玩家比同一套規則？試試最接近這局的官方配置。'}</p>
      <a class="text-button" href={boardPath(suggestion.preset)}>挑戰{suggestion.preset.layout} · {suggestion.feature ?? difficultyNames[suggestion.difficulty]} · {sizeLabel(suggestion.preset)}</a>
    </section>
  {/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#if !result.record}<p class="note">{result.abandoned ? '放棄的對局不會列入歷史紀錄。' : '限時內未完成的對局不會列入歷史紀錄。'}</p>{/if}
</section>

<script lang="ts">
  import { localizedPresetName, localizedChallengeTitle } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
  import { clock, compareRoundTimes, type CompletedRound, type RoundPreview } from './round'
  import { rankedChallenge, challengesFor, difficultyNames, similarChallenge } from './official-challenges'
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
  let title = $derived(result.abandoned ? t('betterLuck') : result.record ? localLabel(ratingFor(result.elapsed,result.game.ratings),locale()) : result.expired ? t('timeUp') : t('resultPreview'))
  let sharedResult = $derived(sharedResultFromRound(result))
  let gameName = $derived(localizedPresetName(result.game,locale(),(result.record ?? result.board)?.layoutVersion))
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
    pending:t('rankPending'),
    accepted:t('rankAccepted'),
    review:t('rankReview'),
    expired:t('rankExpired'),
    rejected:t('personalScoreSaved')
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
    return similarChallenge(result.game)
  })
  $effect(() => {
    const snapshot = result, heading = title, signature = nickname
    file = undefined
    let disposed = false
    async function prepare() {
      try {
        const output = await resultImage(snapshot,heading,signature,locale())
        if (disposed) return
        file = output
        const preview = await imageDataUrl(output)
        if (!disposed) imageUrl = preview
      } catch { if (!disposed) message = t('scoreImageUnsupported') }
    }
    void prepare()
    return () => { disposed = true }
  })
</script>
<section class="interior result-page">
  {#if imageUrl}
    <article>
      <h1 class="sr-only">{title}</h1>
      <img class="share-image" src={imageUrl} alt={[nickname,'Schulte Table',title,clock(result.elapsed),t('mistakesWithSpace')+(result.errors ?? 0)+t('occurrences2')].filter(Boolean).join(' · ')} width="900" height="1200">
    </article>
    <p class="note hold-to-save">{t('pressToSave')}</p>
  {:else}
  <article class="share-card">
    <header><strong>Schulte Table</strong><span>{result.abandoned ? t('abandoned') : result.record ? t('completed') : t('unfinished')}</span></header>
    <div class="card-body">
      <div class="board-photo">{#if result.image}<img src={result.image} alt="{t('finalBoard')}"/>{:else}<small>{t('boardCaptureFailed')}</small>{/if}</div>
      <div class="card-score">
        <h1>{title}</h1>
        <small>{t('roundTime')}</small><b>{clock(result.elapsed)}</b>
        <span>{t('mistakes')} {result.errors ?? 0} {t('occurrences')}</span>
      </div>
    </div>
    <footer><strong>{gameName} · {result.game.count} {t('cells')}</strong>
      <span>{t('sequence')} {range(result.game).join(' → ')}　·　{result.game.motion ? t('motion') : t('static')}　·　{result.game.countdown ? t('gameTimedWithSpace')+result.game.limit+t('seconds2') : t('countUp')}{result.game.memory ? t('gameMemoryWith')+result.game.seconds+t('seconds2') : ''}</span>
      {#if !result.record && result.found !== undefined}<span>{t('complete')} {result.found} / {result.game.count} {t('cells')}</span>{/if}
    </footer>
  </article>
  {/if}
  <div class="result-actions">
    {#if sharedResult}<ScoreShare score={sharedResult} {nickname} onname={name => nickname = name}/>{/if}
    <button class="secondary" disabled={!file} onclick={() => file && download(file)}>{t('downloadScoreImage')}</button>
  </div>
  <div class="result-actions">
    <button class="secondary" onclick={onhistory}>{t('navRecords')}</button>
    <button class="secondary" onclick={onhome}>{t('backHome')}</button>
    <button class="primary" onclick={onrestart}>{t('replay')}</button>
  </div>
  {#if best}
    <section class="round-comparison">
      <h2>{t('sameSetupScores')}</h2>
      {#if improvement > 0}<p class="note">{t('newPersonalBest')}{#if improvement >= 100} {t('fasterBy')} {(improvement/1000).toFixed(1)} {t('seconds')}{/if}</p>{/if}
      <dl>
        <div>
          <dt>{t('previousRound')}</dt>
          <dd>{#if previous}<strong>{clock(previous.elapsed)}</strong>{:else}{t('noRecord')}{/if}</dd>
        </div>
        <div>
          <dt>{t('bestScore')}{#if best.id === result.record?.id}{t('thisRound')}{/if}</dt>
          <dd><strong>{clock(best.elapsed)}</strong></dd>
        </div>
      </dl>
    </section>
  {/if}
  {#if result.record && official}
    <section class="round-comparison">
      <h2>{t('officialLeaderboard')}</h2>
      <p class="note" role="status">{rankStatus ? rankMessages[rankStatus] : t('personalScoreSaved')}</p>
      {#if rankStatus === 'accepted'}
        <Rankings boardKey={official.key} revision={rankingRevision+nicknameRevision} onloaded={ranking => ownStanding = ranking.personal}/>
        {#if showNickname && ownStanding}
          <LeaderboardNickname standing={ownStanding} autoPrompt={!fromHistory && ownStanding.bestRoundId === receiptId}
            onsave={name => { nickname = name; nicknameRevision++ }}/>
        {/if}
      {/if}
      <a class="text-button" href={localPath('/me?board='+official.key)}>{t('viewThisLeaderboard')}</a>
    </section>
  {/if}
  {#if result.record && suggestion}
    <section class="round-comparison">
      <h2>{t('nextRoundPrompt')}</h2>
      <p class="note">{official ? t('tryOfficialVariant') : t('tryNearestOfficial')}</p>
      <a class="text-button" href={localPath(boardPath(suggestion.preset))}>{t('challenge')}{localizedChallengeTitle(suggestion,locale())} · {localLabel(suggestion.feature ?? difficultyNames[suggestion.difficulty],locale())} · {sizeLabel(suggestion.preset,locale())}</a>
    </section>
  {/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#if !result.record}<p class="note">{result.abandoned ? t('abandonedNotRecorded') : t('timedOutNotRecorded')}</p>{/if}
</section>

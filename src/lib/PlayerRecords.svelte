<script lang="ts">
  import { localizedChallengeTitle } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
  import { layouts } from './preset-config'
  import { boardPath } from './share-settings'
  import { motionSummary, presetSetupLabel, sizeLabel } from './preset-summary'
  import { challengesFor, difficultyNames, rankedBoardForKey, rankedBoards, rankedChallenge, topTenAchievementMinimum, type Difficulty } from './official-challenges'
  import { publicNickname } from './result-sharing'
  import { readRankingSummary, syncRankingNickname } from './ranking-client'
  import { topTenGapLabel, type Ranking, type RankingSummary } from './ranking'
  import { layoutCodes } from './preset-config'
  import { achievementProgress, achievementTitles } from './achievements'
  import { readNickname, nicknameSuggestion, saveNickname, downloadBackup, restoreBackup } from './player-local'
  import { clock, roundComparisonKey, type CompletedRound } from './round'
  import Rankings from './Rankings.svelte'
  import RankingSummaryCard from './RankingSummaryCard.svelte'
  import LeaderboardDirectory from './LeaderboardDirectory.svelte'
  import RoundShareCard from './RoundShareCard.svelte'
  import RoundSheet from './RoundSheet.svelte'

  type Group = { key: string; best: CompletedRound; rounds: CompletedRound[] }
  type LinkEvent = MouseEvent & { currentTarget: HTMLAnchorElement }
  let { rounds, rankingRevision, search, onopen, onfollow, onrestore }: {
    rounds: CompletedRound[]
    rankingRevision: number
    search: string
    onopen: (round: CompletedRound) => void
    onfollow: (event: LinkEvent) => void
    onrestore: () => void
  } = $props()

  let params = $derived(new URLSearchParams(search))
  let showRankingPreview = $derived(import.meta.env.DEV && params.get('preview') === 'ranking')
  const previewRanking: Ranking = {
    count:46,
    leaders:['晨星','微光','白露','月舟','青禾','棲雲','小島','雨燕','星砂','北風']
      .map((name,index) => ({ rank:index+1,name,elapsed:15620+index*350 })),
    personal:{boardKey:'g-easy@1',count:46,rank:13,elapsed:20400,percentile:72,bestRoundId:'',listed:false,nickname:''}
  }
  let requestedBoard = $derived(rankedBoardForKey(params.get('board') ?? ''))
  let summary = $state<RankingSummary>()
  let summaryFailed = $state(false)
  let highest = $derived(summary?.personal.filter(row => row.percentile !== null && rankedBoards.has(row.boardKey))
    .sort((a,b) => b.percentile!-a.percentile! || (a.rank ?? Infinity)-(b.rank ?? Infinity) || b.count-a.count)[0])
  let highestBoard = $derived(highest && rankedBoards.get(highest.boardKey))
  let personalByBoard = $derived(new Map(summary?.personal.map(row => [row.boardKey,row])))
  let tab = $derived(requestedBoard || params.get('view') === 'rankings' ? 'rankings'
    : params.get('view') === 'achievements' ? 'achievements' : params.get('view') === 'data' ? 'data' : 'records')
  let groups = $derived.by(() => {
    const bySetup = new Map<string,Group>()
    for (const round of rounds) {
      const key = roundComparisonKey(round.game,round.layoutVersion)
      const group = bySetup.get(key)
      if (group) {
        group.rounds.push(round)
        if (round.elapsed < group.best.elapsed) group.best = round
      } else bySetup.set(key,{ key, best:round, rounds:[round] })
    }
    return [...bySetup.values()]
  })
  let group = $derived(groups.find(entry => entry.key === params.get('setup')))
  let progress = $derived(achievementProgress(rounds))
  let nextBoard = $derived(layouts.find(layout => !progress.officialLayouts.has(layout)) ?? layoutCodes.g)
  function challengePath(layout: typeof layouts[number], difficulty: Difficulty) {
    const entries = challengesFor(layout)
    return localPath(boardPath((entries.find(entry => entry.difficulty === difficulty) ?? entries[0]).preset))
  }
  let nickname = $state(readNickname())
  let message = $state('')
  let shown = $state(8)
  let importing = $state(false)
  let selectedRound = $state<CompletedRound>()
  let backupInput = $state<HTMLInputElement>()
  let savingNickname = $state(false)

  $effect(() => {
    rankingRevision
    if (tab === 'data' || tab === 'rankings' || group || showRankingPreview) return
    const controller = new AbortController()
    summaryFailed = false
    void readRankingSummary(controller.signal).then(value => {
      if (!controller.signal.aborted) summary = value
    },() => {
      if (!controller.signal.aborted) summaryFailed = true
    })
    return () => controller.abort()
  })

  function recordLabels(value: Group) {
    const { game } = value.best
    const official = rankedChallenge(game,value.best.layoutVersion ?? 1)
    if (official) return { official, difficulty:localLabel(difficultyNames[official.difficulty],locale()), name:localizedChallengeTitle(official,locale()) }
    const officialName = challengesFor(game.layout).some(challenge => challenge.preset.name === game.name)
    return { official, difficulty:'—', name:officialName ? motionSummary(game,value.best.layoutVersion ?? 1,locale()) : game.name }
  }
  function roundDate(time: number) {
    return new Intl.DateTimeFormat(locale(),{ dateStyle:'medium', timeStyle:'short' }).format(time)
  }
  function errors(round: CompletedRound) {
    return round.picks.filter(pick => pick.value !== pick.expected).length
  }
  async function persistNickname(event: SubmitEvent) {
    event.preventDefault()
    savingNickname = true
    try {
      saveNickname(publicNickname(nickname))
      nickname = readNickname()
      const synced = await syncRankingNickname(nickname)
      message = synced ? (nickname ? t('nicknameSaved',nickname) : t('nicknameCleared'))
        : t('nicknameSyncFailed')
    } catch { message = t('nicknameSaveFailed') }
    finally { savingNickname = false }
  }
  function exportData() {
    try { downloadBackup(); message = t('backupExported') }
    catch { message = t('backupFailed') }
  }
  async function importData(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    importing = true
    try {
      const restored = await restoreBackup(file)
      onrestore()
      nickname = readNickname()
      message = t('backupImported',restored.presets,restored.rounds)
    } catch { message = t('backupImportFailed') }
    finally { input.value = ''; importing = false }
  }
</script>

<section class="interior profile-page">
  {#if requestedBoard}
    <a class="record-back" href={localPath("/me?view=rankings")} onclick={onfollow}><span aria-hidden="true">←</span> {t('allLeaderboards')}</a>
    <div class="section-heading"><h1>{localizedChallengeTitle(requestedBoard,locale())}</h1></div>
    <p class="note">{localLabel(difficultyNames[requestedBoard.difficulty],locale())} · {sizeLabel(requestedBoard.preset,locale())}{requestedBoard.feature ? ' · '+localLabel(requestedBoard.feature,locale()) : ''}</p>
  {:else if group && tab === 'records'}
    {@const labels = recordLabels(group)}
    <a class="record-back" href={localPath("/me")} onclick={onfollow}><span aria-hidden="true">←</span> {t('bestRecord')}</a>
    <div class="section-heading"><h1>{localLabel(group.best.game.layout,locale())}</h1><span>{group.rounds.length}{locale() === 'en' && group.rounds.length === 1 ? ' round' : t('rounds')}</span></div>
    <div class="record-detail-labels">
      {@render recordBadges(labels)}
      {#if labels.name}<strong>{labels.name}</strong>{/if}
    </div>
  {:else}
  <div class="section-heading"><h1>{t('navRecords')}</h1></div>
  <div class="profile-menu" role="group" aria-label="{t('scoreSections')}">
    <a href={localPath("/me")} onclick={onfollow} aria-current={tab === 'records' ? 'page' : undefined}>{t('bestRecord')}</a>
    <a href={localPath("/me?view=rankings")} onclick={onfollow} aria-current={tab === 'rankings' ? 'page' : undefined}>{t('leaderboard')}</a>
    <a href={localPath("/me?view=achievements")} onclick={onfollow} aria-current={tab === 'achievements' ? 'page' : undefined}>{t('achievements')}</a>
    <a href={localPath("/me?view=data")} onclick={onfollow} aria-current={tab === 'data' ? 'page' : undefined}>{t('dataSettings')}</a>
  </div>
  {/if}

  {#if tab === 'achievements'}
    <div class="achievement-grid">
      {@render achievement('1',localLabel(achievementTitles.first,locale()),t('finishAny'),progress.unlocked.first,t('navGame'),'/')}
      {@render achievement('◎',localLabel(achievementTitles.flawless,locale()),t('finishZeroErrors'),progress.unlocked.flawless,t('tryStillHoneycomb'),challengePath(layoutCodes.h,'easy'))}
      {@render achievement('5',localLabel(achievementTitles.officialLayouts,locale()),t('finishAllTypes',progress.officialLayouts.size),progress.unlocked.officialLayouts,t('tryPrefix')+localLabel(nextBoard,locale()),challengePath(nextBoard,'easy'))}
      {@render achievement('49',localLabel(achievementTitles.fullGrid,locale()),t('finish49'),progress.unlocked.fullGrid,t('tryExpertClassic'),challengePath(layoutCodes.g,'expert'))}
      {@render achievement('↝',localLabel(achievementTitles.motion,locale()),t('finishThreeMoving',Math.min(3,progress.motionCount)),progress.unlocked.motion,t('tryWave'),boardPath(rankedBoards.get('g-variant@1')!.preset))}
      {@render achievement('↺',localLabel(achievementTitles.reversal,locale()),t('finishReversal'),progress.unlocked.reversal,t('tryReversal'),challengePath(layoutCodes.r,'expert'))}
      {@render achievement('⇄',localLabel(achievementTitles.shift,locale()),t('finishShift'),progress.unlocked.shift,t('tryShift'),challengePath(layoutCodes.s,'expert'))}
      {@render achievement('%',localLabel(achievementTitles.topTen,locale()),t('finishTopPercent',topTenAchievementMinimum),summary?.topTenUnlocked ?? false,t('viewOfficialRanking'),'/me?view=rankings')}
    </div>
    {#if summaryFailed}<p class="note" role="status">{t('unableToLoadRankingAchievements')}</p>{/if}
  {:else if tab === 'data'}
    <section class="profile-section">
      <h2>{t('nickname')}</h2>
      <form onsubmit={persistNickname}>
        <label class="form-label">{t('nicknameOptional')}<input type="text" maxlength="24" bind:value={nickname} aria-describedby="nickname-help" placeholder="{t('anonymous')}"></label>
        <p id="nickname-help" class="note">{t('nicknameHelp')}</p>
        <div class="minor-tools">
          <button class="text-button" type="button" onclick={() => nickname = nicknameSuggestion(nickname,locale())}>{t('suggestNickname')}</button>
          <button class="secondary" type="submit" disabled={savingNickname}>{t('saveNickname')}</button>
        </div>
      </form>
    </section>
    <section class="profile-section">
      <h2>{t('localBackup')}</h2>
      <p class="note">{t('localBackupHelp')}</p>
      <div class="backup-actions">
        <button class="secondary" type="button" onclick={exportData}>{t('exportBackup')}</button>
        <button class="secondary" disabled={importing} onclick={() => backupInput?.click()}>{t('importBackup')}</button>
        <input hidden type="file" bind:this={backupInput} aria-label="{t('importBackup')}" accept=".json,application/json" onchange={importData}>
      </div>
    </section>
    {#if message}<p class="note" role="status">{message}</p>{/if}
  {:else if requestedBoard}
    <section class="record-detail">
      <Rankings boardKey={requestedBoard.key} revision={rankingRevision}/>
      <div class="minor-tools">
        <a class="primary" href={localPath(boardPath(requestedBoard.preset))} onclick={onfollow}>{rankedBoards.has(requestedBoard.key) ? t('playSetup') : t('playNewVersion')}</a>
      </div>
    </section>
  {:else if tab === 'rankings'}
    <LeaderboardDirectory revision={rankingRevision} {onfollow}/>
  {:else if group}
    {@const board = rankedChallenge(group.best.game,group.best.layoutVersion ?? 1)}
    {@const best = group.best}
    <section class="record-detail">
      <p class="note">{presetSetupLabel(best.game,best.layoutVersion ?? 1,locale())}</p>
      <section class="record-best">
        <h2>{t('personalBest')}</h2>
        <RoundShareCard round={best} {nickname} onname={name => nickname = name} ondetails={() => onopen(best)}/>
      </section>
      {#if board}
        <Rankings boardKey={board.key} revision={rankingRevision}/>
      {:else}
        <p class="note">{t('customPersonal')}</p>
      {/if}
      <div class="minor-tools">
        <a class="primary" href={localPath(boardPath(best.game))} onclick={onfollow}>{board && !rankedBoards.has(board.key) ? t('playNewVersion') : t('replay')}</a>
      </div>
    </section>
    <section class="profile-section">
      <h2>{t('pastScores')}</h2>
      {#each group.rounds.slice(0,shown) as round (round.id)}
        <div class="profile-row">
          <span>{roundDate(round.completedAt)}</span>
          <strong>{clock(round.elapsed)}</strong>
          <span>{t('mistakes')} {errors(round)} {t('occurrences')}</span>
          <button class="text-button" type="button" onclick={() => selectedRound = round}>{t('viewResultImage')}</button>
        </div>
      {/each}
      {#if shown < group.rounds.length}<button class="text-button" type="button" onclick={() => shown += 8}>{t('loadMoreScores')}</button>{/if}
    </section>
  {:else}
    {#if !groups.length}
      <div class="history-empty"><h2>{t('noCompletedRounds')}</h2><p>{t('noCompletedRoundsHelp')}</p></div>
      <a class="primary" href={localPath("/")} onclick={onfollow}>{t('navGame')}</a>
    {/if}
    <div class="records-list">
      {#each layouts as layout (layout)}
        {@const played = groups.filter(entry => entry.best.game.layout === layout)}
        {#if played.length}
          <section class="records-block">
            <h2>{localLabel(layout,locale())}</h2>
            <div class="record-entries">
              {#each played as entry (entry.key)}
                {@const labels = recordLabels(entry)}
                {@const standing = labels.official && personalByBoard.get(labels.official.key)}
                <a class="profile-group" href={localPath('/me?setup='+encodeURIComponent(entry.key))} onclick={onfollow}>
                  {@render recordBadges(labels)}
                  <span class="record-info">
                    <strong>{labels.name ?? sizeLabel(entry.best.game,locale())}</strong>
                    <small>{labels.name ? sizeLabel(entry.best.game,locale())+' · ' : ''}{entry.rounds.length}{locale() === 'en' && entry.rounds.length === 1 ? ' round' : t('rounds')}</small>
                  </span>
                  <span class="record-time">
                    <small>{t('personalBest')}</small><strong>{clock(entry.best.elapsed)}</strong>
                    {#if standing?.rank != null}
                      <small>{t('positionPrefix')} {standing.rank}／{standing.count} {t('positionSuffix')}{standing.percentile != null ? t('aheadOf',standing.percentile) : ''}</small>
                      {#if standing.topTenGap}
                        <small class="ranking-gap">{topTenGapLabel(standing.topTenGap,locale())}</small>
                      {/if}
                    {:else if labels.official && summary}
                      <small>{t('noRankingYet')}</small>
                    {/if}
                  </span>
                  <span class="sr-only">{t('viewSetupRecords')}</span>
                </a>
              {/each}
            </div>
          </section>
        {/if}
      {/each}
    </div>
    <section class="ranking-overview">
      <h2>{t('bestPercentile')}</h2>
      {#if showRankingPreview}
        <p class="note">{t('sampleInterface')}</p>
        <Rankings preview={previewRanking}/>
      {:else if highest && highestBoard}
        <RankingSummaryCard percentile={highest.percentile}>
          <div>
            <a class="text-button" href={localPath('/me?board='+highest.boardKey)} onclick={onfollow}>{localizedChallengeTitle(highestBoard,locale())}</a>
            <p>{t('positionPrefix')} {highest.rank}／{highest.count} {t('positionSuffix')}</p>
          </div>
        </RankingSummaryCard>
      {:else if summaryFailed}
        <p class="note" role="status">{t('percentileFailed')}</p>
      {:else if !summary}
        <p class="note" role="status">{t('percentileLoading')}</p>
      {:else}
        <p class="note">{t('percentileHelp')}</p>
      {/if}
    </section>
  {/if}
</section>
{#if selectedRound && group}
  <RoundSheet round={selectedRound} {nickname} onname={name => nickname = name} onclose={() => selectedRound = undefined} ondetails={() => {
    if (selectedRound) onopen(selectedRound)
    selectedRound = undefined
  }}/>
{/if}

{#snippet recordBadges(labels: ReturnType<typeof recordLabels>)}
  <span class="record-source" class:official={!!labels.official}>{labels.official ? t('official') : t('custom')}</span>
  <span class="record-difficulty" aria-label={labels.official ? undefined : t('noDifficulty')}>{labels.difficulty}</span>
{/snippet}

{#snippet achievement(mark: string, title: string, condition: string, complete: boolean, action: string, href: string)}
  <article class="achievement-card" class:earned={complete}>
    <div class="award-head"><span class="award-mark" aria-hidden="true">
      <b>{mark}</b>
    </span><span class="preset-badge">{complete ? t('completed') : t('unfinished')}</span></div>
    <h2>{title}</h2>
    <p>{condition}</p>
    {#if !complete}<a class="text-button" {href} onclick={onfollow}>{action}</a>{/if}
  </article>
{/snippet}

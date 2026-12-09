<script lang="ts">
  import { layouts } from './preset-config'
  import { boardPath } from './share-settings'
  import { motionSummary, presetSetupLabel, sizeLabel } from './preset-summary'
  import { challengesFor, difficultyNames, rankedBoards, rankedChallenge, topTenAchievementMinimum, type Difficulty } from './official-challenges'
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
  let requestedBoard = $derived(rankedBoards.get(params.get('board') ?? ''))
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
    return boardPath((entries.find(entry => entry.difficulty === difficulty) ?? entries[0]).preset)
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
    if (official) return { official, difficulty:difficultyNames[official.difficulty], name:official.title }
    const officialName = challengesFor(game.layout).some(challenge => challenge.preset.name === game.name)
    return { official, difficulty:'—', name:officialName ? motionSummary(game) : game.name }
  }
  function roundDate(time: number) {
    return new Intl.DateTimeFormat('zh-Hant',{ dateStyle:'medium', timeStyle:'short' }).format(time)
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
      message = synced ? (nickname ? `已儲存暱稱「${nickname}」。` : '暱稱已清除。')
        : '已在此裝置儲存暱稱，暫時無法更新排行榜。可再次點選儲存重試。'
    } catch { message = '無法儲存暱稱，請再試一次。' }
    finally { savingNickname = false }
  }
  function exportData() {
    try { downloadBackup(); message = '已匯出本機備份。' }
    catch { message = '無法匯出資料，請再試一次。' }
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
      message = `已匯入 ${restored.presets} 個預設和 ${restored.rounds} 局成績。`
    } catch { message = '無法匯入。請選擇 Schulte Table 匯出的 JSON 備份。' }
    finally { input.value = ''; importing = false }
  }
</script>

<section class="interior profile-page">
  {#if requestedBoard}
    <a class="record-back" href="/me?view=rankings" onclick={onfollow}><span aria-hidden="true">←</span> 所有排行榜</a>
    <div class="section-heading"><h1>{requestedBoard.title}</h1></div>
    <p class="note">{difficultyNames[requestedBoard.difficulty]} · {sizeLabel(requestedBoard.preset)}{requestedBoard.feature ? ' · '+requestedBoard.feature : ''}</p>
  {:else if group && tab === 'records'}
    {@const labels = recordLabels(group)}
    <a class="record-back" href="/me" onclick={onfollow}><span aria-hidden="true">←</span> 最佳紀錄</a>
    <div class="section-heading"><h1>{group.best.game.layout}</h1><span>{group.rounds.length} 局</span></div>
    <div class="record-detail-labels">
      {@render recordBadges(labels)}
      {#if labels.name}<strong>{labels.name}</strong>{/if}
    </div>
  {:else}
  <div class="section-heading"><h1>我的成績</h1></div>
  <div class="profile-menu" role="group" aria-label="成績頁面">
    <a href="/me" onclick={onfollow} aria-current={tab === 'records' ? 'page' : undefined}>最佳紀錄</a>
    <a href="/me?view=rankings" onclick={onfollow} aria-current={tab === 'rankings' ? 'page' : undefined}>排行榜</a>
    <a href="/me?view=achievements" onclick={onfollow} aria-current={tab === 'achievements' ? 'page' : undefined}>成就</a>
    <a href="/me?view=data" onclick={onfollow} aria-current={tab === 'data' ? 'page' : undefined}>資料管理</a>
  </div>
  {/if}

  {#if tab === 'achievements'}
    <div class="achievement-grid">
      {@render achievement('1',achievementTitles.first,'完成任一棋盤。',progress.unlocked.first,'開始遊戲','/')}
      {@render achievement('◎',achievementTitles.flawless,'完成一局，且沒有誤點。',progress.unlocked.flawless,'試試靜止的蜂巢棋盤',challengePath(layoutCodes.h,'easy'))}
      {@render achievement('5',achievementTitles.officialLayouts,`完成五種官方棋盤各一局 · ${progress.officialLayouts.size}／5`,progress.unlocked.officialLayouts,'試玩'+nextBoard,challengePath(nextBoard,'easy'))}
      {@render achievement('49',achievementTitles.fullGrid,'完成 7×7 經典方格。',progress.unlocked.fullGrid,'挑戰經典方格 · 超難',challengePath(layoutCodes.g,'expert'))}
      {@render achievement('↝',achievementTitles.motion,`完成三種不同的動態玩法 · ${Math.min(3,progress.motionCount)}／3`,progress.unlocked.motion,'試玩轉向波浪',boardPath(rankedBoards.get('g-variant@1')!.preset))}
      {@render achievement('↺',achievementTitles.reversal,'完成一局圓環不定時換向。',progress.unlocked.reversal,'挑戰同心圓環 · 超難',challengePath(layoutCodes.r,'expert'))}
      {@render achievement('⇄',achievementTitles.shift,'完成一局間歇移位的隨機散佈。',progress.unlocked.shift,'試玩間歇移位',challengePath(layoutCodes.s,'expert'))}
      {@render achievement('%',achievementTitles.topTen,`在至少有 ${topTenAchievementMinimum} 筆玩家最佳成績的官方榜進入前 10%。`,summary?.topTenUnlocked ?? false,'查看官方排行榜','/me?view=rankings')}
    </div>
    {#if summaryFailed}<p class="note" role="status">暫時無法讀取排名成就。</p>{/if}
  {:else if tab === 'data'}
    <section class="profile-section">
      <h2>暱稱</h2>
      <form onsubmit={persistNickname}>
        <label class="form-label">暱稱（選填）<input type="text" maxlength="24" bind:value={nickname} aria-describedby="nickname-help" placeholder="匿名玩家"></label>
        <p id="nickname-help" class="note">排行榜會用這個名字顯示你的成績。留白會顯示「匿名玩家」。</p>
        <div class="minor-tools">
          <button class="text-button" type="button" onclick={() => nickname = nicknameSuggestion(nickname)}>抽一個暱稱</button>
          <button class="secondary" type="submit" disabled={savingNickname}>儲存暱稱</button>
        </div>
      </form>
    </section>
    <section class="profile-section">
      <h2>本機備份</h2>
      <p class="note">備份包含暱稱、自訂預設和完整對局。匯入後會與此裝置的資料合併。</p>
      <div class="backup-actions">
        <button class="secondary" type="button" onclick={exportData}>匯出 JSON 備份</button>
        <button class="secondary" disabled={importing} onclick={() => backupInput?.click()}>匯入 JSON 備份</button>
        <input hidden type="file" bind:this={backupInput} aria-label="匯入 JSON 備份" accept=".json,application/json" onchange={importData}>
      </div>
    </section>
    {#if message}<p class="note" role="status">{message}</p>{/if}
  {:else if requestedBoard}
    <section class="record-detail">
      <Rankings boardKey={requestedBoard.key} revision={rankingRevision}/>
      <div class="minor-tools">
        <a class="primary" href={boardPath(requestedBoard.preset)} onclick={onfollow}>挑戰這組設定</a>
      </div>
    </section>
  {:else if tab === 'rankings'}
    <LeaderboardDirectory revision={rankingRevision} {onfollow}/>
  {:else if group}
    {@const board = rankedChallenge(group.best.game,group.best.layoutVersion ?? 1)}
    {@const best = group.best}
    <section class="record-detail">
      <p class="note">{presetSetupLabel(best.game)}</p>
      <section class="record-best">
        <h2>個人最佳</h2>
        <RoundShareCard round={best} {nickname} onname={name => nickname = name} ondetails={() => onopen(best)}/>
      </section>
      {#if board}
        <Rankings boardKey={board.key} revision={rankingRevision}/>
      {:else}
        <p class="note">自訂設定 · 個人成績</p>
      {/if}
      <div class="minor-tools">
        <a class="primary" href={boardPath(best.game)} onclick={onfollow}>再玩同設定</a>
      </div>
    </section>
    <section class="profile-section">
      <h2>歷次成績</h2>
      {#each group.rounds.slice(0,shown) as round (round.id)}
        <div class="profile-row">
          <span>{roundDate(round.completedAt)}</span>
          <strong>{clock(round.elapsed)}</strong>
          <span>誤點 {errors(round)} 次</span>
          <button class="text-button" type="button" onclick={() => selectedRound = round}>查看分享圖</button>
        </div>
      {/each}
      {#if shown < group.rounds.length}<button class="text-button" type="button" onclick={() => shown += 8}>載入更多成績</button>{/if}
    </section>
  {:else}
    {#if !groups.length}
      <div class="history-empty"><h2>還沒有完成的棋局</h2><p>完成一局後，就能在這裡查看同設定的最佳成績。</p></div>
      <a class="primary" href="/" onclick={onfollow}>開始遊戲</a>
    {/if}
    <div class="records-list">
      {#each layouts as layout (layout)}
        {@const played = groups.filter(entry => entry.best.game.layout === layout)}
        {#if played.length}
          <section class="records-block">
            <h2>{layout}</h2>
            <div class="record-entries">
              {#each played as entry (entry.key)}
                {@const labels = recordLabels(entry)}
                {@const standing = labels.official && personalByBoard.get(labels.official.key)}
                <a class="profile-group" href={'/me?setup='+encodeURIComponent(entry.key)} onclick={onfollow}>
                  {@render recordBadges(labels)}
                  <span class="record-info">
                    <strong>{labels.name ?? sizeLabel(entry.best.game)}</strong>
                    <small>{labels.name ? sizeLabel(entry.best.game)+' · ' : ''}{entry.rounds.length} 局</small>
                  </span>
                  <span class="record-time">
                    <small>個人最佳</small><strong>{clock(entry.best.elapsed)}</strong>
                    {#if standing?.rank != null}
                      <small>第 {standing.rank}／{standing.count} 名{standing.percentile != null ? ` · 快過 ${standing.percentile}%` : ''}</small>
                      {#if standing.topTenGap}
                        <small class="ranking-gap">{topTenGapLabel(standing.topTenGap)}</small>
                      {/if}
                    {:else if labels.official && summary}
                      <small>尚無排名成績</small>
                    {/if}
                  </span>
                  <span class="sr-only">查看設定紀錄</span>
                </a>
              {/each}
            </div>
          </section>
        {/if}
      {/each}
    </div>
    <section class="ranking-overview">
      <h2>最高百分位</h2>
      {#if showRankingPreview}
        <p class="note">介面預覽 · 經典 5×5 示範成績</p>
        <Rankings preview={previewRanking}/>
      {:else if highest && highestBoard}
        <RankingSummaryCard percentile={highest.percentile}>
          <div>
            <a class="text-button" href={'/me?board='+highest.boardKey} onclick={onfollow}>{highestBoard.title}</a>
            <p>第 {highest.rank}／{highest.count} 名</p>
          </div>
        </RankingSummaryCard>
      {:else if summaryFailed}
        <p class="note" role="status">暫時無法讀取最高百分位。</p>
      {:else if !summary}
        <p class="note" role="status">正在讀取最高百分位…</p>
      {:else}
        <p class="note">你參加的官方榜有其他玩家成績時，這裡會顯示你的最高百分位。</p>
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
  <span class="record-source" class:official={!!labels.official}>{labels.official ? '官方' : '自訂'}</span>
  <span class="record-difficulty" aria-label={labels.official ? undefined : '無官方難度'}>{labels.difficulty}</span>
{/snippet}

{#snippet achievement(mark: string, title: string, condition: string, complete: boolean, action: string, href: string)}
  <article class="achievement-card" class:earned={complete}>
    <div class="award-head"><span class="award-mark" aria-hidden="true">
      <b>{mark}</b>
    </span><span class="preset-badge">{complete ? '已完成' : '未完成'}</span></div>
    <h2>{title}</h2>
    <p>{condition}</p>
    {#if !complete}<a class="text-button" {href} onclick={onfollow}>{action}</a>{/if}
  </article>
{/snippet}

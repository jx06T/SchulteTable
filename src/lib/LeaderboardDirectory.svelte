<script lang="ts">
  import { challengesFor, difficultyNames } from './official-challenges'
  import { layouts } from './preset-config'
  import { sizeLabel } from './preset-summary'
  import { readLeaderboardBests } from './ranking-client'
  import type { LeaderboardBests } from './ranking'
  import { clock } from './round'

  let { revision, onfollow }: {
    revision: number; onfollow: (event: MouseEvent & { currentTarget: HTMLAnchorElement }) => void
  } = $props()
  let bests = $state<LeaderboardBests>()
  let failed = $state(false)

  $effect(() => {
    revision
    const controller = new AbortController()
    failed = false
    void readLeaderboardBests(controller.signal).then(value => {
      if (!controller.signal.aborted) bests = value
    },() => {
      if (!controller.signal.aborted) failed = true
    })
    return () => controller.abort()
  })
</script>

<p class="note">各玩法獨立排名，每位玩家以自己的最佳用時上榜。</p>
{#if failed}<p class="note" role="status">暫時無法更新最佳用時。</p>{/if}
<div class="records-list">
  {#each layouts as layout (layout)}
    <section class="records-block">
      <h2>{layout}</h2>
      <div class="record-entries">
        {#each challengesFor(layout) as board (board.key)}
          {@const elapsed = bests?.[board.key]}
          <a class="leaderboard-entry" href={'/me?board='+board.key} onclick={onfollow}>
            <strong>{board.title}</strong>
            <span class="leaderboard-time">
              <small>最佳紀錄</small>
              <span>{elapsed != null ? clock(elapsed) : bests ? '尚無' : '—'}</span>
            </span>
            <small class="leaderboard-setup">{difficultyNames[board.difficulty]} · {sizeLabel(board.preset)}</small>
          </a>
        {/each}
      </div>
    </section>
  {/each}
</div>

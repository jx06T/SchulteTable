<script lang="ts">
  import { difficultyNames, leaderboardChallengesFor, rankedSampleMinimum } from './official-challenges'
  import { layouts } from './preset-config'
  import { sizeLabel } from './preset-summary'

  let { onfollow }: {
    onfollow: (event: MouseEvent & { currentTarget: HTMLAnchorElement }) => void
  } = $props()
</script>

<p class="note">各玩法獨立排名，累積 {rankedSampleMinimum} 筆玩家最佳後公開前 10 名。</p>
<div class="records-list">
  {#each layouts as layout (layout)}
    <section class="records-block">
      <h2>{layout}</h2>
      <div class="record-entries">
        {#each leaderboardChallengesFor(layout) as board (board.key)}
          <a class="leaderboard-entry" href={'/me?board='+board.key} onclick={onfollow}>
            <strong>{board.title}</strong>
            <small>{difficultyNames[board.difficulty]} · {sizeLabel(board.preset)}</small>
          </a>
        {/each}
      </div>
    </section>
  {/each}
</div>

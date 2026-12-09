<script lang="ts">
  import { localizedChallengeTitle } from './localized-game'
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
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

<p class="note">{t('separateRankings')}</p>
{#if failed}<p class="note" role="status">{t('unableToLoadBests')}</p>{/if}
<div class="records-list">
  {#each layouts as layout (layout)}
    <section class="records-block">
      <h2>{localLabel(layout,locale())}</h2>
      <div class="record-entries">
        {#each challengesFor(layout) as board (board.key)}
          {@const elapsed = bests?.[board.key]}
          <a class="leaderboard-entry" href={localPath('/me?board='+board.key)} onclick={onfollow}>
            <strong>{localizedChallengeTitle(board,locale())}</strong>
            <span class="leaderboard-time">
              <small>{locale() === 'en' ? t('bestTime') : t('bestRecord')}</small>
              <span>{elapsed != null ? clock(elapsed) : bests ? t('noBestYet') : '—'}</span>
            </span>
            <small class="leaderboard-setup">{localLabel(difficultyNames[board.difficulty],locale())} · {sizeLabel(board.preset,locale())}</small>
          </a>
        {/each}
      </div>
    </section>
  {/each}
</div>

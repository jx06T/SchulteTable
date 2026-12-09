<script lang="ts">
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import { clock } from './round'
  import { timeToPassCutoff, topTenGapLabel, type Ranking } from './ranking'
  import { readRanking } from './ranking-client'
  import RankingSummaryCard from './RankingSummaryCard.svelte'
  let { boardKey, preview, revision = 0, onloaded }: {
    boardKey?: string; preview?: Ranking; revision?: number; onloaded?: (ranking: Ranking) => void
  } = $props()
  let loaded = $state<{ key: string; value: Ranking }>()
  let failed = $state(false)
  let ranking = $derived(preview ?? (loaded?.key === boardKey ? loaded?.value : undefined))
  let cutoff = $derived(ranking?.leaders[9]?.elapsed)
  $effect(() => {
    const key = boardKey
    revision
    if (!key) return
    const controller = new AbortController()
    failed = false
    void readRanking(key,controller.signal).then(value => {
      if (!controller.signal.aborted) {
        loaded = {key,value}
        onloaded?.(value)
      }
    },() => {
      if (!controller.signal.aborted) failed = true
    })
    return () => controller.abort()
  })
</script>

{#if !ranking}
  <p class="note" role="status">{failed ? t('rankLoadFailed') : t('rankLoading')}</p>
{:else if !ranking.count}
  <p class="note">{t('noRankScores')}</p>
{:else}
  {#if ranking.personal?.rank != null}
    <RankingSummaryCard percentile={ranking.personal.percentile}>
      <div><span>{t('yourRank')}</span><p>{t('positionPrefix')} {ranking.personal.rank}／{ranking.count} {t('positionSuffix')}</p></div>
    </RankingSummaryCard>
    {#if !ranking.personal.listed && cutoff != null}
      <p class="note">{topTenGapLabel(timeToPassCutoff(ranking.personal.elapsed,cutoff))}</p>
    {/if}
  {/if}
  <table class="ranking-table">
    <caption>{ranking.count > 10 ? t('top10') : t('leaderboard')} · {ranking.count} {t('playerBestCount')}</caption>
    <thead><tr><th scope="col">{t('rank')}</th><th scope="col">{t('player')}</th><th scope="col">{t('bestTime')}</th></tr></thead>
    <tbody>
      {#each ranking.leaders as entry}
        <tr><td>{entry.rank}</td><td>{localLabel(entry.name,locale())}</td><td>{clock(entry.elapsed)}</td></tr>
      {/each}
    </tbody>
  </table>
{/if}

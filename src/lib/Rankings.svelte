<script lang="ts">
  import { clock } from './round'
  import { timeToPassCutoff, topTenGapLabel, type Ranking } from './ranking'
  import { readRanking } from './ranking-client'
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
  <p class="note" role="status">{failed ? '暫時無法讀取排行榜。' : '正在讀取排行榜…'}</p>
{:else if !ranking.count}
  <p class="note">尚無排名成績。</p>
{:else}
  {#if ranking.personal?.rank != null}
    <div class="profile-score">
      <div><span>你的名次</span><p>第 {ranking.personal.rank}／{ranking.count} 名</p></div>
      {#if ranking.personal.percentile != null}
        <div><span>快過同組</span><strong>{ranking.personal.percentile}%</strong></div>
      {/if}
    </div>
    {#if !ranking.personal.listed && cutoff != null}
      <p class="note">{topTenGapLabel(timeToPassCutoff(ranking.personal.elapsed,cutoff))}</p>
    {/if}
  {/if}
  <table class="ranking-table">
    <caption>{ranking.count > 10 ? '前 10 名' : '排行榜'} · {ranking.count} 筆玩家最佳成績</caption>
    <thead><tr><th scope="col">名次</th><th scope="col">玩家</th><th scope="col">最佳用時</th></tr></thead>
    <tbody>
      {#each ranking.leaders as entry}
        <tr><td>{entry.rank}</td><td>{entry.name}</td><td>{clock(entry.elapsed)}</td></tr>
      {/each}
    </tbody>
  </table>
{/if}

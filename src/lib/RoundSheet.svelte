<script lang="ts">
  import { onMount } from 'svelte'
  import { clock, previewOfRound, type CompletedRound } from './round'
  import { ratingFor } from './ratings'
  import { imageDataUrl, download } from './images'
  import { resultImage } from './result-image'
  import { sharedResultFromRound } from './result-sharing'
  import { readNickname } from './player-local'
  import ScoreShare from './ScoreShare.svelte'

  let { round, onclose, ondetails }: { round: CompletedRound; onclose: () => void; ondetails: () => void } = $props()
  let dialog: HTMLDialogElement
  let url = $state('')
  let file = $state<File>()
  let failed = $state(false)
  let nickname = $state(readNickname())
  let result = $derived(previewOfRound(round))
  let score = $derived(sharedResultFromRound(result))
  onMount(() => dialog.showModal())
  $effect(() => {
    const snapshot = result, signature = nickname
    file = undefined
    let active = true
    async function prepare() {
      try {
        const output = await resultImage(snapshot,ratingFor(snapshot.elapsed,snapshot.game.ratings),signature)
        const src = await imageDataUrl(output)
        if (active) { url = src; file = output }
      } catch { if (active) failed = true }
    }
    void prepare()
    return () => { active = false }
  })
</script>

<dialog class="round-sheet" bind:this={dialog} aria-labelledby="sheet-title" onclose={onclose}
  onclick={event => { if (event.target === dialog) dialog.close() }}>
  <div class="sheet-body">
    <header><h2 id="sheet-title">本局分享圖</h2><button class="text-button" onclick={() => dialog.close()}>關閉</button></header>
    {#if url}<img class="share-image" src={url} alt={[nickname,round.game.name,clock(round.elapsed)].filter(Boolean).join(' · ')} width="900" height="1200">
    <p class="note hold-to-save">在手機上長按圖片即可儲存。</p>
    {:else}<p role="status">{failed ? '無法產生分享圖。' : '正在產生分享圖…'}</p>{/if}
    <div class="minor-tools">
      {#if score}<ScoreShare {score} {nickname} onname={name => nickname = name}/>{/if}
      <button class="secondary" disabled={!file} onclick={() => file && download(file)}>下載分享圖</button>
      <button class="text-button" onclick={ondetails}>查看完整結果</button>
    </div>
  </div>
</dialog>

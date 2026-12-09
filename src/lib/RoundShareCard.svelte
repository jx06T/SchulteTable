<script lang="ts">
  import { clock, previewOfRound, type CompletedRound } from './round'
  import { ratingFor } from './ratings'
  import { imageDataUrl, download } from './images'
  import { resultImage } from './result-image'
  import { sharedResultFromRound } from './result-sharing'
  import ScoreShare from './ScoreShare.svelte'

  let { round, nickname, onname, ondetails }: {
    round: CompletedRound; nickname: string; onname: (name: string) => void; ondetails: () => void
  } = $props()
  let image = $state<{ src: string; file: File }>()
  let failed = $state(false)
  let result = $derived(previewOfRound(round))
  let score = $derived(sharedResultFromRound(result))

  $effect(() => {
    const snapshot = result, signature = nickname
    image = undefined
    failed = false
    let active = true
    async function prepare() {
      try {
        const file = await resultImage(snapshot,ratingFor(snapshot.elapsed,snapshot.game.ratings),signature)
        const src = await imageDataUrl(file)
        if (active) image = {src,file}
      } catch { if (active) failed = true }
    }
    void prepare()
    return () => { active = false }
  })
</script>

{#if image}
  <img class="share-image" src={image.src} alt={[nickname,round.game.name,clock(round.elapsed)].filter(Boolean).join(' · ')} width="900" height="1200">
  <p class="note hold-to-save">在手機上長按圖片即可儲存。</p>
{:else}
  <p role="status">{clock(round.elapsed)} · {failed ? '無法產生分享圖。' : '正在產生分享圖…'}</p>
{/if}
<div class="minor-tools">
  {#if score}<ScoreShare {score} {nickname} {onname}/>{/if}
  <button class="secondary" disabled={!image} onclick={() => image && download(image.file)}>下載分享圖</button>
  <button class="text-button" onclick={ondetails}>查看完整結果</button>
</div>

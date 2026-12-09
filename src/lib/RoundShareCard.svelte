<script lang="ts">
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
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
        const file = await resultImage(snapshot,localLabel(ratingFor(snapshot.elapsed,snapshot.game.ratings),locale()),signature,locale())
        const src = await imageDataUrl(file)
        if (active) image = {src,file}
      } catch { if (active) failed = true }
    }
    void prepare()
    return () => { active = false }
  })
</script>

{#if image}
  <img class="share-image" src={image.src} alt={[nickname,score?.game.name ?? round.game.name,clock(round.elapsed)].filter(Boolean).join(' · ')} width="900" height="1200">
  <p class="note hold-to-save">{t('pressToSave')}</p>
{:else}
  <p role="status">{clock(round.elapsed)} · {failed ? t('scoreImageFailed') : t('scoreImageLoading')}</p>
{/if}
<div class="minor-tools">
  {#if score}<ScoreShare {score} {nickname} {onname}/>{/if}
  <button class="secondary" disabled={!image} onclick={() => image && download(image.file)}>{t('downloadScoreImage')}</button>
  <button class="text-button" onclick={ondetails}>{t('viewFullResult')}</button>
</div>

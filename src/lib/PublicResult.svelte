<script lang="ts">
  import { localLabel } from './messages'
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
  import { onMount } from 'svelte'
  import { clock, type RoundPreview } from './round'
  import { resultImage } from './result-image'
  import { imageDataUrl } from './images'
  import { readSharePayload, shareRating, sharedResultText, sharedResultTitle, type SharedResult } from './result-sharing'
  import { boardPath } from './share-settings'

  let { id, legacy, onfollow }: {
    id?: string; legacy?: SharedResult; onfollow: (event:MouseEvent & {currentTarget:HTMLAnchorElement}) => void
  } = $props()
  let score = $state<SharedResult>()
  let image = $state('')
  let status = $state(t('loadingScore'))

  onMount(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const embedded = document.getElementById('shared-result')
        let loaded = legacy
        if (id && embedded?.dataset.id === id) loaded = readSharePayload(JSON.parse(embedded.textContent ?? 'null')) ?? undefined
        else if (id) {
          const response = await fetch('/api/shared-results/'+id,{signal:controller.signal})
          if (response.status === 404) { status = t('scoreNotFound'); return }
          if (!response.ok) throw new Error('Result load failed')
          loaded = readSharePayload(await response.json()) ?? undefined
        }
        if (controller.signal.aborted) return
        if (!loaded) { status = t('scoreReadFailed'); return }
        score = loaded
        document.title = sharedResultTitle(loaded,locale())
        status = ''
        if (!loaded.board) return
        const elapsed = loaded.elapsed ?? loaded.tenths*100
        const result: RoundPreview = { game:loaded.game, board:loaded.board, image:'',elapsed,
          abandoned:loaded.status === 'a',expired:loaded.status === 't',found:loaded.found,errors:loaded.errors }
        const url = await imageDataUrl(await resultImage(result,localLabel(shareRating(loaded),locale()),loaded.nickname,locale()))
        if (!controller.signal.aborted) image = url
      } catch {
        if (!controller.signal.aborted) status = score ? t('shareImageLoadFailed') : t('scoreUnavailable')
      }
    }
    void load()
    return () => controller.abort()
  })
</script>

<section class="interior result-page public-result">
  <h1 class="sr-only">{t('sharedScore')}</h1>
  {#if score}
    {@const description = sharedResultText({...score,nickname:score.nickname || t('anonymous')},locale())}
    <p class="note">{description}</p>
    {#if image}
      <figure>
        <img class="share-image" src={image} alt={t('sharedImageAlt',localLabel(score.game.layout,locale()),score.errors ?? 0)} width="900" height="1200">
        <figcaption class="note hold-to-save">{t('pressToSave')}</figcaption>
      </figure>
    {:else}
      <div class="flex items-baseline justify-between gap-3 bg-active p-3">
        <span class="min-w-0 wrap-anywhere">{score.nickname || t('anonymous')}</span>
        <strong class="shrink-0 font-[family-name:Consolas,monospace] text-[clamp(24px,5vw,40px)] leading-none font-extrabold">{clock(score.tenths*100)}</strong>
      </div>
    {/if}
    <a class="primary start" href={localPath(boardPath(score.game))} onclick={onfollow}>{t('trySameSetup')}</a>
  {/if}
  {#if status}<p class="note" role="status">{status}</p>{/if}
</section>

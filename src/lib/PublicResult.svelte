<script lang="ts">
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
  let status = $state('正在讀取成績…')

  onMount(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const embedded = document.getElementById('shared-result')
        let loaded = legacy
        if (id && embedded?.dataset.id === id) loaded = readSharePayload(JSON.parse(embedded.textContent ?? 'null')) ?? undefined
        else if (id) {
          const response = await fetch('/api/shared-results/'+id,{signal:controller.signal})
          if (response.status === 404) { status = '找不到這筆分享成績。'; return }
          if (!response.ok) throw new Error('Result load failed')
          loaded = readSharePayload(await response.json()) ?? undefined
        }
        if (controller.signal.aborted) return
        if (!loaded) { status = '無法讀取這筆分享成績。'; return }
        score = loaded
        document.title = sharedResultTitle(loaded)
        status = ''
        if (!loaded.board) return
        const elapsed = loaded.elapsed ?? loaded.tenths*100
        const result: RoundPreview = { game:loaded.game, board:loaded.board, image:'',elapsed,
          abandoned:loaded.status === 'a',expired:loaded.status === 't',found:loaded.found,errors:loaded.errors }
        const url = await imageDataUrl(await resultImage(result,shareRating(loaded),loaded.nickname))
        if (!controller.signal.aborted) image = url
      } catch {
        if (!controller.signal.aborted) status = score ? '這次無法載入分享圖。' : '暫時無法讀取成績，請稍後再試。'
      }
    }
    void load()
    return () => controller.abort()
  })
</script>

<section class="interior result-page public-result">
  <h1 class="sr-only">分享成績</h1>
  {#if score}
    {@const description = sharedResultText({...score,nickname:score.nickname || '匿名玩家'})}
    <p class="note">{description}</p>
    {#if image}
      <figure>
        <img class="share-image" src={image} alt={`${score.game.layout}的成績分享圖，誤點 ${score.errors ?? 0} 次`} width="900" height="1200">
        <figcaption class="note hold-to-save">在手機上長按圖片即可儲存。</figcaption>
      </figure>
    {:else}
      <div class="flex items-baseline justify-between gap-3 bg-active p-3">
        <span class="min-w-0 wrap-anywhere">{score.nickname || '匿名玩家'}</span>
        <strong class="shrink-0 font-[family-name:Consolas,monospace] text-[clamp(24px,5vw,40px)] leading-none font-extrabold">{clock(score.tenths*100)}</strong>
      </div>
    {/if}
    <a class="primary start" href={boardPath(score.game)} onclick={onfollow}>挑戰同設定</a>
  {/if}
  {#if status}<p class="note" role="status">{status}</p>{/if}
</section>

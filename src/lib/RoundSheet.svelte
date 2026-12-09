<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t } = useI18n()
  import { onMount } from 'svelte'
  import type { CompletedRound } from './round'
  import RoundShareCard from './RoundShareCard.svelte'

  let { round, nickname, onname, onclose, ondetails }: {
    round: CompletedRound; nickname: string; onname: (name: string) => void; onclose: () => void; ondetails: () => void
  } = $props()
  let dialog: HTMLDialogElement
  onMount(() => dialog.showModal())
</script>

<dialog class="round-sheet" bind:this={dialog} aria-labelledby="sheet-title" onclose={onclose}
  onclick={event => { if (event.target === dialog) dialog.close() }}>
  <div class="sheet-body">
    <header><h2 id="sheet-title">{t('resultImageTitle')}</h2><button class="text-button" onclick={() => dialog.close()}>{t('close')}</button></header>
    <RoundShareCard {round} {nickname} {onname} {ondetails}/>
  </div>
</dialog>

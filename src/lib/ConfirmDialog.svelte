<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t } = useI18n()
  import { onMount } from 'svelte'
  let { title, confirmText, onconfirm, oncancel, children }: {
    title: string; confirmText: string; onconfirm: () => void; oncancel: () => void;
    children: import('svelte').Snippet
  } = $props()
  let dialog: HTMLDialogElement
  onMount(() => {
    dialog.showModal()
    dialog.querySelector('button')?.focus()
  })
  function cancel(event?: Event) {
    event?.preventDefault()
    dialog.close()
    oncancel()
  }
  function accept() {
    dialog.close()
    onconfirm()
  }
</script>

<dialog class="confirm-dialog" bind:this={dialog} aria-label={title} oncancel={cancel}>
  <h2>{title}</h2>
  <p>{@render children()}</p>
  <div class="actions">
    <button class="secondary" onclick={cancel}>{t('cancel')}</button>
    <button class="primary" onclick={accept}>{confirmText}</button>
  </div>
</dialog>

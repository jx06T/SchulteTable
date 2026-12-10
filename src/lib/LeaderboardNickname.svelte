<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import { nicknameSuggestion, readNickname, saveNickname } from './player-local'
  import { publicNickname } from './result-sharing'
  import { syncRankingNickname } from './ranking-client'
  import type { BoardStanding } from './ranking'

  let { standing, autoPrompt, onsave }: {
    standing: BoardStanding; autoPrompt: boolean; onsave: (name: string) => void
  } = $props()
  let dialog = $state<HTMLDialogElement>()
  let heading: HTMLHeadingElement
  let draft = $state('')
  let status = $state('')
  let saving = $state(false)
  const prompted = new Set<string>()

  function open() {
    if (!dialog || dialog.open) return
    draft = ''
    status = ''
    dialog.showModal()
    heading.focus()
  }

  $effect(() => {
    if (!autoPrompt || !dialog) return
    const boardKey = standing.boardKey
    const key = 'schulte:leaderboard-nickname-prompt:'+boardKey
    if (prompted.has(boardKey) || publicNickname(readNickname()) || document.querySelector('dialog[open]')) return
    try { if (localStorage.getItem(key)) return } catch { /* Use this visit's reminder. */ }
    open()
    prompted.add(boardKey)
    try { localStorage.setItem(key,'1') } catch { /* The nickname form still works. */ }
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    const name = publicNickname(draft)
    if (!name || saving) return
    saving = true
    status = ''
    try {
      if (!await syncRankingNickname(name)) {
        status = t('nicknameFailed')
        return
      }
      try { saveNickname(name) } catch { /* The public leaderboard name has already been saved. */ }
      dialog?.close()
      onsave(name)
    } finally { saving = false }
  }
</script>

<button class="text-button" type="button" aria-haspopup="dialog" onclick={open}>{t('leaderboardNickname')}</button>
<dialog class="confirm-dialog" bind:this={dialog} aria-labelledby="leaderboard-nickname-title"
  oncancel={event => { if (saving) event.preventDefault() }}>
  <h2 id="leaderboard-nickname-title" bind:this={heading} tabindex="-1">{t('top10Prompt')}</h2>
  <p class="note">{t('rankIntro')} {standing.rank} {t('nicknameQuestion')}</p>
  <form onsubmit={submit}>
    <label class="form-label">{t('nickname')}<input type="text" maxlength="24" bind:value={draft} placeholder="{t('nicknamePlaceholder')}"></label>
    <button class="text-button" type="button" onclick={() => draft = nicknameSuggestion(draft,locale())}>{t('suggestNickname')}</button>
    {#if status}<p class="note" role="alert">{status}</p>{/if}
    <div class="actions">
      <button class="secondary" type="button" disabled={saving} onclick={() => dialog?.close()}>{t('stayAnonymous')}</button>
      <button class="primary" type="submit" disabled={saving || !publicNickname(draft)}>{saving ? t('saving') : t('saveNickname')}</button>
    </div>
  </form>
</dialog>

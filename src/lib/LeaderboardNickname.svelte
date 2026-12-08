<script lang="ts">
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
        status = '暫時無法更新榜單暱稱，請再試一次。'
        return
      }
      try { saveNickname(name) } catch { /* The public leaderboard name has already been saved. */ }
      dialog?.close()
      onsave(name)
    } finally { saving = false }
  }
</script>

<button class="text-button" type="button" aria-haspopup="dialog" onclick={open}>設定榜單暱稱</button>
<dialog class="confirm-dialog" bind:this={dialog} aria-labelledby="leaderboard-nickname-title"
  oncancel={event => { if (saving) event.preventDefault() }}>
  <h2 id="leaderboard-nickname-title" bind:this={heading} tabindex="-1">你進入前 10 名了</h2>
  <p class="note">你目前排第 {standing.rank} 名。要用暱稱顯示在公開榜單上嗎？</p>
  <form onsubmit={submit}>
    <label class="form-label">暱稱<input type="text" maxlength="24" bind:value={draft} placeholder="輸入暱稱"></label>
    <button class="text-button" type="button" onclick={() => draft = nicknameSuggestion(draft)}>抽一個暱稱</button>
    {#if status}<p class="note" role="alert">{status}</p>{/if}
    <div class="actions">
      <button class="secondary" type="button" disabled={saving} onclick={() => dialog?.close()}>保持匿名</button>
      <button class="primary" type="submit" disabled={saving || !publicNickname(draft)}>{saving ? '儲存中…' : '儲存暱稱'}</button>
    </div>
  </form>
</dialog>

<script lang="ts">
  import { publicNickname, sharePayload, sharedResultText, sharedResultTitle, storedShareId, type SharedResult } from './result-sharing'
  import { nicknameSuggestion, saveNickname } from './player-local'
  import { syncRankingNickname } from './ranking-client'

  let { score, nickname, onname }: { score: SharedResult; nickname: string; onname: (name:string) => void } = $props()
  let dialog: HTMLDialogElement
  let draft = $state('')
  let status = $state('')
  let readyLink = $state('')
  let busy = $state(false)
  let published: { body:string; url:string } | undefined

  function start() {
    const name = publicNickname(nickname)
    if (name) void share(name)
    else {
      draft = ''
      dialog.showModal()
    }
  }
  async function share(name: string) {
    if (busy) return
    busy = true
    status = ''
    readyLink = ''
    const result = {...score,nickname:name}
    try {
      const body = JSON.stringify(sharePayload(result))
      if (published?.body !== body) {
        const response = await fetch('/api/shared-results',{method:'POST',headers:{'Content-Type':'application/json'},body})
        if (!response.ok) throw new Error('Share creation failed')
        const {id} = await response.json()
        if (typeof id !== 'string' || !storedShareId.test(id)) throw new Error('Invalid share ID')
        published = {body,url:new URL('/share/'+id,location.origin).href}
      }
      const { url } = published
      if (name && name !== nickname) {
        onname(name)
        try { saveNickname(name) } catch { /* The public card still has the selected name. */ }
        void syncRankingNickname(name)
      }
      if (typeof navigator.share === 'function' && navigator.userActivation?.isActive !== false) {
        try {
          await navigator.share({url,title:sharedResultTitle(result),text:sharedResultText(result)})
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      await copy(url)
    } catch {
      status = '暫時無法建立成績連結，請再試一次。'
    } finally {
      busy = false
    }
  }
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      readyLink = ''
      status = '已複製成績連結。'
    } catch {
      readyLink = url
      status = '成績連結已建立。'
    }
  }
  function submit(name: string) {
    dialog.close()
    void share(name)
  }
</script>

<button class="primary" type="button" aria-haspopup={publicNickname(nickname) ? undefined : 'dialog'} disabled={busy} onclick={start}>
  {busy ? '正在建立連結…' : '分享成績連結'}
</button>
<dialog class="confirm-dialog score-share-dialog" bind:this={dialog} aria-label="設定分享暱稱">
  <h2>設定分享暱稱</h2>
  <p class="note">暱稱會顯示在分享圖上，並儲存在這台裝置供下次使用。</p>
  <form onsubmit={event => { event.preventDefault(); submit(publicNickname(draft)) }}>
    <label class="form-label">暱稱<input type="text" class="share-nickname" bind:value={draft} maxlength="24" placeholder="輸入暱稱"></label>
    <button class="text-button" type="button" onclick={() => draft = nicknameSuggestion(draft)}>抽一個暱稱</button>
    <div class="actions">
      <button class="secondary" type="button" onclick={() => submit('')}>匿名分享</button>
      <button class="primary" type="submit" disabled={!publicNickname(draft)}>儲存並分享</button>
    </div>
  </form>
</dialog>
{#if status}<p class="note share-feedback" role="status">{status}</p>{/if}
{#if readyLink}
  <div class="share-feedback">
    <label class="form-label">成績連結<input type="text" readonly value={readyLink} onfocus={event => event.currentTarget.select()}></label>
    <button class="text-button" type="button" onclick={() => copy(readyLink)}>複製連結</button>
  </div>
{/if}

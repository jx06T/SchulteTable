<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t, locale, localPath } = useI18n()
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
        published = {body,url:new URL(localPath('/share/'+id),location.origin).href}
      }
      const { url } = published
      if (name && name !== nickname) {
        onname(name)
        try { saveNickname(name) } catch { /* The public card still has the selected name. */ }
        void syncRankingNickname(name)
      }
      if (typeof navigator.share === 'function' && navigator.userActivation?.isActive !== false) {
        try {
          await navigator.share({url,title:sharedResultTitle(result,locale()),text:sharedResultText(result,locale())})
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      await copy(url)
    } catch {
      status = t('scoreLinkFailed')
    } finally {
      busy = false
    }
  }
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      readyLink = ''
      status = t('scoreLinkCopied')
    } catch {
      readyLink = url
      status = t('scoreLinkCreated')
    }
  }
  function submit(name: string) {
    dialog.close()
    void share(name)
  }
</script>

<button class="primary" type="button" aria-haspopup={publicNickname(nickname) ? undefined : 'dialog'} disabled={busy} onclick={start}>
  {busy ? t('buildingLink') : t('shareScoreLink')}
</button>
<dialog class="confirm-dialog score-share-dialog" bind:this={dialog} aria-label="{t('shareNickname')}">
  <h2>{t('shareNickname')}</h2>
  <p class="note">{t('shareNicknameHelp')}</p>
  <form onsubmit={event => { event.preventDefault(); submit(publicNickname(draft)) }}>
    <label class="form-label">{t('nickname')}<input type="text" class="share-nickname" bind:value={draft} maxlength="24" placeholder="{t('nicknamePlaceholder')}"></label>
    <button class="text-button" type="button" onclick={() => draft = nicknameSuggestion(draft,locale())}>{t('suggestNickname')}</button>
    <div class="actions">
      <button class="secondary" type="button" onclick={() => submit('')}>{t('shareAnonymous')}</button>
      <button class="primary" type="submit" disabled={!publicNickname(draft)}>{t('saveAndShare')}</button>
    </div>
  </form>
</dialog>
{#if status}<p class="note share-feedback" role="status">{status}</p>{/if}
{#if readyLink}
  <div class="share-feedback">
    <label class="form-label">{t('scoreLink')}<input type="text" readonly value={readyLink} onfocus={event => event.currentTarget.select()}></label>
    <button class="text-button" type="button" onclick={() => copy(readyLink)}>{t('copyLink')}</button>
  </div>
{/if}

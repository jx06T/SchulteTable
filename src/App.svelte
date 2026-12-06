<script lang="ts">
  import { onMount } from 'svelte'
  import Home from './lib/Home.svelte'
  import Settings from './lib/Settings.svelte'
  import Ready from './lib/Ready.svelte'
  import BoardPlay from './lib/BoardPlay.svelte'
  import Result from './lib/Result.svelte'
  import SiteFooter from './lib/SiteFooter.svelte'
  import { mainNavigation } from './lib/site-nav'
  import { boardPageFor } from './lib/board-pages'
  import { batchUrl, boardPath, playHash, readBoardSettings, readSettings, recoverReadySettings } from './lib/share-settings'
  import { clearActiveRound, createActiveRound, readActiveRound, saveActiveRound, type ActiveRound } from './lib/active-round'
  import { clock, readRounds, roundPrefix, type CompletedRound, type RoundPreview } from './lib/round'
  import { builtins, readPresets, removeSavedPreset, rulesKey, storagePrefix, type Preset } from './lib/presets'
  import { randomPreset } from './lib/random-preset'

  type Page = 'home' | 'edit' | 'ready' | 'play' | 'result' | 'history'
  let page = $state<Page>('home')
  let saved = $state<Preset[]>([])
  const lastConfigKey = 'schulte:last-config'
  let lastConfig = $state<Preset | null>(null)
  let rounds = $state<CompletedRound[]>([])
  let selectedId = $state(builtins[0].id)
  let randomConfig = $state<Preset | null>(null)
  let game = $state<Preset>({ ...builtins[0] })
  let notice = $state('')
  let ready = $state<Preset | null>(null)
  let editSource = $state<Preset | null>(null)
  let editorDraft = $state<Preset | null>(null)
  let result = $state<RoundPreview | null>(null)
  let activeRound = $state.raw<ActiveRound | null>(null)
  let returnFromReady: 'home' | 'edit' = 'home'
  let known = $derived([...builtins, ...saved])
  let selectedPreset = $derived(known.find(p => p.id === selectedId) ?? (lastConfig?.id === selectedId ? lastConfig : builtins[0]))
  let current = $derived(randomConfig ?? selectedPreset)
  let added = $derived(!!ready && known.some(p => rulesKey(p) === rulesKey(ready!)))
  let lastAddress = ''
  const address = () => location.pathname+location.search+location.hash

  function readPage(onBoard: boolean): Page {
    const hash = location.hash.slice(1).split('?')[0]
    return ['edit', 'ready', 'play', 'result', 'history'].includes(hash) ? hash as Page : onBoard ? 'ready' : 'home'
  }
  function replaceAddress(path: string) {
    history.replaceState(history.state,'',path)
    lastAddress = address()
  }
  function syncRoute() {
    if (lastAddress === address()) return
    lastAddress = address()
    const board = readBoardSettings(location.pathname,location.search)
    const preset = board?.preset ?? readSettings(location.hash)
    page = readPage(!!board)
    if (board && (board.recovered || (page === 'result' && !result))) {
      page = 'ready'
      replaceAddress(boardPath(board.preset))
      if (board.recovered) notice = '部分分享設定無法讀取，已用棋盤預設補齊。'
    }
    if (page === 'ready') {
      ready = preset
      if (!ready) {
        ready = recoverReadySettings(location.hash)
        notice = ready ? '部分分享設定無法讀取，已用棋盤預設補齊。' : '無法辨識分享連結的棋盤，請重新選擇。'
      }
      if (!board) replaceAddress(ready ? boardPath(ready) : '/#home')
      if (!ready) page = 'home'
    }
    editSource = page === 'edit' ? preset : null
    if (page === 'edit' && editSource && !board) replaceAddress(boardPath(editSource,'edit'))
    if (page === 'play') {
      if (preset) {
        if (!board) replaceAddress(boardPath(preset,'play'))
        openPlay(preset, true)
      } else activeRound = null
    }
    const layout = (page === 'ready' ? ready : page === 'result' ? result?.game : preset)?.layout
    const title = layout && page !== 'home' && page !== 'history' ? boardPageFor(layout)?.title : undefined
    document.title = (title ?? '線上舒爾特方格') + ' · Schulte Table'
    window.scrollTo(0, 0)
  }
  onMount(() => {
    try { saved = readPresets() } catch { notice = '無法讀取本機預設，仍可使用內建棋盤。' }
    try {
      const last = readSettings(localStorage.getItem(lastConfigKey) ?? '')
      if (last) lastConfig = { ...last, id:'recent' }
    } catch { /* The game is available without a prior configuration. */ }
    try { rounds = readRounds() } catch { notice = '歷史紀錄目前無法讀取。' }
    syncRoute()
    const refresh = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith(storagePrefix)) saved = readPresets()
      if (!e.key || e.key.startsWith(roundPrefix)) rounds = readRounds()
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('hashchange', syncRoute)
    window.addEventListener('popstate', syncRoute)
    return () => {
      window.removeEventListener('hashchange', syncRoute)
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('storage', refresh)
    }
  })

  function navigate(path: string) {
    if (address() !== path) history.pushState(history.state,'',path)
    syncRoute()
  }
  function go(next: 'home' | 'edit' | 'history') {
    navigate('/#'+next)
  }
  function followMenu(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(event.currentTarget.pathname+event.currentTarget.hash)
  }
  function choose(p: Preset) {
    randomConfig = null
    selectedId = p.id
    notice = ''
  }
  function drawRandom() {
    randomConfig = randomPreset(selectedPreset)
    notice = ''
  }
  function save(p: Preset): Preset | undefined {
    try {
      saved = readPresets()
      if ([...builtins,...saved].some(item => rulesKey(item) === rulesKey(p))) {
        notice = '已經是預設'
        return
      }
      const preset = { ...p, id: 'rules-' + encodeURIComponent(rulesKey(p)) }
      localStorage.setItem(storagePrefix + preset.id, JSON.stringify(preset))
      saved = [...saved, preset]
      choose(preset)
      notice = '已儲存在這台裝置。'
      return preset
    } catch { notice = '無法將預設儲存到這台裝置。' }
  }
  function saveAndStart(preset: Preset) {
    const stored = save(preset)
    if (stored) start(stored)
  }
  function saveAndOpenBatch(preset: Preset) {
    const stored = save(preset)
    if (stored) location.assign(batchUrl(stored))
  }
  function removePreset(preset: Preset) {
    try {
      removeSavedPreset(preset)
      saved = readPresets()
      if (selectedId === preset.id) choose(builtins[0])
      notice = '已移除「' + preset.name + '」。'
    } catch { notice = '無法移除本機預設。' }
  }
  function confirm(p: Preset) {
    returnFromReady = page === 'edit' ? 'edit' : 'home'
    if (page === 'edit') editorDraft = p
    notice = ''
    navigate(boardPath(p))
  }
  function cancelEdit() {
    if (editSource) navigate(boardPath(editSource))
    else go('home')
  }
  function openPlay(p: Preset, resume: boolean) {
    const hash = playHash(p)
    game = { ...p }
    if (resume && activeRound?.hash === hash) return
    lastConfig = { ...p, id:'recent' }
    if (!resume) {
      const key = rulesKey(p)
      if (randomConfig || rulesKey(current) !== key) {
        choose(known.find(preset => rulesKey(preset) === key) ?? lastConfig)
      }
    }
    try { localStorage.setItem(lastConfigKey,hash) } catch { /* Continue with the in-memory configuration. */ }
    result = null
    notice = ''
    activeRound = (resume ? readActiveRound(hash,p) : null) ?? createActiveRound(hash)
    saveActiveRound(activeRound)
  }
  function start(p: Preset) {
    openPlay(p, false)
    const path = boardPath(p,'play')
    if (address() !== path) navigate(path)
    else window.scrollTo(0, 0)
  }
  function finish(r: RoundPreview) {
    result = r
    if (r.record) {
      try {
        localStorage.setItem(roundPrefix + r.record.id, JSON.stringify(r.record))
        rounds = readRounds()
      } catch { notice = '本局已完成，但儲存空間無法寫入。仍可下載本局分享圖。' }
    }
    activeRound = null
    clearActiveRound()
    navigate(boardPath(r.game,'result'))
  }
  async function openRecord(record: CompletedRound) {
    const { recordImage } = await import('./lib/board-renderer')
    if (page !== 'history') return
    game = {...record.game}
    result = { game, record, elapsed:record.elapsed, expired:false,
      errors:record.picks.filter(pick => pick.value !== pick.expected).length,
      image:recordImage(game,record.seed,record.values,record.elapsed,record.layoutVersion ?? 1) }
    navigate(boardPath(game,'result'))
  }
</script>

<div class="shell">
  <header class="masthead">
    <a class="brand" href="/#home" onclick={followMenu} aria-label="Schulte Table 首頁"><i aria-hidden="true"></i>Schulte Table</a>
    <nav aria-label="主選單">
      {#each mainNavigation as item}
        <a href={item.href} onclick={followMenu} aria-current={item.page === (page === 'history' ? 'history' : 'home') ? 'page' : undefined}>{item.label}</a>
      {/each}
    </nav>
  </header>
  <main>
    {#if page === 'home'}
      <Home {saved} {current} {lastConfig} randomized={!!randomConfig} onchoose={choose} onrandom={drawRandom} onconfirm={confirm}
        onedit={() => { notice = ''; editorDraft = null; go('edit') }}
        onadd={save} onremove={removePreset}/>
    {:else if page === 'edit'}
      <section class="interior wide">
        {#key editSource}
          <Settings initial={editSource ?? editorDraft ?? current} fromReady={!!editSource} {known}
            onsaveandstart={saveAndStart} onsaveandbatch={saveAndOpenBatch} onapply={confirm} oncancel={cancelEdit}/>
        {/key}
      </section>
    {:else if page === 'ready'}
      {#if ready}
        {#key boardPath(ready)}
          <Ready preset={ready} {added} onadd={() => ready && save(ready)} onstart={() => ready && start(ready)} onback={() => go(returnFromReady)} onedit={() => { if (ready) navigate(boardPath(ready,'edit')) }}/>
        {/key}
      {:else}
        <section class="interior"><h1>設定連結無法讀取</h1><p class="note">請選擇棋盤，或重新複製完整連結。</p><button class="primary" onclick={() => go('home')}>回到首頁</button></section>
      {/if}
    {:else if page === 'play'}
      {#if activeRound}
        {#key activeRound.id}
          <BoardPlay {game} run={activeRound} onfinish={finish} onrestart={() => start(game)}/>
        {/key}
      {:else}
        <section class="interior"><h1>遊戲設定無法讀取</h1><p class="note">請從首頁選擇棋盤，或開啟完整的遊戲連結。</p><button class="primary" onclick={() => go('home')}>回到首頁</button></section>
      {/if}
    {:else if page === 'result'}
      {#if result}
        <Result {result} {rounds} onrestart={() => start(game)} onhome={() => go('home')} onhistory={() => go('history')}/>
      {:else}
        <section class="interior"><h1>尚無本局結果</h1><button class="primary" onclick={() => go('home')}>回到首頁</button></section>
      {/if}
    {:else}
      <section class="interior">
        <div class="section-heading"><h1>歷史紀錄</h1><span>{rounds.length} 局</span></div>
        <div class="history-head"><span>日期／棋盤</span><span>用時</span><span>完成格數</span></div>
        {#each rounds as r (r.id)}
          <button class="history-row" onclick={() => openRecord(r)}>
            <span>{r.game.name}<small>{new Date(r.completedAt).toLocaleString('zh-TW')}</small></span>
            <strong>{clock(r.elapsed)}</strong><span>{r.values.length} / {r.game.count}</span>
          </button>
        {:else}
          <div class="history-empty"><h2>還沒有完成的棋局</h2><p>完成一局後，可在這裡查看成績與當時的棋盤。</p></div>
        {/each}
        <button class="primary history-home" onclick={() => go('home')}>回到首頁</button>
      </section>
    {/if}
    {#if notice}<p role="status" class="notice">{notice}</p>{/if}
  </main>
  <SiteFooter/>
</div>

<script lang="ts">
  import { onMount } from 'svelte'
  import BoardDiagram from './lib/BoardDiagram.svelte'
  import Settings from './lib/Settings.svelte'
  import Ready from './lib/Ready.svelte'
  import BoardPlay from './lib/BoardPlay.svelte'
  import ConfirmDialog from './lib/ConfirmDialog.svelte'
  import Result from './lib/Result.svelte'
  import Icon from './lib/Icon.svelte'
  import SiteFooter from './lib/SiteFooter.svelte'
  import { playHash, readyHash, readSettings } from './lib/share-settings'
  import { clearActiveRound, createActiveRound, readActiveRound, saveActiveRound, type ActiveRound } from './lib/active-round'
  import { clock, readRounds, roundPrefix, type CompletedRound, type RoundPreview } from './lib/round'
  import { builtins, range, readPresets, removeSavedPreset, rulesKey, storagePrefix, type Preset } from './lib/presets'

  type Page = 'home' | 'edit' | 'ready' | 'play' | 'result' | 'history'
  let page = $state<Page>('home')
  let saved = $state<Preset[]>([])
  const lastConfigKey = 'schulte:last-config'
  let lastConfig = $state<Preset | null>(null)
  let pendingRemoval = $state<Preset | null>(null)
  let rounds = $state<CompletedRound[]>([])
  let current = $state<Preset>({ ...builtins[0] })
  let game = $state<Preset>({ ...builtins[0] })
  let notice = $state('')
  const icons: Record<Preset['layout'], string> = { 經典方格: '▦', 同心圓環: '◎', 蜂巢: '⬡', 不規則多邊形: '⬠', 隨機散佈: '◌' }
  let ready = $state<Preset | null>(null)
  let result = $state<RoundPreview | null>(null)
  let activeRound = $state.raw<ActiveRound | null>(null)
  let returnFromReady: 'home' | 'edit' = 'home'
  let known = $derived([...builtins, ...saved])
  let added = $derived(!!ready && known.some(p => rulesKey(p) === rulesKey(ready!)))
  function readPage(): Page {
    const hash = location.hash.slice(1).split('?')[0]
    return ['edit', 'ready', 'play', 'result', 'history'].includes(hash) ? hash as Page : 'home'
  }
  onMount(() => {
    try { saved = readPresets() } catch { notice = '無法讀取本機預設，仍可使用內建棋盤。' }
    try {
      const last = readSettings(localStorage.getItem(lastConfigKey) ?? '')
      if (last) lastConfig = { ...last, id:'recent' }
    } catch { /* The game is available without a prior configuration. */ }
    try { rounds = readRounds() } catch { notice = '歷史紀錄目前無法讀取。' }
    const sync = () => {
      page = readPage()
      if (page !== 'home') pendingRemoval = null
      if (page === 'ready') ready = readSettings(location.hash)
      if (page === 'play') {
        const preset = readSettings(location.hash)
        if (preset) openPlay(preset, true)
        else activeRound = null
      }
      window.scrollTo(0, 0)
    }
    sync()
    const refresh = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith(storagePrefix)) saved = readPresets()
      if (!e.key || e.key.startsWith(roundPrefix)) rounds = readRounds()
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('hashchange', sync)
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('storage', refresh) }
  })
  function go(next: Page) {
    page = next
    location.hash = next
  }
  function choose(p: Preset) {
    current = { ...p }
    notice = ''
  }
  function save(p: Preset, stay = false) {
    try {
      saved = readPresets()
      if ([...builtins,...saved].some(item => rulesKey(item) === rulesKey(p))) {
        notice = '已經是預設'
        return
      }
      const preset = { ...p, id: 'rules-' + encodeURIComponent(rulesKey(p)) }
      localStorage.setItem(storagePrefix + preset.id, JSON.stringify(preset))
      saved = [...saved, preset]
      current = preset
      notice = '已儲存在這台裝置。'
      if (!stay) go('home')
    } catch { notice = '無法寫入本機儲存空間，可先套用設定。' }
  }
  function removePreset() {
    const preset = pendingRemoval
    if (!preset) return
    try {
      removeSavedPreset(preset)
      saved = readPresets()
      if (current.id === preset.id) choose(builtins[0])
      notice = '已移除「' + preset.name + '」。'
    } catch { notice = '無法移除本機預設。' }
    pendingRemoval = null
  }
  function confirm(p: Preset) {
    returnFromReady = page === 'edit' ? 'edit' : 'home'
    current = { ...p }
    notice = ''
    location.hash = readyHash(p)
  }
  function openPlay(p: Preset, resume: boolean) {
    const hash = playHash(p)
    game = { ...p }
    if (resume && activeRound?.hash === hash) return
    lastConfig = { ...p, id:'recent' }
    try { localStorage.setItem(lastConfigKey,hash) } catch { /* Continue with the in-memory configuration. */ }
    result = null
    notice = ''
    activeRound = (resume ? readActiveRound(hash,p) : null) ?? createActiveRound(hash)
    saveActiveRound(activeRound)
  }
  function start(p: Preset) {
    openPlay(p, false)
    page = 'play'
    if (location.hash !== playHash(p)) location.hash = playHash(p)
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
    go('result')
  }
  async function openRecord(record: CompletedRound) {
    const { recordImage } = await import('./lib/board-renderer')
    if (page !== 'history') return
    game = {...record.game}
    result = { game, record, elapsed:record.elapsed, expired:false,
      errors:record.picks.filter(pick => pick.value !== pick.expected).length,
      image:recordImage(game,record.seed,record.values,record.elapsed,record.layoutVersion ?? 1) }
    go('result')
  }
</script>

<div class="shell">
  <header class="masthead">
    <a class="brand" href="#home" aria-label="Schulte Table 首頁"><i aria-hidden="true"></i>Schulte Table</a>
    <nav aria-label="主選單">
      <a href="#home" aria-current={page !== 'history' ? 'page' : undefined}>開始遊戲</a>
      <a href="#history" aria-current={page === 'history' ? 'page' : undefined}>查看歷史紀錄</a>
    </nav>
  </header>
  <main>
    {#if page === 'home'}
      <section class="poster" aria-label="舒爾特方格">
        <div class="title-cut"><h1>舒爾特<span>方格</span></h1></div>
        <div class="poster-art" aria-hidden="true"><div class="plate"></div><div class="loops"><i></i><i></i><i></i></div></div>
      </section>
      <div class="selection">
        <section class="preset-panel">
          <div class="section-heading"><h2>選擇棋盤</h2><button class="text-button" onclick={() => { notice = ''; go('edit') }}>＋ 自訂設定</button></div>
          {#each [...builtins, ...saved, ...(current.id === 'draft' ? [current] : [])] as p (p.id)}
            <div class="preset-row">
            <button class="preset" aria-pressed={current.id === p.id} onclick={() => choose(p)}>
              <span class="preset-badge">{builtins.some(preset => preset.id === p.id) ? '官方' : '自訂'}</span>
              <span class="glyph" aria-hidden="true">{#if p.layout === '隨機散佈'}<Icon name="scatter"/>{:else}{icons[p.layout]}{/if}</span><strong>{p.name}</strong><span class="quantity">{p.count} 格</span>
            </button>
            {#if saved.some(preset => preset.id === p.id)}
              <button class="text-button preset-meta" aria-label={'移除預設「' + p.name + '」'} onclick={() => pendingRemoval = p}>移除</button>
            {/if}
            </div>
          {/each}
          {#if lastConfig}
            {@const previous = lastConfig}
            {@const alreadySaved = known.some(p=>rulesKey(p)===rulesKey(previous))}
            <div class="preset-row recent-row">
              <button class="preset" aria-pressed={current.id === previous.id} onclick={() => choose(previous)}>
                <strong>上一輪配置 <small>{previous.name}</small></strong><span class="quantity">{previous.count} 格</span>
              </button>
              <button class="text-button preset-meta" disabled={alreadySaved} onclick={() => save(previous)}>{alreadySaved ? '已是預設' : '加入預設'}</button>
            </div>
          {/if}
        </section>
        <section class="preview-panel">
          <div class="preview-heading"><h2>棋盤預覽</h2><span>{current.name}</span></div>
          <div class="sample-image home-sample"><BoardDiagram preset={current}/></div>
          <p class="summary">{current.count} 格　·　{range(current).join(' → ')}　·　{current.motion ? '動態' : '靜止'}{current.countdown ? '　·　限時 ' + current.limit + ' 秒' : ''}{current.memory ? '　·　記憶 ' + current.seconds + ' 秒' : ''}</p>
          <button class="primary start" onclick={() => confirm(current)}>確認棋盤 <Icon name="arrow"/></button>
        </section>
      </div>
      {#if pendingRemoval}
        <ConfirmDialog title="移除自訂預設？" confirmText="移除預設" onconfirm={removePreset} oncancel={() => pendingRemoval = null}>將從這台裝置移除「{pendingRemoval.name}」。</ConfirmDialog>
      {/if}
    {:else if page === 'edit'}
      <section class="interior wide"><Settings initial={current} {known} onsave={save} onapply={confirm} oncancel={() => go('home')}/></section>
    {:else if page === 'ready'}
      {#if ready}
        {#key readyHash(ready)}
          <Ready preset={ready} {added} onadd={() => ready && save(ready,true)} onstart={() => ready && start(ready)} onback={() => go(returnFromReady)}/>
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
        <Result {result} onrestart={() => start(game)} onhome={() => go('home')} onhistory={() => go('history')}/>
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

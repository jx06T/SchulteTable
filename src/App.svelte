<script lang="ts">
  import { onMount } from 'svelte'
  import Home from './lib/Home.svelte'
  import Settings from './lib/Settings.svelte'
  import Ready from './lib/Ready.svelte'
  import BoardPlay from './lib/BoardPlay.svelte'
  import Result from './lib/Result.svelte'
  import PublicResult from './lib/PublicResult.svelte'
  import PlayerRecords from './lib/PlayerRecords.svelte'
  import SiteFooter from './lib/SiteFooter.svelte'
  import { languageSwitchContent, mainNavigation } from './lib/site-nav'
  import { homeTitleFor } from './lib/home-content'
  import { alternateLocale, languageNames, localeFromPath, localizedPath, unlocalizedPath } from './lib/locale'
  import { localLabel, translate, type MessageKey } from './lib/messages'
  import { setLocale } from './lib/i18n-context'
  import { localizedBoardPage } from './lib/localized-game'
  import { batchUrl, boardPath, playHash, readBoardSettings, readSettings, recoverReadySettings } from './lib/share-settings'
  import { clearActiveRound, createActiveRound, readActiveRound, saveActiveRound, type ActiveRound } from './lib/active-round'
  import { previewOfRound, readRounds, roundPrefix, type CompletedRound, type RoundPreview } from './lib/round'
  import { readSharedResult, sharedResultTitle, storedShareId, type SharedResult } from './lib/result-sharing'
  import { builtins, readPresets, removeSavedPreset, rulesKey, storagePrefix, type Preset } from './lib/presets'
  import { randomPreset } from './lib/random-preset'
  import { homeCategories, homePresets, officialByPresetId, officialRankedPresets, type HomeCategory } from './lib/official-challenges'
  import { flushRankedRounds, getRankedTicket, queueRankedRound, readRankingSummary, receiptPrefix } from './lib/ranking-client'
  import { readNickname } from './lib/player-local'
  import { achievementTitles, newlyUnlocked, type Achievement } from './lib/achievements'

  const locale = localeFromPath(location.pathname)
  setLocale(() => locale)
  const t = (key: MessageKey, ...values: (string | number)[]) => translate(locale,key,...values)
  const localPath = (path: string) => localizedPath(path,locale)
  const otherLanguage = alternateLocale(locale)
  let languageHref = $state(localizedPath(location.pathname+location.search+location.hash,otherLanguage))
  const languageDraftKey = 'schulte:language-draft'
  type LanguageDraft = { preset: Preset; name: string }
  let editor = $state<{ captureLanguageDraft: () => LanguageDraft | undefined }>()
  let languageDraft = $state<LanguageDraft>()

  type Page = 'home' | 'edit' | 'ready' | 'play' | 'result' | 'history' | 'share'
  let page = $state<Page>('home')
  let saved = $state<Preset[]>([])
  const lastConfigKey = 'schulte:last-config'
  const homeSelectionKey = 'schulte:home-selection'
  let lastConfig = $state<Preset | null>(null)
  let rounds = $state<CompletedRound[]>([])
  let category = $state<HomeCategory>('easy')
  let homeSelections = $state<Partial<Record<HomeCategory,string>>>({})
  let randomConfig = $state<Preset | null>(null)
  let game = $state<Preset>({ ...builtins[0] })
  let notice = $state('')
  let ready = $state<Preset | null>(null)
  let editSource = $state<Preset | null>(null)
  let editorDraft = $state<Preset | null>(null)
  let restoredEditorDraft = $state<Preset>()
  let result = $state<RoundPreview | null>(null)
  let publicScore = $state<SharedResult>()
  let publicId = $state<string>()
  let shownResultId = ''
  const resultStorageKey = 'schulte:session-result:'
  let activeRound = $state.raw<ActiveRound | null>(null)
  let preparingRanked = $state('')
  let rankingRevision = $state(0)
  let unlocked = $state<Achievement[]>([])
  const topTenKey = 'schulte:top-ten-achievement'
  let knownTopTen: boolean | undefined
  let rankAchievementCheck: Promise<void> | undefined
  let returnFromReady: 'home' | 'edit' | 'history' = 'home'
  let profileSearch = $state('')
  let recordReturn = $state('')
  let known = $derived([...officialRankedPresets, ...saved])
  let homeOptions = $derived(category === 'custom' ? saved : homePresets(category))
  let selectedPreset = $derived(
    (homeSelections[category] === 'recent' ? lastConfig : homeOptions.find(p => p.id === homeSelections[category])) ?? homeOptions[0] ?? null
  )
  let current = $derived(randomConfig ?? selectedPreset)
  let added = $derived(!!ready && known.some(p => rulesKey(p) === rulesKey(ready!)))
  let lastAddress = ''
  const address = () => location.pathname+location.search+location.hash

  function readPage(onBoard: boolean): Page {
    const path = unlocalizedPath(location.pathname).replace(/\/$/,'')
    if (path === '/me') return 'history'
    if (onBoard && path.endsWith('/play')) return 'play'
    const hash = location.hash.slice(1).split('?')[0]
    return ['edit', 'ready', 'play', 'result', 'history'].includes(hash) ? hash as Page : onBoard ? 'ready' : 'home'
  }
  function replaceAddress(path: string) {
    history.replaceState(history.state,'',localPath(path))
    lastAddress = address()
    languageHref = localizedPath(lastAddress,otherLanguage)
  }
  function syncRoute() {
    if (lastAddress === address()) return
    lastAddress = address()
    languageHref = localizedPath(lastAddress,otherLanguage)
    const basePath = unlocalizedPath(location.pathname)
    const shareId = basePath.startsWith('/share/') ? basePath.slice('/share/'.length) : ''
    if (storedShareId.test(shareId)) {
      publicId = shareId
      publicScore = undefined
      page = 'share'
      document.title = t('sharePageTitle')
      window.scrollTo(0,0)
      return
    }
    const shareAddress = new URL(location.href)
    shareAddress.pathname = basePath
    const share = readSharedResult(shareAddress)
    if (share && 'result' in share) {
      publicId = undefined
      publicScore = share.result
      page = 'share'
      document.title = sharedResultTitle(publicScore,locale)
      window.scrollTo(0,0)
      return
    }
    if (share && 'settings' in share && share.preset) replaceAddress(boardPath(share.preset))
    const board = readBoardSettings(location.pathname,location.search)
    const preset = board?.preset ?? readSettings(location.hash)
    page = readPage(!!board)
    if (page === 'result') {
      const id = new URLSearchParams(location.hash.split('?')[1]).get('id')
      if (id !== shownResultId || !result) {
        const record = id ? rounds.find(round => round.id === id) : undefined
        result = record ? previewOfRound(record) : null
        if (!result && id) {
          try {
            const snapshot = JSON.parse(sessionStorage.getItem(resultStorageKey) ?? 'null')
            if (snapshot?.id === id) result = snapshot.result
          } catch { /* No readable snapshot. */ }
        }
      }
      shownResultId = id ?? ''
      recordReturn = typeof history.state?.recordReturn === 'string' ? history.state.recordReturn : ''
      if (result) game = {...result.game}
    }
    if (page === 'history' && basePath !== '/me') replaceAddress('/me')
    if (page === 'history') profileSearch = location.search
    if (page === 'home' && location.hash === '#home') replaceAddress('/'+location.search)
    if (board && (board.recovered || (page === 'result' && !result))) {
      page = 'ready'
      replaceAddress(boardPath(board.preset))
      if (board.recovered) notice = t('recoveredSetup')
    }
    if (page === 'ready') {
      ready = preset
      if (!ready) {
        ready = recoverReadySettings(location.hash)
        notice = ready ? t('recoveredSetup') : t('badSharedBoard')
      }
      if (!board) replaceAddress(ready ? boardPath(ready) : '/')
      if (!ready) page = 'home'
    }
    editSource = page === 'edit' ? preset : null
    if (page === 'edit' && editSource && !board) replaceAddress(boardPath(editSource,'edit'))
    const editorReturn = history.state?.editorReturn
    restoredEditorDraft = page === 'edit' && editorReturn?.path === address() ? editorReturn.draft : undefined
    if (page === 'play') {
      if (preset) {
        if (!board || !location.pathname.endsWith('/play')) replaceAddress(boardPath(preset,'play'))
        openPlay(preset, true)
      } else activeRound = null
    }
    const layout = (page === 'ready' ? ready : page === 'result' ? result?.game : preset)?.layout
    const title = layout && page !== 'home' && page !== 'history' ? localizedBoardPage(layout,locale)?.title : undefined
    document.title = page === 'home' ? homeTitleFor(locale) : (page === 'history' ? t('navRecords') : title ?? '舒爾特方格') + ' · Schulte Table'
    window.scrollTo(0, 0)
  }
  onMount(() => {
    try { saved = readPresets() } catch { notice = t('unableToReadPresets') }
    try {
      const last = readSettings(localStorage.getItem(lastConfigKey) ?? '')
      if (last) lastConfig = { ...last, id:'recent' }
    } catch { /* The game is available without a prior configuration. */ }
    try {
      const preference = JSON.parse(localStorage.getItem(homeSelectionKey) ?? 'null')
      if (typeof preference?.category === 'string' && Object.hasOwn(homeCategories,preference.category)) category = preference.category
      for (const key of Object.keys(homeCategories) as HomeCategory[]) {
        if (typeof preference?.selections?.[key] === 'string') homeSelections[key] = preference.selections[key]
      }
      const savedCategory = preference?.category
      const moved = category === 'custom' ? undefined : officialByPresetId.get(preference?.selections?.[savedCategory])
      if (moved && (savedCategory === 'variant' || moved.difficulty !== category)) {
        if (homeSelections[category] === moved.preset.id) delete homeSelections[category]
        category = moved.difficulty
        homeSelections[category] = moved.preset.id
        saveHomeSelection()
      } else if (savedCategory === 'variant') {
        category = 'hard'
        saveHomeSelection()
      }
    } catch { /* The default selection works without storage. */ }
    try { rounds = readRounds() } catch { notice = t('unableToReadHistory') }
    syncRoute()
    if (page === 'edit') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(languageDraftKey) ?? 'null')
        if (saved?.path === address() && saved.draft?.preset && typeof saved.draft.name === 'string') {
          languageDraft = saved.draft
          sessionStorage.removeItem(languageDraftKey)
        }
      } catch { /* The editor can open with the settings from the URL. */ }
    }
    const refresh = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith(storagePrefix)) saved = readPresets()
      if (!e.key || e.key.startsWith(roundPrefix)) rounds = readRounds()
      if (!e.key || e.key.startsWith(receiptPrefix)) rankingsUpdated()
      if (e.key === topTenKey && e.newValue === 'yes') knownTopTen = true
    }
    try {
      const stored = localStorage.getItem(topTenKey)
      knownTopTen = stored === 'yes' ? true : stored === 'no' ? false : undefined
    } catch { /* Keep achievement state in this tab. */ }
    const flush = () => { void flushRankedRounds(rankSubmissionUpdated) }
    const refreshOnFocus = () => {
      flush()
      if (knownTopTen === false) void refreshRankAchievement()
    }
    flush()
    if (knownTopTen === false) void refreshRankAchievement()
    const retry = window.setInterval(flush,30000)
    window.addEventListener('online',refreshOnFocus)
    window.addEventListener('focus',refreshOnFocus)
    window.addEventListener('storage', refresh)
    window.addEventListener('hashchange', syncRoute)
    window.addEventListener('popstate', syncRoute)
    return () => {
      window.removeEventListener('hashchange', syncRoute)
      window.removeEventListener('popstate', syncRoute)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('online',refreshOnFocus)
      window.removeEventListener('focus',refreshOnFocus)
      window.clearInterval(retry)
    }
  })

  function rankingsUpdated() { rankingRevision++ }

  function refreshRankAchievement() {
    if (knownTopTen === true || !navigator.onLine) return
    rankAchievementCheck ??= readRankingSummary(AbortSignal.timeout(5000)).then(({topTenUnlocked}) => {
      if (knownTopTen === true || typeof topTenUnlocked !== 'boolean') return
      // The first check establishes whether this player already earned it.
      if (topTenUnlocked && knownTopTen === false) announceAchievements(['topTen'])
      knownTopTen = topTenUnlocked
      try { localStorage.setItem(topTenKey,topTenUnlocked ? 'yes' : 'no') }
      catch { /* Keep achievement state in this tab. */ }
    }).catch(() => { /* Retry when another result is submitted or the tab regains focus. */ })
      .finally(() => { rankAchievementCheck = undefined })
    return rankAchievementCheck
  }

  function rankSubmissionUpdated() {
    rankingsUpdated()
    // A check begun before the submission may still be in flight.
    void Promise.resolve(rankAchievementCheck).then(refreshRankAchievement)
  }

  function announceAchievements(earned: Achievement[]) {
    if (earned.length) unlocked = [...new Set([...unlocked,...earned])]
  }

  function navigate(path: string, state = history.state) {
    const target = localPath(path)
    if (address() !== target) history.pushState(state,'',target)
    languageDraft = undefined
    syncRoute()
  }
  function preserveLanguageDraft(event: MouseEvent) {
    if (page !== 'edit' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const draft = editor?.captureLanguageDraft()
    if (!draft) return
    try { sessionStorage.setItem(languageDraftKey,JSON.stringify({path:languageHref,draft})) }
    catch { /* The applied settings are still carried by the switch link. */ }
  }
  function go(next: 'home' | 'edit' | 'history') {
    const search = page === 'result' ? recordReturn : page === 'ready' ? profileSearch : ''
    navigate(next === 'home' ? '/' : next === 'history' ? '/me'+search : '/#edit')
  }
  function followMenu(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (page === 'history' && unlocalizedPath(event.currentTarget.pathname).startsWith('/boards/')) returnFromReady = 'history'
    navigate(event.currentTarget.pathname+event.currentTarget.search+event.currentTarget.hash)
  }
  function choose(p: Preset) {
    randomConfig = null
    const official = officialByPresetId.get(p.id)?.difficulty
    if (official) category = official
    else if (p.id !== 'recent') category = 'custom'
    homeSelections[category] = p.id
    saveHomeSelection()
    notice = ''
  }
  function saveHomeSelection() {
    try { localStorage.setItem(homeSelectionKey,JSON.stringify({category,selections:homeSelections})) }
    catch { /* Keep the in-memory selection when storage is unavailable. */ }
  }
  function changeCategory(value: HomeCategory) {
    if (value === category) return
    const layout = selectedPreset?.layout
    randomConfig = null
    category = value
    if (!homeSelections[value]) homeSelections[value] = homeOptions.find(preset => preset.layout === layout)?.id ?? homeOptions[0]?.id
    saveHomeSelection()
  }
  function drawRandom() {
    randomConfig = randomPreset(selectedPreset ?? builtins[0],randomConfig)
    notice = ''
  }
  function save(p: Preset): Preset | undefined {
    try {
      saved = readPresets()
      if ([...officialRankedPresets,...saved].some(item => rulesKey(item) === rulesKey(p))) {
        notice = t('presetExists')
        return
      }
      const preset = { ...p, id: 'rules-' + encodeURIComponent(rulesKey(p)) }
      localStorage.setItem(storagePrefix + preset.id, JSON.stringify(preset))
      saved = [...saved, preset]
      choose(preset)
      notice = t('savedOnDevice')
      return preset
    } catch { notice = t('unableToSavePreset') }
  }
  function saveAndStart(preset: Preset) {
    const stored = save(preset)
    if (stored) {
      start(stored)
      notice = t('savedNamed',stored.name)
    }
  }
  function saveAndOpenBatch(preset: Preset) {
    const stored = save(preset)
    if (stored) location.assign(localPath(batchUrl(stored)))
  }
  function removePreset(preset: Preset) {
    try {
      removeSavedPreset(preset)
      saved = readPresets()
      if (homeSelections.custom === preset.id) {
        delete homeSelections.custom
        saveHomeSelection()
      }
      notice = t('removedNamed') + preset.name + (locale === 'en' ? '”.' : '」。')
    } catch { notice = t('unableToRemovePreset') }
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
      if (randomConfig || !current || rulesKey(current) !== key) {
        choose(known.find(preset => rulesKey(preset) === key) ?? lastConfig)
      }
    }
    try { localStorage.setItem(lastConfigKey,hash) } catch { /* Continue with the in-memory configuration. */ }
    result = null
    recordReturn = ''
    notice = ''
    const checkpoint = (resume ? readActiveRound(hash,p) : null) ?? createActiveRound(hash)
    activeRound = checkpoint
    saveActiveRound(checkpoint)
    if (checkpoint.openedAt === null && !checkpoint.ranked && !checkpoint.rankingChecked) {
      preparingRanked = checkpoint.id
      void prepareRanked(checkpoint,p)
    }
  }
  async function prepareRanked(checkpoint: ActiveRound, p: Preset) {
    if (knownTopTen === undefined) void refreshRankAchievement()
    const ticket = await getRankedTicket(checkpoint,p,readNickname())
    if (activeRound !== checkpoint) return
    if (ticket) {
      checkpoint.ranked = ticket
      checkpoint.seed = ticket.seed
      checkpoint.layoutVersion = ticket.layoutVersion
    }
    checkpoint.rankingChecked = true
    saveActiveRound(checkpoint)
    preparingRanked = ''
  }
  function start(p: Preset, state = history.state) {
    unlocked = []
    openPlay(p, false)
    const path = boardPath(p,'play')
    if (address() !== localPath(path)) navigate(path,state)
    else window.scrollTo(0, 0)
  }
  function startFromEditor(official: Preset, draft: Preset) {
    history.replaceState({...history.state,editorReturn:{path:address(),draft}},'')
    start(official,{})
  }
  function finish(r: RoundPreview) {
    result = r
    const id = r.record?.id ?? activeRound?.id ?? crypto.randomUUID()
    shownResultId = id
    if (r.record) {
      announceAchievements(newlyUnlocked(rounds,r.record))
      try {
        localStorage.setItem(roundPrefix + r.record.id, JSON.stringify(r.record))
        rounds = readRounds()
      } catch { notice = t('unableToSaveRound') }
      if (activeRound?.ranked) {
        queueRankedRound(r.record,activeRound.ranked)
        rankingsUpdated()
        void flushRankedRounds(rankSubmissionUpdated)
      }
    }
    if (!r.record || !rounds.some(round => round.id === id)) {
      try { sessionStorage.setItem(resultStorageKey,JSON.stringify({id,result:r})) } catch { /* Keep the current result available in memory. */ }
    }
    activeRound = null
    clearActiveRound()
    navigate(boardPath(r.game,'result')+'?'+new URLSearchParams({id}),{})
  }
  function openRecord(record: CompletedRound) {
    navigate(boardPath(record.game,'result')+'?'+new URLSearchParams({id:record.id}),{ recordReturn:location.search })
  }
</script>

<div class="shell">
  <header class="masthead">
    <a class="brand" href={localPath('/')} onclick={followMenu} aria-label="{t('brandHome')}"><i aria-hidden="true"></i><span>Schulte Table</span></a>
    <nav aria-label="{t('navLabel')}">
      {#each mainNavigation as item}
        <a href={localPath(item.href)} onclick={followMenu} aria-current={item.page === (page === 'history' ? 'history' : 'home') ? 'page' : undefined}>{t(item.label)}</a>
      {/each}
    </nav>
    <a class="language-switch" href={languageHref} lang={otherLanguage} hreflang={otherLanguage} aria-label={languageNames[otherLanguage]} title={languageNames[otherLanguage]} onclick={preserveLanguageDraft}>{@html languageSwitchContent(otherLanguage)}</a>
  </header>
  <main>
    {#if page === 'home'}
      <Home {saved} {homeOptions} {category} oncategory={changeCategory} {current} {lastConfig} randomized={!!randomConfig} onchoose={choose} onrandom={drawRandom} onconfirm={confirm}
        onedit={() => { notice = ''; editorDraft = null; go('edit') }}
        onadd={save} onremove={removePreset}/>
    {:else if page === 'edit'}
      <section class="interior wide">
        {#key languageDraft ?? editSource}
          <Settings bind:this={editor} initial={languageDraft?.preset ?? restoredEditorDraft ?? editSource ?? editorDraft ?? current ?? builtins[0]} draftName={languageDraft?.name} fromReady={!!editSource} {known}
            onsaveandstart={saveAndStart} onsaveandbatch={saveAndOpenBatch} onapply={confirm} onchallenge={startFromEditor} oncancel={cancelEdit}/>
        {/key}
      </section>
    {:else if page === 'ready'}
      {#if ready}
        {#key boardPath(ready)}
          <Ready preset={ready} {added} {rankingRevision} onadd={() => ready && save(ready)} onstart={() => ready && start(ready)} onback={() => go(returnFromReady)} onedit={() => { if (ready) navigate(boardPath(ready,'edit')) }}/>
        {/key}
      {:else}
        <section class="interior"><h1>{t('invalidSetup')}</h1><p class="note">{t('pickOrRecopy')}</p><button class="primary" onclick={() => go('home')}>{t('backHome')}</button></section>
      {/if}
    {:else if page === 'play'}
      {#if activeRound}
        {#key activeRound.id}
          {#if preparingRanked === activeRound.id}
            <section class="interior"><p class="note" role="status">{t('preparingBoard')}</p></section>
          {:else}
            <BoardPlay {game} run={activeRound} onfinish={finish} onrestart={() => start(game)}/>
          {/if}
        {/key}
      {:else}
        <section class="interior"><h1>{t('invalidGame')}</h1><p class="note">{t('pickOrOpen')}</p><button class="primary" onclick={() => go('home')}>{t('backHome')}</button></section>
      {/if}
    {:else if page === 'share'}
      {#key publicId ?? publicScore}
        <PublicResult id={publicId} legacy={publicScore} onfollow={followMenu}/>
      {/key}
    {:else if page === 'result'}
      {#if result}
        <Result {result} {rounds} {rankingRevision} fromHistory={!!recordReturn} onrestart={() => start(game)} onhome={() => go('home')} onhistory={() => go('history')}/>
      {:else}
        <section class="interior"><h1>{t('noResult')}</h1><button class="primary" onclick={() => go('home')}>{t('backHome')}</button></section>
      {/if}
    {:else}
      {#key profileSearch}
        <PlayerRecords {rounds} {rankingRevision} search={profileSearch} onopen={openRecord} onfollow={followMenu}
          onrestore={() => { saved = readPresets(); rounds = readRounds() }}/>
      {/key}
    {/if}
    {#if notice}<p role="status" class="notice">{notice}</p>{/if}
  </main>
  <div role="status" class="sr-only">
    {#if unlocked.length && page !== 'play'}{t('achievementUnlocked')} {unlocked.map(key => localLabel(achievementTitles[key],locale)).join(locale === 'en' ? ', ' : '、')}{/if}
  </div>
  {#if unlocked.length && page !== 'play'}
    <aside class="achievement-notice" aria-label="{t('newAchievement')}">
      <div><small>{t('achievementUnlocked')}</small><strong>{unlocked.map(key => localLabel(achievementTitles[key],locale)).join(locale === 'en' ? ', ' : '、')}</strong></div>
      <a class="text-button" href={localPath('/me?view=achievements')} onclick={event => { unlocked = []; followMenu(event) }}>{t('viewAchievements')}</a>
      <button class="text-button" type="button" onclick={() => unlocked = []}>{t('close')}</button>
    </aside>
  {/if}
  <SiteFooter/>
</div>

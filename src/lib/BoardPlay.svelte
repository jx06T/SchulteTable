<script lang="ts">
  import { localizedPresetName } from './localized-game'
  import { useI18n } from './i18n-context'
  const { t, locale } = useI18n()
  import { onMount, untrack } from 'svelte'
  import { boardCells, boardSize, cellPose, posedCenter, poseTransform, shuffledValues } from './board-layout'
  import { clock, type RoundPreview, type CompletedRound } from './round'
  import { saveActiveRound, type ActiveRound } from './active-round'
  import { gameUrl } from './share-settings'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import { ratingsFor } from './ratings'
  import { range, symbol, type Preset } from './presets'
  import type { drawBoard } from './board-renderer'
  import { openingDuration } from './ranking'

  let {game,run,onfinish,onrestart}: {game:Preset;run:ActiveRound;onfinish:(r:RoundPreview)=>void;onrestart:()=>void} = $props()
  const checkpoint = untrack(() => run)
  const name = $derived(localizedPresetName(game,locale(),checkpoint.layoutVersion ?? 1))
  const {seed,picks} = checkpoint
  const {values,cells} = untrack(() => ({
    values: shuffledValues(game.count,seed), cells: boardCells(game,seed,checkpoint.layoutVersion ?? 1)
  }))
  const blank = values.map(() => 0)
  const found = new Set(picks.filter(pick => pick.value === pick.expected).map(pick => pick.value))
  const segments = 10
  const swapInterval = 50
  const countdownDuration = openingDuration
  const countInterval = countdownDuration / 3
  let canvas: HTMLCanvasElement
  let renderer: ReturnType<typeof drawBoard> | undefined
  let captureResult: (() => string) | undefined
  let phase = $state<'opening' | 'memory' | 'play' | 'ended'>('opening')
  let ready = $state(false)
  let loadError = $state(false)
  let leaving = $state(false)
  let elapsed = $state(0)
  let countdown = $state(3)
  let previewLeft = $state(0)
  let completed = $state(found.size)
  let errors = $state(picks.length-found.size)
  let shareMessage = $state('')
  let manualUrl = $state('')
  let stage = $derived(Math.floor(completed * segments / game.count))
  let expected = $derived(game.reverse ? game.count - completed : completed + 1)
  let began = 0
  let dirty = true
  let good = 0, bad = 0, goodUntil = 0, badUntil = 0
  let pointer: { id: number; index: number; x: number; y: number } | undefined

  function swap(board: number[], [a,b,c,d]: number[]) {
    const first = board[a], third = board[c]
    board[a] = board[b]
    board[b] = first
    board[c] = board[d]
    board[d] = third
  }

  onMount(() => {
    let closed = false
    let frame = 0
    async function mount() {
      try {
        const { drawBoard, recordImage } = await import('./board-renderer')
        if (closed) return
        renderer = drawBoard(canvas,cells,game)
        captureResult = () => recordImage(game,seed,values,elapsed,checkpoint.layoutVersion ?? 1)
        const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches
        const swaps = animate ? Array.from({ length: countdownDuration / swapInterval }, () => {
          const pool = cells.map((_,i) => i)
          return Array.from({ length:4 }, () => pool.splice(Math.floor(Math.random()*pool.length),1)[0])
        }) : []
        const opening = animate ? [...values] : blank
        for (let i = swaps.length-1; i >= 0; i--) swap(opening,swaps[i])
        let applied = 0
        if (checkpoint.openedAt === null) {
          checkpoint.openedAt = performance.timeOrigin + performance.now()
          saveActiveRound(checkpoint)
        }
        const openingStart = checkpoint.openedAt - performance.timeOrigin
        const memoryStart = openingStart + countdownDuration
        began = memoryStart + (game.memory ? game.seconds*1000 : 0)
        ready = true
        function update(now: number) {
          if (phase === 'ended') return
          if (phase === 'opening') {
            const time = Math.max(0,now-openingStart)
            countdown = Math.max(0,Math.ceil((countdownDuration-time)/countInterval))
            if (!countdown) {
              phase = game.memory ? 'memory' : 'play'
              dirty = true
            } else if (animate) {
              const target = Math.floor(time/swapInterval)
              while (applied < target) { swap(opening,swaps[applied++]); dirty = true }
            }
          }
          if (phase === 'memory') {
            previewLeft = Math.max(0,Math.ceil((began-now)/1000))
            if (!previewLeft) { phase = 'play'; dirty = true }
          }
          if (phase === 'play') {
            elapsed = Math.max(0,now-began)
            if (game.countdown && elapsed >= game.limit*1000) { finish('expired'); return }
          }
          if (good && now >= goodUntil) { good = 0; dirty = true }
          if (bad && now >= badUntil) { bad = 0; dirty = true }
          if (dirty || (phase === 'play' && game.motion)) {
            renderer?.update(phase === 'opening' ? opening : values,elapsed,{
              found, good, bad, hidden:phase === 'play' && game.memory
            })
            dirty = false
          }
          frame = requestAnimationFrame(update)
        }
        frame = requestAnimationFrame(update)
      } catch { if (!closed) loadError = true }
    }
    void mount()
    return () => { closed = true; cancelAnimationFrame(frame); renderer?.dispose() }
  })

  function select(index: number) {
    if (phase !== 'play') return
    const now = performance.now()
    elapsed = now - began
    if (game.countdown && elapsed >= game.limit*1000) { finish('expired'); return }
    const value = values[index]
    picks.push({ value, expected, ms:elapsed, index })
    dirty = true
    if (value !== expected) {
      errors++
      if (game.flashErrors) { bad = value; badUntil = now+280 }
      if (good === value) good = 0
      saveActiveRound(checkpoint)
      return
    }
    found.add(value)
    good = value
    goodUntil = now+230
    bad = 0
    completed++
    if (completed === game.count) finish('completed')
    else saveActiveRound(checkpoint)
  }

  function finish(status: 'completed' | 'abandoned' | 'expired') {
    if (phase === 'ended') return
    if (status === 'abandoned' && phase === 'play') elapsed = performance.now()-began
    if (status === 'expired') elapsed = game.limit*1000
    phase = 'ended'
    const settings = { ...game, ratings: ratingsFor(game) }
    const record: CompletedRound | undefined = status === 'completed' ? {
      version:1,id:checkpoint.id,game:settings,seed,layoutVersion:checkpoint.layoutVersion,values,picks,elapsed,completedAt:Date.now()
    } : undefined
    let image = ''
    try { image = captureResult?.() ?? '' } catch { /* The round can still be saved. */ }
    onfinish({game:settings,elapsed,image,expired:status==='expired',abandoned:status==='abandoned',found:completed,errors,record,
      board:{seed,values,layoutVersion:checkpoint.layoutVersion}})
  }

  function press(event: PointerEvent) {
    if (phase !== 'play' || event.button !== 0 || !event.isPrimary) return
    const bounds = canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const index = renderer?.hit((event.clientX-bounds.left)*boardSize/bounds.width,(event.clientY-bounds.top)*boardSize/bounds.height) ?? -1
    if (index < 0) return
    pointer = { id:event.pointerId,index,x:event.clientX,y:event.clientY }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }
  function release(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return
    const { index,x,y } = pointer
    pointer = undefined
    if (Math.hypot(x-event.clientX,y-event.clientY) <= 12) select(index)
  }
  function key(event: KeyboardEvent,index: number) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (!event.repeat) select(index)
  }

  async function shareGame() {
    const url = gameUrl(game,location.origin,locale())
    try {
      await navigator.clipboard.writeText(url)
      manualUrl = ''
      shareMessage = t('gameLinkCopied')
    } catch {
      manualUrl = url
      shareMessage = t('selectToCopy')
    }
  }
</script>

<section class="interior">
  <div class="section-heading"><h1>{name}</h1><span>{game.layout === '經典方格' ? Math.sqrt(game.count) + ' × ' + Math.sqrt(game.count) : game.count + t('cells2')}</span></div>
  <div class="section-heading play-status">
    <span>{range(game).join(' → ')}{#if game.showTarget && phase === 'play'} {t('findNext')} {symbol(expected,game.letters)}{/if}</span>
    <strong aria-label={game.countdown ? t('timeRemaining') : t('elapsed')}>{clock(game.countdown ? Math.max(0,game.limit*1000-elapsed) : elapsed)}</strong>
  </div>
  <div class="play-board" class:shuffling={ready && phase === 'opening'} role="group" aria-label={name + t('board')}
    onpointerdown={press} onpointerup={release} onpointercancel={() => pointer = undefined} onlostpointercapture={() => pointer = undefined}>
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    {#if phase === 'play'}
      <svg class="board-inputs" viewBox="0 0 256 256" role="group" aria-label="{t('selectCell')}">
        {#each cells as cell,index}
          {@const pose = cellPose(game,cell,index,elapsed)}
          {@const [x,y] = posedCenter(cell.center,pose)}
          <path d={cell.path} role="button" tabindex="0" aria-label={game.memory ? t('cellLabel')+(index+1) : symbol(values[index],game.letters)}
            transform={poseTransform(pose)}
            onkeydown={event=>key(event,index)} onclick={event=>{if (event.detail === 0) select(index)}}/>
          {#if !game.memory}<text aria-hidden="true" {x} {y} text-anchor="middle" dominant-baseline="central" font-size={cell.fontSize*Math.min(pose.scaleX,pose.scaleY)}>{symbol(values[index],game.letters)}</text>{/if}
        {/each}
      </svg>
    {/if}
    {#if ready && phase === 'opening'}<div class="board-countdown" role="status" aria-label={t('countdownLabel') + countdown}><span>{countdown}</span></div>{/if}
  </div>
  {#if phase === 'memory'}<p class="summary" role="status">{t('memoryPreviewDot')} {previewLeft} {t('seconds')}</p>{/if}
  {#if loadError}<p role="alert">{t('boardLoadFailed')}</p>{/if}
  <div class="round-progress" role="progressbar" aria-label="{t('roundProgress')}" aria-valuemin="0" aria-valuemax={segments} aria-valuenow={stage}>
    {#each Array(segments) as _,index}<span class:filled={index < stage}></span>{/each}
  </div>
  <div class="actions"><button class="secondary" onclick={() => leaving = true}>{t('quitRound')}</button><button class="primary" onclick={onrestart}>{t('restart')}</button></div>
  <button class="text-button" onclick={shareGame}>{t('copyChallenge')}</button>
  {#if shareMessage}<p class="note" role="status">{shareMessage}</p>{/if}
  {#if manualUrl}<input type="text" readonly value={manualUrl} aria-label="{t('gameLink')}" onfocus={event => event.currentTarget.select()}/>{/if}
  {#if leaving}
    <ConfirmDialog title={t('quitQuestion')} confirmText={t('quitAndSee')} onconfirm={() => finish('abandoned')} oncancel={() => leaving = false}>{t('quitHelp')}</ConfirmDialog>
  {/if}
</section>

<script lang="ts">
  import BoardDiagram from './BoardDiagram.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import Icon from './Icon.svelte'
  import { builtins, customPresetName, range, rulesKey, type Preset } from './presets'

  let { saved, current, lastConfig, randomized, onchoose, onrandom, onedit, onconfirm, onadd, onremove }: {
    saved: Preset[]
    current: Preset
    lastConfig: Preset | null
    randomized: boolean
    onchoose: (preset: Preset) => void
    onrandom: () => void
    onedit: () => void
    onconfirm: (preset: Preset) => void
    onadd: (preset: Preset) => void
    onremove: (preset: Preset) => void
  } = $props()

  let presetName = $state('')
  let presetNameDialog = $state<HTMLDialogElement>()
  let pendingRemoval = $state<Preset | null>(null)
  const icons: Record<Preset['layout'], string> = { 經典方格: '▦', 同心圓環: '◎', 蜂巢: '⬡', 不規則多邊形: '⬠', 隨機散佈: '◌' }

  function openPresetName(previous: Preset) {
    presetName = previous.name === customPresetName ? '' : previous.name
    presetNameDialog?.showModal()
  }
  function savePreviousPreset(event: SubmitEvent, previous: Preset) {
    event.preventDefault()
    const name = presetName.trim()
    if (!name) return
    presetNameDialog?.close()
    onadd({ ...previous, name })
  }
  function confirmRemoval() {
    if (pendingRemoval) onremove(pendingRemoval)
    pendingRemoval = null
  }
</script>

{#snippet presetRow(preset: Preset, official: boolean)}
  <div class="preset-row">
    <button class="preset" aria-pressed={current.id === preset.id} onclick={() => onchoose(preset)}>
      <span class="preset-badge">{official ? '官方' : '自訂'}</span>
      <span class="glyph" aria-hidden="true">{#if preset.layout === '隨機散佈'}<Icon name="scatter"/>{:else}{icons[preset.layout]}{/if}</span>
      <strong>{preset.name}</strong><span class="quantity">{preset.count} 格</span>
    </button>
    {#if !official}
      <button class="text-button preset-meta" aria-label={'移除預設「' + preset.name + '」'} onclick={() => pendingRemoval = preset}>移除</button>
    {/if}
  </div>
{/snippet}

<section class="poster" aria-label="舒爾特方格">
  <div class="title-cut"><h1>舒爾特<span>方格</span></h1></div>
  <div class="poster-art" aria-hidden="true"><div class="plate"></div><div class="loops"><i></i><i></i><i></i></div></div>
</section>
<div class="selection">
  <section class="preset-panel">
    <div class="section-heading"><h2>選擇棋盤</h2><button class="text-button" onclick={onedit}>＋ 自訂設定</button></div>
    {#each builtins as preset (preset.id)}
      {@render presetRow(preset, true)}
    {/each}
    <div class="preset-row">
      <button class="preset" aria-pressed={randomized} onclick={onrandom}>
        <span class="preset-badge">官方</span>
        <span class="glyph"><Icon name="shuffle"/></span>
        <strong>隨機模式</strong><span class="quantity" aria-hidden="true">{randomized ? '重抽' : '抽選'}</span>
      </button>
    </div>
    {#each saved as preset (preset.id)}
      {@render presetRow(preset, false)}
    {/each}
    {#if lastConfig}
      {@const previous = lastConfig}
      {@const previousKey = rulesKey(previous)}
      {@const alreadySaved = [...builtins, ...saved].some(preset => rulesKey(preset) === previousKey)}
      <div class="preset-row recent-row">
        <button class="preset" aria-pressed={current.id === previous.id} onclick={() => onchoose(previous)}>
          <strong>上一輪配置 <small>{previous.name}</small></strong><span class="quantity">{previous.count} 格</span>
        </button>
        {#if !alreadySaved}
          <button class="text-button preset-meta" aria-label="加入預設" aria-haspopup="dialog" onclick={() => openPresetName(previous)}>加入</button>
        {/if}
      </div>
      <dialog class="confirm-dialog preset-name-dialog" bind:this={presetNameDialog} aria-labelledby="preset-name-title">
        <h2 id="preset-name-title">加入預設</h2>
        <form onsubmit={event => savePreviousPreset(event, previous)}>
          <label class="form-label">預設名稱<input type="text" maxlength="32" required bind:value={presetName} placeholder="為這組設定命名"></label>
          <div class="actions">
            <button class="secondary" type="button" onclick={() => presetNameDialog?.close()}>取消</button>
            <button class="primary" type="submit" disabled={!presetName.trim()}>儲存預設</button>
          </div>
        </form>
      </dialog>
    {/if}
  </section>
  <section class="preview-panel">
    <div class="preview-heading"><h2>棋盤預覽</h2><span>{randomized ? '隨機模式' : current.name}</span></div>
    {#if randomized}
      <div class="sample-image random-preview" role="img" aria-label="隨機棋盤尚未揭曉"><span aria-hidden="true">?</span></div>
    {:else}
      <div class="sample-image home-sample"><BoardDiagram preset={current}/></div>
      <p class="summary" aria-live="polite">{current.count} 格　·　{range(current).join(' → ')}　·　{current.motion ? '動態' : '靜止'}{current.countdown ? '　·　限時 ' + current.limit + ' 秒' : ''}{current.memory ? '　·　記憶 ' + current.seconds + ' 秒' : ''}</p>
    {/if}
    <button class="primary start" onclick={() => onconfirm(current)}>確認棋盤 <Icon name="arrow"/></button>
  </section>
</div>
{#if pendingRemoval}
  <ConfirmDialog title="移除自訂預設？" confirmText="移除預設" onconfirm={confirmRemoval} oncancel={() => pendingRemoval = null}>將從這台裝置移除「{pendingRemoval.name}」。</ConfirmDialog>
{/if}

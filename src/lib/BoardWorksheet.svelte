<script lang="ts">
  import BoardDiagram from './BoardDiagram.svelte'
  import { range, type Preset } from './presets'
  import { ratingRows, ratingsFor } from './ratings'
  let { preset, qr, element = $bindable() }: { preset: Preset; qr: string; element?: HTMLElement } = $props()
  let rows = $derived(ratingRows(ratingsFor(preset)))
</script>

<div class="worksheet-stage" aria-hidden="true">
  <article class="worksheet" bind:this={element}>
    <header>
      <div class="brand"><i></i>Schulte Table</div>
      <span>棋盤練習單</span>
    </header>
    <div class="worksheet-title"><h1>舒爾特方格</h1><p>{preset.name} · {preset.count} 格</p></div>
    <div class="worksheet-board"><BoardDiagram {preset}/></div>
    <div class="worksheet-footer">
      <section>
        <h2>紙上挑戰</h2>
        <dl>
          <div><dt>版型</dt><dd>{preset.layout}</dd></div>
          <div><dt>順序</dt><dd>{range(preset).join(' → ')}</dd></div>
          <div><dt>計時</dt><dd>{preset.countdown ? '限時 ' + preset.limit + ' 秒' : '正向計時'}</dd></div>
        </dl>
        <div class="worksheet-challenge">
          {#if qr}<img src={qr} alt="線上挑戰 QR Code" width="132" height="132"/>{/if}
          <div><strong>線上挑戰</strong><p>掃碼開啟<br/>相同玩法設定</p></div>
        </div>
      </section>
      <section>
        <h2>評分等級 <small>用時 t（秒）</small></h2>
        <dl>{#each rows as row}<div><dt>{row.title}</dt><dd>{row.time}</dd></div>{/each}</dl>
      </section>
    </div>
  </article>
</div>

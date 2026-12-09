<script lang="ts">
  let { name, size = 24 }: { name: 'arrow' | 'scatter' | 'shuffle' | 'history'; size?: number } = $props()
</script>

<svg class="inline-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
  {#if name === 'arrow'}
    <path d="M5 19 19 5M9 5h10v10" stroke="currentColor" stroke-width="1.8"/>
  {:else if name === 'shuffle'}
    <path d="M3 6h3l10 12h5m-4-4 4 4-4 4M3 18h3l3-3m5-6 2-3h5m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  {:else if name === 'history'}
    <path d="M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h6m3-4v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  {:else}
    <g stroke="currentColor" stroke-width="1.65">
      <circle cx="7" cy="5.5" r="2.5"/><circle cx="17.5" cy="9" r="3.2"/>
      <circle cx="5.5" cy="15.7" r="2.8"/><circle cx="13.8" cy="19" r="2.3"/>
      <circle cx="19.8" cy="16.9" r="1.4"/>
    </g>
  {/if}
</svg>

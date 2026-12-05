<script lang="ts">
  let { name }: { name: 'arrow' | 'scatter' } = $props()
</script>

<svg class="inline-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
  {#if name === 'arrow'}
    <path d="M5 19 19 5M9 5h10v10" stroke="currentColor" stroke-width="1.8"/>
  {:else}
    <g stroke="currentColor" stroke-width="1.65">
      <circle cx="7" cy="5.5" r="2.5"/><circle cx="17.5" cy="9" r="3.2"/>
      <circle cx="5.5" cy="15.7" r="2.8"/><circle cx="13.8" cy="19" r="2.3"/>
      <circle cx="19.8" cy="16.9" r="1.4"/>
    </g>
  {/if}
</svg>

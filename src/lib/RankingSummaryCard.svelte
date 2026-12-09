<script lang="ts">
  import { useI18n } from './i18n-context'
  const { t } = useI18n()
  import type { Snippet } from 'svelte'

  let { children, percentile }: { children: Snippet; percentile: number | null } = $props()
</script>

<div class="flex flex-wrap items-baseline justify-between gap-3 bg-active p-3">
  {@render children()}
  {#if percentile != null}
    <div class="ms-auto flex items-baseline gap-2 whitespace-nowrap">
      <span class="text-sm">{t('aheadOfGroup')}</span>
      <strong class="font-[family-name:Consolas,monospace] text-[clamp(24px,5vw,40px)] leading-none font-extrabold">{percentile}%</strong>
    </div>
  {/if}
</div>

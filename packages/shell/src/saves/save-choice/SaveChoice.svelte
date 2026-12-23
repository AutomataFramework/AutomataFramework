<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../../host/host.ts'
  const host = getContext<Host>('host')
  const { settings, t, stageWidth } = host
  let width = $state(0)
  const icons = $derived($stageWidth < 900 && width > Math.floor($stageWidth / 2 - 24))
</script>

<div class="save-choice" class:icons role="group" aria-label={$t('saveWhat')}>
  <span class="measure" aria-hidden="true" bind:offsetWidth={width}>{$t('saveWholeScreen')} {$t('saveGameOnly')}</span>
  {#each [false, true] as game (game)}
    {@const label = $t(game ? 'saveGameOnly' : 'saveWholeScreen')}
    <button
      aria-label={label}
      aria-pressed={$settings.saveGameOnly === game}
      onclick={() => host.set('saveGameOnly', game)}
    >
      {#if !icons}{label}
      {:else if game}<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
          ><path d="M6 6h12q3 0 4 12l-5-3H7l-5 3Q3 6 6 6ZM6 11h4M8 9v4M15 12h.1M18 10h.1" /></svg
        >
      {:else}<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"
          ><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M3 9h18" /></svg
        >{/if}
    </button>
  {/each}
</div>

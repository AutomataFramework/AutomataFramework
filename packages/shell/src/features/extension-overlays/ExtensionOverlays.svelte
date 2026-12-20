<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import GameScreens from '../select-menu/GameScreens.svelte'
  const { ui, game } = getContext<Host>('host')
  const { open } = game
</script>

{#if $open}
  <GameScreens screen={$open} />
{:else}
  {#each ui.overlays as overlay (overlay)}
    <overlay.component id={overlay.id} show={overlay.show} />
  {/each}
{/if}

<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../../host/host.ts'
  import GameScreens from '../../selection/select-menu/GameScreens.svelte'
  let { playing, replay }: { playing: boolean; replay: boolean } = $props()
  const { ui, game } = getContext<Host>('host')
  const { open } = game
</script>

{#if $open}
  <GameScreens screen={$open} />
{/if}
{#each ui.overlays as overlay (overlay)}
  {#if overlay.persistent || (!$open && (playing || replay))}<overlay.component
      visible={playing && !$open}
      id={overlay.id}
      show={overlay.show}
    />{/if}
{/each}

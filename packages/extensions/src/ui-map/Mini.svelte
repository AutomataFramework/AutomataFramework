<script lang="ts">
  import { getHost, type HudPieceProps } from '@automataframework/shell/kit'
  import type { MapFile } from '../maps/schema.ts'
  import Drawing from './Drawing.svelte'
  let { item }: HudPieceProps = $props()
  const { game, t, online } = getHost()
  const room = online?.room
  const file = $derived(item.map ? (game.file('map', String(item.map)) as MapFile) : undefined)
  const player = $derived(typeof item.player === 'number' ? item.player : $room?.place)
  function open() {
    const select = game.select()
    if (!select || !file) return
    const { tabs } = game.file('select', select.id) as { tabs: { type: string; map?: string }[] }
    const index = tabs.findIndex((tab) => tab.type === 'map' && tab.map === file.id)
    if (index >= 0 && game.show({ type: 'select', id: select.id, player: player ?? 0 })) game.pickTab(index)
  }
</script>

{#if file}<button aria-label={$t('map')} onclick={open}><Drawing {file} {player} /></button>{/if}

<style>
  button {
    position: relative;
    pointer-events: auto;
    width: clamp(76px, 13cqw, 140px);
    aspect-ratio: 1.45;
    min-height: 44px;
    border: 2px solid var(--page);
    border-radius: 8px;
    overflow: hidden;
  }
  button:focus-visible {
    outline: 3px solid var(--words);
    box-shadow: 0 0 0 6px var(--page);
  }
</style>

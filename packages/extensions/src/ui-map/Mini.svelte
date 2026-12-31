<script lang="ts">
  import { getHost, type HudPieceProps } from '@automataframework/shell/kit'
  import Drawing from './drawing/Drawing.svelte'
  import { currentMap } from './drawing/plan.ts'
  let { item }: HudPieceProps = $props()
  const host = getHost()
  const { game, t, online, drawnTick } = host
  const room = online?.room
  const plan = $derived.by(() => {
    void $drawnTick
    return currentMap(
      host,
      typeof item.map === 'string' ? item.map : undefined,
      typeof item.level === 'string' ? item.level : undefined,
    )
  })
  const file = $derived(plan.file)
  const player = $derived(typeof item.player === 'number' ? item.player : $room?.place)
  function open() {
    const select = game.select()
    if (!select || !file) return
    const { tabs } = game.file('select', select.id) as { tabs: { type: string; map?: string }[] }
    const index = tabs.findIndex((tab) => tab.type === 'map' && tab.map === file.id)
    if (index >= 0 && game.show({ type: 'select', id: select.id, player: player ?? 0 })) game.pickTab(index)
  }
</script>

<button aria-label={$t('map')} disabled={!file} onclick={open}><Drawing {plan} {player} /></button>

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

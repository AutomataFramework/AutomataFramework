<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import PlayerChip from '../player-chip/PlayerChip.svelte'
  import { insetFocus } from '../theme/classes.ts'
  let { player }: { player: number } = $props()
  const host = getContext<Host>('host')
  const { settings, t } = host
  function change() {
    const order = $settings.playerOrder.slice()
    const colour = order[player] ?? 0
    const other = order.indexOf((colour + 1) % order.length)
    order[player] = (colour + 1) % order.length
    order[other] = colour
    host.set('playerOrder', order)
  }
</script>

<button
  class="item colour {insetFocus} flex flex-none items-center justify-between min-h-[44px] px-7 bg-button text-button-words rounded-[.65em] font-bold"
  onclick={change}
>
  {$t('changeColour')}
  <PlayerChip {player} shape={host.look.playerMarks[player] ?? 'circle'} label="" />
</button>

<style>
  .colour :global(svg) {
    display: block;
    stroke: currentColor;
    stroke-width: 1.25;
  }
</style>

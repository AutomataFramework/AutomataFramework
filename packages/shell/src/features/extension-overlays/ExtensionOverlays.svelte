<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { SelectFile } from '../game-formats/formats.ts'
  import TabStrip from '../select-menu/TabStrip.svelte'
  const { ui, game, t } = getContext<Host>('host')
  const { open, selected } = game
  const file = $derived($open?.type === 'select' ? (game.file('select', $open.id) as SelectFile) : undefined)
  const tab = $derived(file?.tabs[$selected])
</script>

{#each ui.overlays as overlay (overlay)}
  <overlay.component id={overlay.id} show={overlay.show} />
{/each}
{#if $open && file && tab}
  {@const Tab = ui.tabs.get(tab.type)}
  {#if Tab}
    <div class="absolute inset-0 z-2 pointer-events-auto bg-page overflow-auto">
      <TabStrip
        labels={file.tabs.map((item) => $t(item.label ?? item.type))}
        selected={$selected}
        pick={game.pickTab}
      />
      <Tab screen={$open} {tab} />
    </div>
  {/if}
{:else if $open}
  {@const screen = $open}
  {@const Screen = ui.screens.get(screen.type)}
  {#if Screen}<Screen {screen} />{/if}
{/if}

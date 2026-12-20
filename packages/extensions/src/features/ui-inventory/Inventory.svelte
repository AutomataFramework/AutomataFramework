<script lang="ts">
  import { getHost, TabStrip, type TabProps } from '@automataframework/shell/kit'
  import { heldItems, type ItemsFile } from '../items/items.ts'
  import ItemTile from '../ui-item-tile/ItemTile.svelte'
  let { tab, screen }: TabProps = $props()
  const { game, t, drawnTick } = getHost()
  const { depth } = game
  const file = $derived(game.file('items', String(tab['items'])) as ItemsFile)
  let filter = $state(0),
    selected = $state<string>(),
    revision = $state(0)
  const labels = $derived([$t('allKinds'), ...file.kinds.map((kind) => $t(kind.label))])
  const held = $derived.by(() => {
    void $drawnTick
    void revision
    return heldItems(file, game.memory(screen.player), file.kinds[filter - 1]?.id)
  })
  const detail = $derived(held.find((row) => row.item.id === selected))
  function fit(node: HTMLElement) {
    const bar = node.closest('[role=dialog]')?.querySelector('[data-tab-bar]')
    const list = node.parentElement
    if (!bar || !list) return
    const size = new ResizeObserver(() => {
      const short = bar.closest('[role=dialog]')!.clientHeight <= 260
      if (short && node.parentElement !== bar) bar.lastElementChild?.before(node)
      if (!short && node.parentElement !== list) list.prepend(node)
    })
    size.observe(bar.closest('[role=dialog]')!)
    return {
      destroy() {
        size.disconnect()
        node.remove()
      },
    }
  }
  function act(name: string, id: string) {
    game.command(name, { id }, screen.player)
    revision++
    if (!detail) game.back()
  }
</script>

<div inert={$depth > 1} class="filters" use:fit>
  <TabStrip {labels} selected={filter} pick={(index) => (filter = index)} />
  <select aria-label={$t('inventory')} bind:value={filter}
    >{#each labels as label, index (index)}<option value={index}>{label}</option>{/each}</select
  >
</div>
{#each held as row (row.item.id)}
  <div inert={$depth > 1}>
    <ItemTile
      {...row}
      pick={() => {
        selected = row.item.id
        game.card()
      }}
    />
  </div>
{/each}
{#if $depth > 1 && detail}
  {@const { item, count } = detail}
  <div role="dialog" aria-label={$t(item.name)} tabindex="-1">
    <section>
      <div>
        <strong>{$t('itemCount', { name: $t(item.name), count })}</strong>
        {#if item.says}<p>{$t(item.says)}</p>{/if}
      </div>
      {#if item.slot || item.use}<button onclick={() => act('items.use', item.id)}>{$t('itemUse')}</button>{/if}
      <button onclick={() => act('items.drop', item.id)}>{$t('itemDrop')}</button>
    </section>
  </div>
{/if}

<style>
  select {
    font: inherit;
    max-width: 10em;
    display: none;
    min-height: 44px;
    background: var(--page);
    color: inherit;
  }
  @container (height <= 260px) {
    .filters :global(.tabs) {
      display: none;
    }
    select {
      display: block;
    }
  }
  [role='dialog'] {
    position: absolute;
    inset: 0;
    background: var(--page);
    display: grid;
    place-items: center;
    padding: 10px;
  }
  section {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    max-width: 36em;
  }
  section div {
    flex: 1 1 12em;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  button:first-of-type {
    background: var(--primary);
    color: var(--primary-words);
  }
  button {
    min-height: 44px;
    min-width: 44px;
    padding: 0 12px;
    border-radius: 10px;
    background: var(--words);
    color: var(--page);
  }
</style>

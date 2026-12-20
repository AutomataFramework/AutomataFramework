<script lang="ts">
  import { getHost, ScrollBar, type TabProps } from '@automataframework/shell/kit'
  import { heldItems, type ItemsFile } from '../items/items.ts'
  import ItemTile from '../ui-item-tile/ItemTile.svelte'
  let { tab, screen, short, bar }: TabProps = $props()
  const { game, t, drawnTick, assetUrl } = getHost()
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
  $effect(() => {
    if ($depth > 1 && !detail) {
      selected = undefined
      game.back()
    }
  })
  function act(name: string, id: string) {
    game.command(name, { id }, screen.player)
    revision++
  }
  function dock(node: HTMLElement) {
    bar?.lastElementChild?.before(node)
    return { destroy: () => node.remove() }
  }
</script>

<div data-pack class:short>
  {#if short && bar}
    <button use:dock disabled={$depth > 1} onclick={() => (filter = (filter + 1) % labels.length)}
      >{labels[filter]} ▾</button
    >
  {:else}
    <nav inert={$depth > 1}>
      {#each labels as label, index (index)}
        <button aria-label={label} aria-pressed={filter === index} onclick={() => (filter = index)}
          >{filter === index ? '✓ ' : ''}{label}</button
        >
      {/each}
    </nav>
  {/if}
  <main inert={$depth > 1}>
    <section use:ScrollBar={() => {}}>
      {#each held as row (row.item.id)}
        <ItemTile
          {...row}
          chosen={$depth > 1 && row.item.id === selected}
          pick={() => {
            selected = row.item.id
            game.card()
          }}
        />
      {:else}
        {#each [1, 2, 3] as id (id)}<i></i>{/each}
        <strong>{$t('empty')}</strong>
      {/each}
    </section>
  </main>
  {#if $depth > 1 && detail}
    {@const { item, count } = detail}
    <div role="dialog" aria-label={$t(item.name)} tabindex="-1">
      <div>
        <header><img src={assetUrl(item.icon)} width="24" height="24" alt="" />{$t(item.name)}<b>×{count}</b></header>
        {#if item.says}<p>{$t(item.says)}</p>{/if}
      </div>
      <footer>
        {#if item.slot || item.use}<button class="use" onclick={() => act('items.use', item.id)}>{$t('itemUse')}</button
          >{/if}
        <button onclick={() => act('items.drop', item.id)}>{$t('itemDrop')}</button>
      </footer>
    </div>
  {/if}
</div>

<style>
  [data-pack] {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 10px 6px;
    gap: 6px;
  }
  nav,
  footer,
  header,
  [role='dialog'] {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  nav {
    margin: 0 10px;
    flex-wrap: wrap;
  }
  button {
    min-width: 44px;
    min-height: 44px;
    border-radius: 8px;
    padding: 0 8px;
    background: var(--button);
    color: var(--button-words);
    font-weight: bold;
  }
  button[aria-pressed='true'] {
    background: var(--page);
    color: var(--words);
    box-shadow: inset 0 0 0 2px;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  main {
    position: relative;
    min-height: 0;
    flex: 0 1 auto;
  }
  section {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(5.7em, (100% - 24px) / 3), 1fr));
    gap: 12px;
    overflow: auto;
    max-height: 100%;
    padding: 10px 18px 10px 10px;
    scroll-padding: 10px;
  }
  [role='dialog'] {
    margin: 0 10px;
    flex-direction: column;
    align-items: stretch;
    justify-content: space-between;
    border: 2px solid var(--line);
    border-radius: 12px;
    padding: 10px;
    line-height: 1.2;
  }
  header {
    font-weight: bold;
  }
  b {
    margin-left: auto;
  }
  p {
    margin: 6px 0;
    color: var(--muted);
  }
  footer button {
    flex: 1;
  }
  .use {
    background: var(--primary);
    color: var(--primary-words);
  }
  i {
    border: 2px dashed var(--line);
    height: 64px;
    border-radius: 10px;
  }
  strong {
    grid-column: 1/-1;
    text-align: center;
  }
  .short {
    flex-direction: row;
    padding: 4px 6px 8px;
  }
  .short main {
    flex: 1;
    min-width: 0;
  }
  .short section {
    max-height: min(100%, 120px);
    grid-template-columns: repeat(auto-fill, minmax(max(6.7em, (100% - 12px) / 2), 1fr));
    gap: 12px;
  }
  .short [role='dialog'] {
    flex: 1.2;
    flex-direction: row;
    align-items: center;
    margin: 0 4px;
    padding: 6px;
  }
  .short footer {
    flex-direction: column;
    align-items: stretch;
  }
  .short header img {
    display: none;
  }
  .short [role='dialog'] > div {
    flex: 1;
    min-width: 0;
    max-height: 100%;
    overflow: auto;
  }
</style>

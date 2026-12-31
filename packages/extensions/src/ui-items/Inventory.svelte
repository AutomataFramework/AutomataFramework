<script lang="ts">
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { tick } from 'svelte'
  import { heldItems, type ItemsFile } from '../items/items.ts'

  let { tab, screen }: TabProps = $props()
  const { game, t, drawnTick, assetUrl } = getHost()
  const file = $derived(game.file('items', String(tab['items'])) as ItemsFile)
  const menu = $derived(game.file('select', screen.id) as { tabs: { type: string; label?: string }[] })
  const tabNames = $derived(menu.tabs.map((entry) => $t(entry.label ?? entry.type)))
  const capacity = $derived(Math.max(12, file.items.length))
  let filter = $state<string>()
  let selected = $state<string>()
  let revision = $state(0)
  let actions = $state<HTMLDivElement>()
  const bag = $derived.by(() => {
    void $drawnTick
    void revision
    return heldItems(file, game.memory(screen.player))
  })
  const held = $derived(filter ? bag.filter(({ item }) => item.kind === filter) : bag)
  const detail = $derived(held.find(({ item }) => item.id === selected) ?? held[0])

  function act(name: string, id: string) {
    game.command(name, { id }, screen.player)
    revision++
  }

  async function pick(id: string, event: MouseEvent) {
    selected = id
    if (event.detail === 0) {
      await tick()
      actions?.querySelector('button')?.focus()
    }
  }
</script>

<div data-part="menu-body">
  <div data-part="master">
    <header>
      <div data-part="chips" data-scroller role="group" aria-label={$t('allKinds')}>
        {#each [{ id: undefined, label: 'allKinds' }, ...file.kinds] as kind (kind.id)}
          {@const label = $t(kind.label)}
          <button
            type="button"
            data-part="chip"
            aria-label={tabNames.includes(label) ? label + ' · ' + $t('inventory') : undefined}
            aria-pressed={filter === kind.id}
            onclick={() => {
              filter = kind.id
              selected = undefined
            }}><span>{label}</span></button
          >
        {/each}
      </div>
      <output aria-label={$t('countOf', { count: bag.length, most: capacity })}>{bag.length}/{capacity}</output>
    </header>
    <div data-part="tiles" data-scroller role="listbox" aria-label={$t('inventory')}>
      {#each held as { item, count } (item.id)}
        <button
          type="button"
          data-part="tile"
          role="option"
          aria-label={$t('itemCount', { name: $t(item.name), count })}
          aria-selected={detail?.item.id === item.id}
          onclick={(event) => pick(item.id, event)}
        >
          <img src={assetUrl(item.icon)} alt="" />
          {#if count > 1}<b>×{count}</b>{/if}
        </button>
      {/each}
      {#each Array(capacity - held.length) as _, index (index)}
        <div data-part="tile" data-empty aria-hidden="true"></div>
      {/each}
    </div>
  </div>
  <div data-part="detail">
    {#if detail}
      {@const { item, count } = detail}
      {@const usable = item.slot || item.use}
      <article>
        <div data-part="detail-icon"><img src={assetUrl(item.icon)} alt="" /></div>
        <div>
          <strong>{$t('itemCount', { name: $t(item.name), count })}</strong>
          <div>{$t(file.kinds.find((kind) => kind.id === item.kind)!.label)}</div>
        </div>
        {#if item.says}<p>{$t(item.says)}</p>{/if}
      </article>
      <div data-part="actions" bind:this={actions}>
        {#if usable}
          <button type="button" data-part="button" data-tone="primary" onclick={() => act('items.use', item.id)}
            >{$t('itemUse')}</button
          >
        {/if}
        <button
          type="button"
          data-part="button"
          data-tone={usable ? 'quiet' : 'primary'}
          onclick={() => act('items.drop', item.id)}>{$t('itemDrop')}</button
        >
      </div>
    {:else}
      <strong>{$t('empty')}</strong>
    {/if}
  </div>
</div>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  header [data-part='chips'] {
    flex: 1;
    min-width: 0;
    margin-inline-end: 0;
  }
  output,
  article {
    font: 500 calc(14px * var(--ts))/1.35 var(--f-main);
    color: var(--ink-2);
  }
  img {
    width: 55%;
    aspect-ratio: 1;
    object-fit: contain;
  }
  b {
    position: absolute;
    inset-inline-end: 4px;
    bottom: 2px;
    font: 700 calc(12px * var(--ts))/1.2 var(--f-main);
  }
  article {
    min-height: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 8px 12px;
    overflow: auto;
    overflow-wrap: anywhere;
  }
  strong {
    color: var(--ink);
    font-size: calc(16px * var(--ts));
  }
  p {
    grid-column: 1 / -1;
    margin: 0;
  }
  @container (max-inline-size: 520px) and (min-block-size: 421px) {
    article {
      width: 100%;
      max-height: 30cqh;
    }
  }
  @container (max-block-size: 420px) {
    [data-part='actions'] [data-part='button'] {
      padding-inline: 8px;
    }
  }
</style>

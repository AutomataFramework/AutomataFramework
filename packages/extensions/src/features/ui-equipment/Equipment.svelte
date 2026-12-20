<script lang="ts">
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { qualityOf } from '@automataframework/core'
  import { heldItems, equipChange, equippedIn, type ItemsFile } from '../items/items.ts'
  import ItemTile from '../ui-item-tile/ItemTile.svelte'
  let { tab, screen }: TabProps = $props()
  const { game, t, drawnTick } = getHost()
  const file = $derived(game.file('items', String(tab['items'])) as ItemsFile)
  let selected = $state<string>(),
    revision = $state(0)
  const slots = $derived.by(() => {
    void $drawnTick
    void revision
    const memory = game.memory(screen.player)
    return (
      file.slots?.map((slot) => {
        const worn = equippedIn(file, memory, slot.id)
        const choices = heldItems(file, memory)
          .filter(({ item }) => item.slot === slot.id && item !== worn)
          .map((row) => {
            const changes = Object.entries(equipChange(file, memory, row.item.id)).map(([stat, delta]) => {
              const from = Number(qualityOf(memory, 'stat.' + stat))
              const name = file.stats?.find((one) => one.id === stat)?.label ?? stat
              return { name, from, to: from + delta, delta }
            })
            return { item: row.item, count: row.count, changes }
          })
        return { id: slot.id, label: slot.label, worn, choices }
      }) ?? []
    )
  })
  function command(name: string, params: Record<string, string>) {
    game.command(name, params, screen.player)
    revision++
  }
</script>

{#each slots as slot (slot.id)}
  <div>
    <button
      aria-expanded={selected === slot.id}
      onclick={() => (selected = selected === slot.id ? undefined : slot.id)}
    >
      {$t(slot.label)} · {slot.worn ? $t(slot.worn.name) : $t('emptySlot')}
    </button>
    {#if slot.worn}
      <strong>✓ {$t('worn')}</strong>
      <button onclick={() => command('equipment.unequip', { slot: slot.id })}>{$t('unequip')}</button>
    {/if}
  </div>
  {#if selected === slot.id}
    {#each slot.choices as { item, count, changes } (item.id)}
      <div>
        <section><ItemTile {item} {count} pick={() => command('equipment.equip', { id: item.id })} /></section>
        {#each changes as change (change.name)}
          <span class:loss={change.delta < 0}
            >{change.delta > 0 ? '+' : '−'} {$t('statChange', { ...change, name: $t(change.name) })}</span
          >
        {/each}
        <button onclick={() => command('equipment.equip', { id: item.id })}>{$t('equip')}</button>
      </div>
    {/each}
  {/if}
{/each}

<style>
  div {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  section,
  button:first-child {
    flex: 1;
  }
  button {
    min-height: 44px;
    min-width: 44px;
    background: var(--words);
    color: var(--page);
    padding: 0 10px;
    border-radius: 10px;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  button:last-child:not(:first-child) {
    background: var(--primary);
    color: var(--primary-words);
  }
  span {
    color: var(--good);
    font-weight: bold;
  }
  .loss {
    color: var(--bad);
  }
  @container (width < 500px) {
    section :global(img),
    strong {
      display: none;
    }
  }
</style>

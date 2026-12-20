<script lang="ts">
  import GearList from '../ui-gear-list/GearList.svelte'
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { qualityOf } from '@automataframework/core'
  import { heldItems, equipChange, equippedIn, type ItemsFile } from '../items/items.ts'
  let focused = $state<string>()
  let { tab, screen, short }: TabProps = $props()
  const { game, t, drawnTick, assetUrl } = getHost()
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
          .filter(({ item }) => item.slot === slot.id)
          .map((row) => {
            const changes = Object.entries(equipChange(file, memory, row.item.id)).map(([stat, delta]) => {
              const from = Number(qualityOf(memory, 'stat.' + stat))
              const name = file.stats?.find((one) => one.id === stat)?.label ?? stat
              return { name, from, to: from + delta, delta }
            })
            return { item: row.item, changes }
          })
        choices.sort((a, b) => Number(b.item === worn) - Number(a.item === worn))
        return { id: slot.id, label: slot.label, worn, choices }
      }) ?? []
    )
  })
  function command(name: string, params: Record<string, string>) {
    game.command(name, params, screen.player)
    revision++
  }
  const current = $derived(slots.find((slot) => slot.id === selected))
  type Changes = NonNullable<typeof current>['choices'][number]['changes']
  const preview = $derived(
    current?.choices.find((row) => row.item.id === focused) ??
      current?.choices.find((row) => row.item !== current.worn),
  )
  const stats = $derived.by(() => {
    void revision
    void $drawnTick
    return (
      file.stats?.map((stat) => ({
        label: stat.label,
        value: qualityOf(game.memory(screen.player), 'stat.' + stat.id),
      })) ?? []
    )
  })
</script>

{#snippet comparison(changes: Changes)}
  {#each changes as change (change.name)}
    <b
      >{$t('statChange', { ...change, name: $t(change.name) })}
      <em class:loss={change.delta < 0}>{change.delta > 0 ? '▲ +' : '▼ −'}{Math.abs(change.delta)}</em></b
    >
  {/each}
{/snippet}
<main data-pack class:short>
  <aside>
    <nav>
      {#each slots as slot (slot.id)}
        <button
          aria-label={short ? $t(slot.label) : undefined}
          aria-pressed={selected === slot.id}
          onclick={() => (selected = slot.id)}
        >
          {#if slot.worn}<img src={assetUrl(slot.worn.icon)} width="28" height="28" alt="" />{:else}<i></i>{/if}
          <span>{$t(slot.label)}</span><strong>{slot.worn ? $t(slot.worn.name) : $t('emptySlot')}</strong>
        </button>
      {/each}
    </nav>
    <header>
      {#if short && preview?.changes.length}{@render comparison(preview.changes)}{:else}
        {#each stats as stat (stat.label)}<b>{$t(stat.label)} {stat.value}</b>{/each}{/if}
    </header>
    {#if current && !short}<h2>{$t(current.label)}</h2>{/if}
  </aside>
  {#if current}
    <GearList choices={current.choices} worn={current.worn} {command} {comparison} short={!!short} bind:focused />
  {/if}
</main>

<style>
  main {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 10px 4px;
    line-height: 1.15;
  }
  aside {
    padding: 0 10px;
  }
  nav,
  header,
  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  nav {
    align-items: stretch;
  }
  header {
    flex-wrap: wrap;
    margin-top: 6px;
  }
  h2 {
    font-size: 1em;
    margin: 6px 0 0;
  }
  h2:after {
    content: '';
    background: var(--line);
    height: 2px;
    flex: 1;
  }
  button {
    min-width: 44px;
    min-height: 44px;
    background: var(--button);
    color: var(--button-words);
    padding: 0 8px;
    border-radius: 10px;
    font-weight: bold;
  }
  nav button {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 10px 4px;

    position: relative;
  }
  i {
    width: 26px;
    height: 26px;
    border: 2px dashed;
    border-radius: 7px;
  }
  [aria-pressed='true'] {
    background: var(--page);
    color: var(--words);
    box-shadow: inset 0 0 0 2px;
  }
  [aria-pressed='true']:after {
    content: '';
    position: absolute;
    bottom: 4px;
    width: 32px;
    height: 3px;
    background: currentColor;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  em {
    color: #006229;
    background: white;
    line-height: 1;
    display: inline-block;
    font-style: normal;
    white-space: nowrap;
    border-radius: 4px;
  }
  .loss {
    color: #a01924;
  }

  .short {
    flex-direction: row;
    padding: 0 4px;
  }
  .short aside {
    width: 46%;
    padding-top: 10px;
  }
  .short nav button {
    flex-direction: row;
    padding: 0 8px;
  }
  .short nav button[aria-pressed='false']:not(:only-child) span,
  .short nav strong {
    display: none;
  }
</style>

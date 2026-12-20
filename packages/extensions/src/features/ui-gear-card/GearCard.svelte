<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import type { Item } from '../items/items.ts'
  const { t, assetUrl } = getHost()
  let {
    item,
    worn,
    changes,
    command,
  }: {
    item: Item
    worn: boolean
    changes: { name: string; delta: number; from: number; to: number }[]
    command: (name: string, params: Record<string, string>) => void
  } = $props()
</script>

<article>
  <img src={assetUrl(item.icon)} width="28" height="28" alt="" />
  <strong
    >{$t(item.name)}{#if worn}<small>✓ {$t('worn')}</small>{/if}</strong
  >
  {#if worn}<button onclick={() => command('equipment.unequip', { slot: item.slot! })}>{$t('unequip')}</button>
  {:else}<button class="equip" onclick={() => command('equipment.equip', { id: item.id })}>{$t('equip')}</button>{/if}
  {#each changes as change (change.name)}
    <b
      >{$t('statChange', { ...change, name: $t(change.name) })}
      <em class:loss={change.delta < 0}>{change.delta > 0 ? '▲ +' : '▼ −'}{Math.abs(change.delta)}</em></b
    >
  {/each}
</article>

<style>
  button {
    min-width: 44px;
    min-height: 44px;
    padding: 0 8px;
    border-radius: 9px;
    font-weight: bold;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  article {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 8px;
    align-items: center;
    background: var(--button);
    color: var(--button-words);
    padding: 8px;
    border: 2px solid var(--line);
    border-radius: 10px;
    margin-bottom: 10px;
    overflow-wrap: anywhere;
  }
  article b {
    grid-column: 1/-1;
  }
  small {
    display: block;
    border: 1px solid;
    border-radius: 6px;
    padding: 2px 5px;
    width: fit-content;
  }
  article button {
    background: var(--page);
    color: var(--words);
  }
  .equip {
    background: var(--primary);
    color: var(--primary-words);
  }
  em {
    color: #006229;
    background: white;
    font-style: normal;
    white-space: nowrap;
    border-radius: 4px;
  }
  .loss {
    color: #a01924;
  }

  @container (height<=260px) {
    article {
      padding: 4px 8px;
    }
  }
</style>

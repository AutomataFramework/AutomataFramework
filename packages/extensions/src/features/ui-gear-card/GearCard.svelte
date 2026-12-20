<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import type { Item } from '../items/items.ts'
  const { t, assetUrl } = getHost()
  let {
    item,
    worn,
    children,
    short,
    preview,
    command,
  }: {
    item: Item
    worn: boolean
    children: import('svelte').Snippet
    short: boolean
    preview: () => void
    command: (name: string, params: Record<string, string>) => void
  } = $props()
</script>

<article class:short>
  <img src={assetUrl(item.icon)} width="28" height="28" alt="" />
  <strong
    >{$t(item.name)}{#if worn}<small role="img" aria-label={$t('worn')}>✓<span> {$t('worn')}</span></small>{/if}</strong
  >
  {#if worn}<button
      onfocus={preview}
      onpointerenter={preview}
      onclick={() => command('equipment.unequip', { slot: item.slot! })}>{$t('unequip')}</button
    >
  {:else}<button
      class="equip"
      onfocus={preview}
      onpointerenter={preview}
      onclick={() => command('equipment.equip', { id: item.id })}>{$t('equip')}</button
    >{/if}
  {#if !short}<div>{@render children()}</div>{/if}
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
    container-type: inline-size;
  }
  div {
    grid-column: 1/-1;
  }
  small {
    display: block;
    white-space: nowrap;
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

  .short {
    height: 44px;
    padding: 0 0 0 4px;
    gap: 4px;
    border: 0;
    white-space: nowrap;
    scroll-snap-align: start;
  }
  .short small {
    display: inline-block;
    margin-left: 4px;
    vertical-align: middle;
  }
  .short:last-child {
    margin-bottom: 0;
  }
  @container (width < 20em) {
    small span {
      display: none;
    }
  }
  @container (width < 15em) {
    img {
      width: 18px;
    }
    button {
      padding: 0 4px;
    }
  }
</style>

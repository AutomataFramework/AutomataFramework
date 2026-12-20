<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import type { Item } from '../items/items.ts'
  let {
    item,
    count,
    compact = false,
    chosen = false,
    pick,
  }: { item: Item; count: number; compact?: boolean; chosen?: boolean; pick: () => void } = $props()
  const { t, assetUrl } = getHost()
</script>

<button class:compact aria-label={$t('itemCount', { name: $t(item.name), count })} aria-pressed={chosen} onclick={pick}>
  <img src={assetUrl(item.icon)} alt="" width="28" height="28" />
  {#if !compact}<span>{$t(item.name)}</span>{/if}
  {#if count > 1}<b>×{count}</b>{/if}
</button>

<style>
  button {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 4px;
    position: relative;
    min-width: 44px;
    min-height: 70px;
    width: 100%;
    padding: 6px;
    border-radius: 10px;
    background: var(--button);
    color: var(--button-words);
    line-height: 1.1;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  button:focus-visible,
  button[aria-pressed='true'] {
    outline: 3px solid var(--focus);
    outline-offset: 2.5px;
  }
  b {
    position: absolute;
    right: 5px;
    top: 5px;
    font-size: 13px;
  }
  @container (height<=260px) {
    button {
      min-height: 44px;
      flex-direction: row;
      gap: 4px;
      padding: 2px;
      text-align: center;
    }
    b {
      position: static;
      white-space: nowrap;
      margin-left: auto;
    }
    img {
      width: 20px;
      height: 20px;
    }
  }
  .compact {
    width: 44px;
    height: 44px;
    min-height: 44px;
    padding: 0;
    border-radius: 50%;
    background: transparent;
  }
  .compact b {
    position: absolute;
    right: 0;
    top: auto;
    bottom: 0;
    background: #f4f6f8;
    color: #131a22;
    border: 1.5px solid;
    border-radius: 9px;
    padding: 0 3px;
    font-size: 12px;
  }
  .compact[aria-pressed='true'] {
    outline: 3px double #131a22;
    outline-offset: -3px;
    background: white;
  }
</style>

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
  <img src={assetUrl(item.icon)} alt="" width="32" height="32" />
  {#if !compact}<span>{$t(item.name)}</span>{/if}
  <b>×{count}</b>
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: 8px;
    position: relative;
    min-width: 44px;
    min-height: 44px;
    width: 100%;
    padding: 0 10px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--words) 10%, var(--page));
  }
  span {
    flex: 1;
    text-align: left;
  }
  button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  button[aria-pressed='true'] {
    outline: 3px double var(--words);
    outline-offset: -3px;
  }
  .compact {
    width: 44px;
    height: 44px;
    padding: 6px;
    border-radius: 50%;
  }
  b {
    font-size: max(12px, 0.85em);
    white-space: nowrap;
  }
  .compact b {
    position: absolute;
    bottom: 3px;
    right: 3px;
    background: var(--words);
    color: var(--page);
    padding: 0 4px;
    border-radius: 8px;
    font-size: 12px;
  }
</style>

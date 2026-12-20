<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  let { children, ...attributes }: HTMLButtonAttributes = $props()
</script>

<button {...attributes}>{@render children?.()}</button>

<style>
  button {
    position: absolute;
    width: max-content;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 0 14px 0 6px;
    border: 0;
    border-radius: 999px;
    background: var(--page);
    color: var(--words);
    font: inherit;
    font-weight: 700;
    white-space: nowrap;
    pointer-events: auto;
    touch-action: none;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  }
  :global(.action-hints:not(.hint-touch)) .act:not(.lit) {
    padding-left: 14px;
    background: var(--line);
    box-shadow: none;
  }
  :global(.hint-touch) .act,
  .more {
    min-width: 88px;
    justify-content: center;
    padding: 0 18px;
    background: var(--page);
    outline: 2px solid var(--words);
    box-shadow: none;
  }
  :global(.hint-touch) .act {
    box-sizing: border-box;
    max-width: min(120px, 7.2em);
    white-space: normal;
    line-height: 1.3;
    text-align: center;
  }
  :global(.hint-touch) .act :global(.label) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    text-wrap: balance;
  }
  .act-measure {
    left: -9999px;
    visibility: hidden;
    width: 120px;
  }
  .more {
    color: var(--muted);
  }
  .next {
    min-height: 32px;
    padding: 2px 10px 2px 6px;
    font-size: 0.8em;
    font-weight: 600;
    color: var(--muted);
  }
</style>

<script lang="ts">
  import { PositionDots, ScrollBar } from '@automataframework/shell/kit'
  import type { Snippet } from 'svelte'
  let { children, short, count }: { children: Snippet; short: boolean; count: number } = $props()
  let height = $state(0),
    size = $state(44),
    at = $state(0)
  const step = $derived(size + 10)
  const visible = $derived(Math.max(1, Math.floor((height - 16) / step)))
  function measure(list: HTMLElement) {
    size = Math.max(
      44,
      ...Array.from(list.children, (row) => Math.ceil(row.firstElementChild?.getBoundingClientRect().height ?? 0)),
    )
    at = Math.round(list.scrollTop / (size + 10))
  }
</script>

<section bind:clientHeight={height}>
  <div
    use:ScrollBar={measure}
    class:short
    style:--size={size + 'px'}
    style:height={short ? Math.min(height - (count > visible ? 12 : 0), visible * step + 4) + 'px' : '100%'}
  >
    {@render children()}
  </div>
  {#if short && count > visible}<PositionDots {count} selected={at} />{/if}
</section>

<style>
  section {
    position: relative;
    min-width: 0;
    min-height: 0;
    flex: 1;
  }
  div {
    overflow: auto;
    padding: 7px 16px 7px 8px;
    scroll-padding: 7px;
  }
  .short {
    scroll-snap-type: y mandatory;
  }
  div > :global(button) {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 100%;
    align-items: center;
    text-align: left;
    overflow-wrap: normal;
    word-break: normal;
    background: var(--button);
    color: var(--button-words);
    border-radius: 9px;
    min-height: 44px;
    scroll-snap-align: start;
  }
  .short > :global(button) {
    height: var(--size);
  }
  div > :global(button + button) {
    margin-top: 10px;
  }
  div > :global(button:focus),
  div > :global(button[aria-pressed='true']) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  div > :global(button > span) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    align-self: center;
    gap: 4px 8px;
    padding: 4px 10px;
    line-height: 1.15;
  }
  div :global(strong) {
    margin-right: auto;
  }
  div :global(b) {
    background: var(--page);
    color: var(--words);
    border-radius: 6px;
    padding: 5px 10px;
    white-space: nowrap;
  }
  div :global(button:focus b) {
    background: var(--primary);
    color: var(--primary-words);
  }
  div :global(button[aria-disabled='true'] b) {
    border: 1px dashed;
    background: transparent;
    color: inherit;
  }
  div :global(button[aria-disabled='true'] img) {
    opacity: 0.55;
  }
  div :global(small) {
    font-size: 0.85em;
  }
</style>

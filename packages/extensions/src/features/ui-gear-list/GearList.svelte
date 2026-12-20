<script lang="ts">
  import { PositionDots, ScrollBar } from '@automataframework/shell/kit'
  import type { Snippet } from 'svelte'
  import GearCard from '../ui-gear-card/GearCard.svelte'
  import type { Item } from '../items/items.ts'
  type Changes = { name: string; delta: number; from: number; to: number }[]
  let {
    choices,
    worn,
    command,
    comparison,
    short,
    focused = $bindable(),
  }: {
    choices: { item: Item; changes: Changes }[]
    worn: Item | undefined
    command: (name: string, params: Record<string, string>) => void
    comparison: Snippet<[Changes]>
    short: boolean
    focused: string | undefined
  } = $props()
  let height = $state(0),
    at = $state(0)
  const rows = $derived(Math.max(1, Math.floor((height - 10) / 54)))
  function measure(node: HTMLElement) {
    at = Math.round(node.scrollTop / 54)
  }
</script>

<section bind:clientHeight={height}>
  <div class:short use:ScrollBar={measure} style:height={short ? rows * 54 + 10 + 'px' : '100%'}>
    {#each choices as { item, changes } (item.id)}
      <GearCard {item} {short} worn={item === worn} {command} preview={() => (focused = item.id)}>
        {@render comparison(changes)}
      </GearCard>
    {/each}
  </div>
  {#if short && choices.length > rows}<PositionDots count={choices.length} selected={at} />{/if}
</section>

<style>
  section {
    min-height: 0;
    position: relative;
    flex: 1;
    min-width: 0;
  }
  div {
    overflow: auto;
    scroll-padding: 10px;
    padding: 10px 20px 10px 10px;
  }
  .short {
    scroll-snap-type: y mandatory;
  }
</style>

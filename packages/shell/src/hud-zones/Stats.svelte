<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Entry } from './zones.ts'

  let { entries, render }: { entries: Entry[]; render: Snippet<[Entry]> } = $props()
  const { hudShares } = getContext<Host>('host')
</script>

{#if entries.length}
  <div data-part="stats" style:opacity={entries.every(({ index }) => $hudShares[index] === 0) ? 0 : 1}>
    {#each entries as entry (entry.index)}
      <span data-part="stat">{@render render(entry)}</span>
    {/each}
  </div>
{/if}

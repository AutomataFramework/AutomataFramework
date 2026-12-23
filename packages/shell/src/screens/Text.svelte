<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/screen-schemas.ts'
  import { textParts } from '../frames/text.ts'
  import * as ui from '../theme/classes.ts'

  let { item }: { item: Extract<Item, { type: 'text' }> } = $props()
  const { t, readPath } = getContext<Host>('host')
  const words = $derived(textParts(item, $t, readPath))
</script>

<p class="text {ui.words}">
  {#each words as word, index (index)}
    {#if index % 2}<b class="text-words font-bold tabular-nums">{word}</b>{:else}{word}{/if}
  {/each}
</p>

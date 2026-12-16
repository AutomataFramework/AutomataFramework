<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'

  let { item }: { item: Extract<Item, { type: 'text' }> } = $props()
  const { t } = getContext<Host>('host')
  // Each word put into a gap is said in the player's language too.
  const fills = $derived(
    item.fills && Object.fromEntries(Object.entries(item.fills).map(([gap, word]) => [gap, $t(word)])),
  )
</script>

<p class="text {ui.words}">{$t(item.words, fills)}</p>

<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'

  let { item }: { item: Extract<Item, { type: 'text' }> } = $props()
  const { t } = getContext<Host>('host')
</script>

<p class="text {ui.words}">{$t(item.words)}</p>

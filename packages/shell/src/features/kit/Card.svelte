<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { shape } from '../theme/shape.ts'
  import { card } from '../theme/classes.ts'
  const { look } = getContext<Host>('host')
  let { children }: { children: Snippet } = $props()
</script>

<div class={card} use:shape={{ corner: look.corners.card }}>{@render children()}</div>

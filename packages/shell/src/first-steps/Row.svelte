<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { shape } from '../theme/shape.ts'
  import { setting } from '../theme/classes.ts'
  const { look } = getContext<Host>('host')
  let { children }: { children: Snippet } = $props()
</script>

<div class={setting} use:shape={{ corner: look.corners.button }}>{@render children()}</div>

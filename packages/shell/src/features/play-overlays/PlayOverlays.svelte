<script lang="ts">
  import { getContext, type ComponentProps } from 'svelte'
  import Captions from '../access/Captions.svelte'
  import FrameCounter from '../frame-counter/FrameCounter.svelte'
  import type { Host } from '../host/host.ts'

  let { stats }: ComponentProps<typeof FrameCounter> = $props()
  const host = getContext<Host>('host')
  const { settings } = host
</script>

{#if $settings.frameCounter}<FrameCounter {stats} />{/if}
<Captions captions={host.access.captions} />

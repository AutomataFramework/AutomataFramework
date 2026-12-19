<script lang="ts">
  import { getContext, type ComponentProps } from 'svelte'
  import Feel from '../feel/Feel.svelte'
  import Captions from '../access/Captions.svelte'
  import FrameCounter from '../frame-counter/FrameCounter.svelte'
  import type { Host } from '../host/host.ts'

  let { stats, playing }: ComponentProps<typeof FrameCounter> & { playing: boolean } = $props()
  const host = getContext<Host>('host')
  const { settings } = host
</script>

<Feel events={host.events} picture={host.picture} settings={$settings} hints={host.hints} {playing} />
{#if $settings.frameCounter}<FrameCounter {stats} />{/if}
<Captions captions={host.access.captions} />

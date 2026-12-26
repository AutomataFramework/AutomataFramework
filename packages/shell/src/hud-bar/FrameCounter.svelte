<script lang="ts">
  import { getContext, onDestroy } from 'svelte'
  import type { Host } from '../host/host.ts'

  /** `stats` is `frameStats()`: the frames drawn in the last second and the lowest second seen. */
  let { stats }: { stats: () => { fps: number; lowest: number } } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  let now = $state({ fps: 0, lowest: 0 })
  const read = (): void => {
    const { fps, lowest } = stats()
    now = { fps: Math.round(fps), lowest: Math.round(lowest) }
  }
  read()
  const refreshIntervalMs = 500
  const timer = setInterval(read, refreshIntervalMs)
  onDestroy(() => clearInterval(timer))
</script>

<div data-film="still" class="fps">{$t('framesNow', { fps: now.fps, lowest: now.lowest })}</div>

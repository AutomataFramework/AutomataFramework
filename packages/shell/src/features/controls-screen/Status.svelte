<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'

  const host = getContext<Host>('host')
  const { controlStatus } = host
  // Under the list, seen whichever drop-down is open; it starts empty each time the screen opens, and empty it takes
  // no room.
  onMount(() => host.reportControls(null))
</script>

<p class="controls-status {ui.notice} empty:hidden" aria-live="polite">{$controlStatus}</p>

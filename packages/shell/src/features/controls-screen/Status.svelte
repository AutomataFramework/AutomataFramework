<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'

  import PlayerChip from '../player-chip/PlayerChip.svelte'
  const host = getContext<Host>('host')
  const { controlStatus, conflict, t } = host

  onMount(() => host.reportControls(null))
</script>

<p
  class={[
    'controls-status',
    ui.notice,
    host.local ? 'flex-none text-[.8em] h-[2.5em] leading-[1.2] content-center overflow-auto' : 'empty:hidden',
  ]}
  aria-live="polite"
>
  {#if $conflict !== undefined}
    {@const label = $t('player', { number: $conflict + 1 })}
    {@const parts = $controlStatus.split(label)}
    {parts[0]}<PlayerChip player={$conflict} shape={host.look.playerMarks[$conflict] ?? 'circle'} {label} />{parts[1]}
  {:else}{$controlStatus}{/if}
</p>

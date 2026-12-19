<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'

  const host = getContext<Host>('host')
  const { t } = host
</script>

{#each host.credits()?.lines ?? [] as line (line.role)}
  <div class="credit {ui.credit}">
    <small class={ui.role}>{$t(line.role)}</small>
    <span>{line.names.join(', ')}</span>
  </div>
{/each}

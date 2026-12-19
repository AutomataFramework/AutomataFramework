<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'
  import { roll } from './roll.ts'

  let { moving }: { moving: boolean } = $props()
  const host = getContext<Host>('host')
  const { t } = host
</script>

{#snippet lines()}
  {#each host.credits()?.lines ?? [] as line, index (index)}
    <div class="credit {ui.credit}">
      <small class={ui.role}>{$t(line.role)}</small>
      <span>{line.names.join(', ')}</span>
    </div>
  {/each}
{/snippet}

{#if moving}
  <div class="credits-roll flex flex-col flex-none gap-5.5 text-center [transform:translateY(100cqh)]" use:roll={host}>
    {@render lines()}
  </div>
{:else}
  {@render lines()}
{/if}

<script lang="ts">
  import { getContext } from 'svelte'
  import type { ReadableAtom } from 'nanostores'
  let { count, selected }: { count: number; selected: number } = $props()
  const { t } = getContext<{ t: ReadableAtom<(name: string, inputs: Record<string, number>) => string> }>('host')
  const start = $derived(Math.max(0, Math.min(count - 5, selected - 2)))
</script>

{#if count > 1}
  <span
    role="img"
    aria-label={$t('rowPosition', { at: selected + 1, count })}
    class="flex gap-1 items-center justify-center h-3"
  >
    {#each { length: Math.min(count, 5) } as _, index (index)}
      <span class={['rounded-full bg-current', index + start === selected ? 'size-2' : 'size-1']}></span>
    {/each}
  </span>
{/if}

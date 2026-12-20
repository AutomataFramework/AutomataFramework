<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { getContext } from 'svelte'
  import type { ReadableAtom } from 'nanostores'
  let { count, selected }: { count: number; selected: number } = $props()
  const { t } = getContext<{ t: ReadableAtom<(name: string, inputs: Record<string, number>) => string> }>('host')
  const start = $derived(clamp(selected - 2, 0, Math.max(0, count - 5)))
</script>

{#if count > 1}
  <span
    role="img"
    aria-label={$t('rowPosition', { at: selected + 1, count })}
    class="flex gap-[4px] items-center justify-center h-[12px]"
  >
    {#each { length: Math.min(count, 5) } as _, index (index)}
      <span class={['rounded-full bg-current', index + start === selected ? 'size-[8px]' : 'size-[4px]']}></span>
    {/each}
  </span>
{/if}

<script lang="ts">
  import { insetFocus } from '../theme/classes.ts'
  let { labels, selected, pick }: { labels: string[]; selected: number; pick(index: number): void } = $props()
</script>

<div class="flex overflow-x-auto">
  {#each labels as label, index (index)}
    <button
      class="min-h-[44px] px-4 aria-pressed:underline {insetFocus}"
      aria-pressed={index === selected}
      onclick={() => pick(index)}>{label}</button
    >
  {/each}
</div>

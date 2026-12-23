<script lang="ts">
  import { type Fade, black } from './fade.ts'

  let { fade, tick, motion }: { fade: Fade; tick: number; motion: number } = $props()
  const opacity = $derived(black(fade, tick, motion))
</script>

{#if opacity > 0}
  <div class="level-fade absolute inset-0 -z-2 bg-black" style:opacity aria-hidden="true"></div>
{/if}

<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  let { art, shown }: { art: ReadableAtom<string | undefined>; shown: boolean } = $props()
  let ready = $state<HTMLImageElement>()
  $effect(() => {
    if (!shown || !ready || ready.getAttribute('src') !== $art) return
    ready.style.opacity = '1'
    if (Number(getComputedStyle(ready).getPropertyValue('--mo') || 1)) ready.animate({ opacity: [0, 1] }, 200)
  })
</script>

{#if $art}
  {#key $art}
    <img src={$art} alt="" decoding="async" onload={(event) => (ready = event.currentTarget as HTMLImageElement)} />
  {/key}
{/if}

<style>
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
  }
</style>

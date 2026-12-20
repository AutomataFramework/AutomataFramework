<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { CueSide } from '@automataframework/core'
  let { words, side, smaller = false }: { words: string; side?: CueSide | undefined; smaller?: boolean } = $props()
  const { settings } = getContext<Host>('host')
  const background = $derived(Math.max($settings.subtitleBackground, $settings.contrast ? 1 : 0))
</script>

<p
  class="caption m-0 max-w-full py-[3px] px-[10px] rounded-[8px] text-white text-center font-semibold [text-shadow:0_1px_3px_black]"
  style:background={['transparent', 'rgb(0 0 0 / .82)', 'black'][background]}
  style:font-size={['.85em', '1em', '1.2em'][Math.max(0, $settings.subtitleSize - Number(smaller))]}
>
  {#if side === 'left'}<span aria-hidden="true">← </span>{/if}{words}{#if side === 'right'}<span aria-hidden="true">
      →</span
    >{/if}
</p>

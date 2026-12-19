<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { padPicture } from '../pad-pictures/pad-pictures.ts'
  import * as ui from '../theme/classes.ts'

  const { device, t, send } = getContext<Host>('host')
  const main = padPicture('button:0')!
</script>

<div
  class="flex flex-none flex-col items-center gap-3 [@container(max-height:260px)]:flex-row [@container(max-height:260px)]:justify-between [@container(max-height:260px)]:gap-8"
>
  <div
    class="credits-hint flex items-center justify-center gap-4.5 text-[.85em] font-semibold text-muted min-h-[1.8em] text-center [@container(max-height:260px)]:text-left"
  >
    {#if $device === 'touch'}
      <svg class="size-[1.5em] flex-none" aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" />
        <circle cx="12" cy="12" r="5" fill="currentColor" />
      </svg>
    {:else if $device === 'pad'}
      <span class="size-[1.5em] flex-none [&_.cut]:fill-page" role="img" aria-label={$t(main.word)}
        >{@html main.svg}</span
      >
    {:else}
      <kbd class="font-main text-[.9em] [border:1.5px_solid_currentColor] rounded-[.3em] px-4">Enter</kbd>
    {/if}
    <span>{$t('creditsFaster')}</span>
  </div>
  <button class="back {ui.back} whitespace-nowrap [@container(max-height:260px)]:pr-4" onclick={() => send('back')}
    >‹ {$t('back')}</button
  >
</div>

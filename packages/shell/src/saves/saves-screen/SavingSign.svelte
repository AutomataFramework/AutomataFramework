<script lang="ts">
  import { getContext } from 'svelte'
  import { animate } from 'animejs/animation'
  import type { Host } from '../../host/host.ts'

  /**
   * The saving sign (part 30): a small turning ring in the bottom right corner of the game's box in play, over whatever shows,
   * while `saving` is true. It has no words on the page; a screen reader hears "Saving" once. Its turn runs on anime.js's
   * own engine, so a test waiting for the screen to stand still is not held up by it; with any Less motion it holds still.
   */
  /**
   * Over a screen the sign sits top right: a screen on a phone is a sheet up from the bottom, with buttons in that corner.
   * In play with the on-screen controls showing, the main button has the bottom right (step 10c), so it sits by Pause.
   */
  let { overScreen, underPause = false }: { overScreen: boolean; underPause?: boolean } = $props()
  const host = getContext<Host>('host')
  const { saving, settings, t } = host

  function turn(node: HTMLElement): { destroy(): void } {
    if (settings.get().motion > 0) return { destroy: () => {} }
    const move = animate(node, { rotate: 360, duration: 900, ease: 'linear', loop: true })
    return { destroy: () => void move.revert() }
  }
</script>

<div class="saving-words sr-only" role="status" aria-live="polite">{$saving ? $t('saving') : ''}</div>
{#if $saving}
  <div
    data-film="still"
    class={[
      'saving absolute z-2 size-[36px] rounded-full bg-[rgba(20,27,35,0.72)] flex items-center justify-center pointer-events-none',
      underPause ? 'by-pause right-[calc(0.7em+6px)] top-[calc(0.7em+56px)]' : 'right-[16px]',
      !underPause && (overScreen ? 'top-[16px]' : 'bottom-[16px]'),
    ]}
    aria-hidden="true"
  >
    <span class="ring block size-[18px] rounded-full border-3 border-[rgba(255,255,255,0.35)] border-t-white" use:turn
    ></span>
  </div>
{/if}

<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Parts } from './parts.ts'
  import { popupsPlace } from './place.ts'
  import * as ui from '../theme/classes.ts'

  /** The pop-up messages, newest at the bottom, at the bottom middle of the game: over no title, control or button. */
  type Props = { parts: Parts; t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>; look: Look }
  let { parts, t, look }: Props = $props()
  // svelte-ignore state_referenced_locally
  const { popups } = parts
  // Controls come, go and move under a pop-up, so its place is found each frame. A screen keeps `--popups` free below.
  const around = '.touch .pad, .hud .slot[class*=bottom] .chip'
  function placed(box: HTMLElement) {
    const stage = box.parentElement as HTMLElement
    let frame = requestAnimationFrame(function measure() {
      const em = parseFloat(getComputedStyle(stage).fontSize)
      const at = stage.getBoundingClientRect()
      const size = { wanted: Math.min(at.width - 1.4 * em, 26 * em), least: 16 * em, gap: 0.7 * em }
      const things = Array.from(stage.querySelectorAll(around), (one) => one.getBoundingClientRect())
      const place = popupsPlace(at, things, size)
      Object.assign(box.style, { left: `${place.centre}px`, width: `${place.width}px`, bottom: `${place.bottom}px` })
      stage.style.setProperty('--popups', `${box.childElementCount ? box.offsetHeight + place.bottom + size.gap : 0}px`)
      frame = requestAnimationFrame(measure)
    })
    return () => cancelAnimationFrame(frame)
  }
</script>

<div class="popups {ui.popups}" role="status" aria-live="polite" {@attach placed}>
  {#each $popups as popup (popup.id)}
    <div class="popup {ui.popup}" use:shape={{ corner: look.corners.button }} use:enter={'pop'}>
      <span class="lbl flex-auto">{$t(popup.word, popup.inputs)}</span>
      {#if popup.action}
        <button
          class="item primary {ui.button({ main: true, small: true }).button}"
          use:shape={{ corner: look.corners.small }}
          onclick={() => parts.press(popup.id)}>{$t(popup.action.label)}</button
        >
      {/if}
      <button class="close {ui.close}" aria-label={$t('close')} onclick={() => parts.close(popup.id)}>×</button>
    </div>
  {/each}
</div>
